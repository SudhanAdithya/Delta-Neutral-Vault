// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "../interfaces/IMockPerpEngine.sol";
import "../interfaces/IPriceOracle.sol";
import "../libraries/DeltaNeutralMath.sol";
import "@openzeppelin/contracts/access/Ownable.sol";
import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";

/**
 * @title MockPerpEngine
 * @author Delta-Neutral Vault Project
 * @notice Simulates a perpetual futures exchange for short hedging positions.
 * @dev This mock engine realistically models:
 *      - Opening/closing perpetual short positions
 *      - Funding rate accrual (configurable daily rate)
 *      - Unrealized and realized P&L tracking
 *      - Margin ratio monitoring with maintenance margin thresholds
 *      - Liquidation detection (not automatic, but queryable)
 *
 *      IMPORTANT: This is a simulation — no actual perp protocol integration.
 *      In production, this would interface with dYdX, GMX, or Hyperliquid.
 *
 * @custom:security Uses ReentrancyGuard for state-changing operations.
 * @custom:assumption Funding rate is set by the owner and assumed constant between updates.
 */
contract MockPerpEngine is IMockPerpEngine, Ownable, ReentrancyGuard {
    using DeltaNeutralMath for uint256;

    // =========================================================================
    // State
    // =========================================================================

    /// @notice The price oracle used for mark price.
    IPriceOracle public oracle;

    /// @notice The daily funding rate in basis points (signed).
    ///         Positive = shorts receive funding (contango / positive basis).
    ///         Negative = shorts pay funding (backwardation / negative basis).
    int256 public dailyFundingRateBps;

    /// @notice Maintenance margin requirement in basis points (default: 500 = 5%).
    uint256 public maintenanceMarginBps;

    /// @dev Mapping of trader address => position state.
    struct Position {
        uint256 notionalSize;      // Notional size of the short in USD (18 decimals)
        uint256 entryPrice;        // Price at which the short was opened (18 decimals)
        uint256 collateral;        // Collateral backing the position (18 decimals)
        int256  cumulativeFunding; // Cumulative funding received/paid (18 decimals)
        uint256 lastFundingTime;   // Timestamp of last funding accrual
        bool    isOpen;            // Whether the position is active
    }

    mapping(address => Position) public positions;

    // =========================================================================
    // Events
    // =========================================================================

    event OracleUpdated(address oldOracle, address newOracle);
    event FundingRateUpdated(int256 oldRate, int256 newRate);
    event MaintenanceMarginUpdated(uint256 oldMargin, uint256 newMargin);

    // =========================================================================
    // Errors
    // =========================================================================

    error PositionAlreadyOpen();
    error NoOpenPosition();
    error ZeroNotional();
    error ZeroCollateral();
    error InsufficientMargin(uint256 marginRatio, uint256 required);
    error ZeroAddress();

    // =========================================================================
    // Constructor
    // =========================================================================

    /**
     * @notice Deploys the MockPerpEngine.
     * @param _oracle Address of the price oracle (IPriceOracle).
     * @param _dailyFundingRateBps Initial daily funding rate in basis points.
     * @param _maintenanceMarginBps Maintenance margin threshold in basis points.
     */
    constructor(
        address _oracle,
        int256 _dailyFundingRateBps,
        uint256 _maintenanceMarginBps
    ) Ownable(msg.sender) {
        if (_oracle == address(0)) revert ZeroAddress();
        oracle = IPriceOracle(_oracle);
        dailyFundingRateBps = _dailyFundingRateBps;
        maintenanceMarginBps = _maintenanceMarginBps;
    }

    // =========================================================================
    // Core Functions
    // =========================================================================

    /**
     * @notice Opens a perpetual short position.
     * @dev Entry price is fetched from the oracle at the time of opening.
     *      The caller must not already have an open position.
     *      Initial margin ratio must exceed the maintenance margin.
     * @param notionalSize The notional size of the short (18 decimals USD).
     * @param collateral The collateral backing the position (18 decimals USD).
     */
    function openShort(
        uint256 notionalSize,
        uint256 collateral
    ) external override nonReentrant {
        if (positions[msg.sender].isOpen) revert PositionAlreadyOpen();
        if (notionalSize == 0) revert ZeroNotional();
        if (collateral == 0) revert ZeroCollateral();

        (uint256 currentPrice, ) = oracle.getLatestPrice();

        // Check initial margin is sufficient
        uint256 initialMarginRatio = DeltaNeutralMath.calculateMarginRatio(
            collateral, 0, notionalSize
        );
        if (initialMarginRatio < maintenanceMarginBps) {
            revert InsufficientMargin(initialMarginRatio, maintenanceMarginBps);
        }

        positions[msg.sender] = Position({
            notionalSize: notionalSize,
            entryPrice: currentPrice,
            collateral: collateral,
            cumulativeFunding: 0,
            lastFundingTime: block.timestamp,
            isOpen: true
        });

        emit ShortOpened(msg.sender, notionalSize, currentPrice, collateral);
    }

    /**
     * @notice Closes the caller's short position and calculates realized P&L.
     * @dev Realized P&L includes both price-based P&L and cumulative funding.
     * @return realizedPnl The total realized profit/loss.
     */
    function closeShort() external override nonReentrant returns (int256 realizedPnl) {
        Position storage pos = positions[msg.sender];
        if (!pos.isOpen) revert NoOpenPosition();

        // Accrue any pending funding first
        _accrueFunding(msg.sender);

        // Calculate price-based P&L
        (uint256 currentPrice, ) = oracle.getLatestPrice();
        int256 pricePnl = DeltaNeutralMath.calculateShortPnl(
            pos.entryPrice,
            currentPrice,
            pos.notionalSize
        );

        // Total realized = price P&L + cumulative funding
        realizedPnl = pricePnl + pos.cumulativeFunding;

        emit ShortClosed(msg.sender, realizedPnl);

        // Clear position
        delete positions[msg.sender];
    }

    /**
     * @notice Accrues funding on the caller's position.
     * @dev Can be called by anyone; typically called by the vault before P&L reads.
     *      Funding is pro-rated based on seconds elapsed since last accrual.
     */
    function accrueFunding() external override {
        if (!positions[msg.sender].isOpen) revert NoOpenPosition();
        _accrueFunding(msg.sender);
    }

    /**
     * @notice Accrues funding for a specific trader. Used internally and by vault.
     * @param trader The address to accrue funding for.
     */
    function accrueFundingFor(address trader) external {
        if (!positions[trader].isOpen) revert NoOpenPosition();
        _accrueFunding(trader);
    }

    // =========================================================================
    // View Functions
    // =========================================================================

    /**
     * @notice Returns the unrealized P&L of a position at current oracle price.
     * @dev Does NOT include pending (unaccrued) funding — only price-based P&L
     *      plus already-accrued cumulative funding.
     * @param trader The trader's address.
     * @return pnl Unrealized P&L (positive = profit).
     */
    function getUnrealizedPnl(address trader) external view override returns (int256 pnl) {
        Position storage pos = positions[trader];
        if (!pos.isOpen) return 0;

        (uint256 currentPrice, ) = oracle.getLatestPrice();
        int256 pricePnl = DeltaNeutralMath.calculateShortPnl(
            pos.entryPrice,
            currentPrice,
            pos.notionalSize
        );

        // Include accrued funding + pending funding
        int256 pendingFunding = DeltaNeutralMath.calculateFunding(
            pos.notionalSize,
            dailyFundingRateBps,
            block.timestamp - pos.lastFundingTime
        );

        pnl = pricePnl + pos.cumulativeFunding + pendingFunding;
    }

    /**
     * @notice Returns the current margin ratio for a trader's position.
     * @param trader The trader's address.
     * @return ratio Margin ratio in basis points (10000 = 100%).
     */
    function getMarginRatio(address trader) external view override returns (uint256 ratio) {
        Position storage pos = positions[trader];
        if (!pos.isOpen) return type(uint256).max;

        (uint256 currentPrice, ) = oracle.getLatestPrice();
        int256 pricePnl = DeltaNeutralMath.calculateShortPnl(
            pos.entryPrice,
            currentPrice,
            pos.notionalSize
        );
        int256 pendingFunding = DeltaNeutralMath.calculateFunding(
            pos.notionalSize,
            dailyFundingRateBps,
            block.timestamp - pos.lastFundingTime
        );
        int256 totalPnl = pricePnl + pos.cumulativeFunding + pendingFunding;

        ratio = DeltaNeutralMath.calculateMarginRatio(
            pos.collateral,
            totalPnl,
            pos.notionalSize
        );
    }

    /**
     * @notice Returns cumulative funding accrued on a position.
     * @param trader The trader's address.
     * @return funding The cumulative funding (signed).
     */
    function getCumulativeFunding(address trader) external view override returns (int256 funding) {
        Position storage pos = positions[trader];
        if (!pos.isOpen) return 0;

        int256 pendingFunding = DeltaNeutralMath.calculateFunding(
            pos.notionalSize,
            dailyFundingRateBps,
            block.timestamp - pos.lastFundingTime
        );
        funding = pos.cumulativeFunding + pendingFunding;
    }

    /**
     * @notice Checks if a trader has an open position.
     * @param trader The address to check.
     * @return True if position is open.
     */
    function hasOpenPosition(address trader) external view override returns (bool) {
        return positions[trader].isOpen;
    }

    /**
     * @notice Checks if a position is liquidatable.
     * @param trader The trader's address.
     * @return True if the margin ratio is below maintenance.
     */
    function isLiquidatable(address trader) external view returns (bool) {
        Position storage pos = positions[trader];
        if (!pos.isOpen) return false;

        (uint256 currentPrice, ) = oracle.getLatestPrice();
        int256 pricePnl = DeltaNeutralMath.calculateShortPnl(
            pos.entryPrice,
            currentPrice,
            pos.notionalSize
        );
        int256 pendingFunding = DeltaNeutralMath.calculateFunding(
            pos.notionalSize,
            dailyFundingRateBps,
            block.timestamp - pos.lastFundingTime
        );
        int256 totalPnl = pricePnl + pos.cumulativeFunding + pendingFunding;

        return DeltaNeutralMath.isLiquidatable(
            pos.collateral,
            totalPnl,
            pos.notionalSize,
            maintenanceMarginBps
        );
    }

    /**
     * @notice Returns the full position state for a trader.
     * @param trader The trader address.
     */
    function getPosition(address trader) external view returns (
        uint256 notionalSize,
        uint256 entryPrice,
        uint256 collateral,
        int256 cumulativeFunding,
        uint256 lastFundingTime,
        bool isOpen
    ) {
        Position storage pos = positions[trader];
        return (
            pos.notionalSize,
            pos.entryPrice,
            pos.collateral,
            pos.cumulativeFunding,
            pos.lastFundingTime,
            pos.isOpen
        );
    }

    // =========================================================================
    // Admin Functions
    // =========================================================================

    /**
     * @notice Updates the oracle address. Owner only.
     * @param _newOracle The new oracle address.
     */
    function setOracle(address _newOracle) external onlyOwner {
        if (_newOracle == address(0)) revert ZeroAddress();
        emit OracleUpdated(address(oracle), _newOracle);
        oracle = IPriceOracle(_newOracle);
    }

    /**
     * @notice Updates the daily funding rate. Owner only.
     * @param _newRate The new daily funding rate in basis points.
     */
    function setFundingRate(int256 _newRate) external onlyOwner {
        emit FundingRateUpdated(dailyFundingRateBps, _newRate);
        dailyFundingRateBps = _newRate;
    }

    /**
     * @notice Updates the maintenance margin requirement. Owner only.
     * @param _newMargin The new maintenance margin in basis points.
     */
    function setMaintenanceMargin(uint256 _newMargin) external onlyOwner {
        emit MaintenanceMarginUpdated(maintenanceMarginBps, _newMargin);
        maintenanceMarginBps = _newMargin;
    }

    // =========================================================================
    // Internal Functions
    // =========================================================================

    /**
     * @dev Accrues funding for a trader based on elapsed time.
     */
    function _accrueFunding(address trader) internal {
        Position storage pos = positions[trader];
        if (!pos.isOpen) return;

        uint256 elapsed = block.timestamp - pos.lastFundingTime;
        if (elapsed == 0) return;

        int256 fundingPayment = DeltaNeutralMath.calculateFunding(
            pos.notionalSize,
            dailyFundingRateBps,
            elapsed
        );

        pos.cumulativeFunding += fundingPayment;
        pos.lastFundingTime = block.timestamp;

        emit FundingAccrued(trader, fundingPayment, uint256(
            pos.cumulativeFunding >= 0 ? pos.cumulativeFunding : -pos.cumulativeFunding
        ));
    }
}
