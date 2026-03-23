// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/token/ERC20/ERC20.sol";
import "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import "@openzeppelin/contracts/access/Ownable.sol";
import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import "../interfaces/IPriceOracle.sol";
import "../interfaces/IMockPerpEngine.sol";
import "../hedge/MockPerpEngine.sol";
import "./FeeManager.sol";
import "../libraries/DeltaNeutralMath.sol";

/**
 * @title StrategyVault
 * @author Delta-Neutral Vault Project
 * @notice Core vault contract for the delta-neutral arbitrage strategy.
 * @dev Users deposit collateral (MockUSDC) and can open a perpetual short hedge
 *      via the MockPerpEngine. The vault tracks per-user positions including:
 *      - Collateral deposited
 *      - Vault shares (ERC20 share tokens)
 *      - Hedge state (notional, entry price, funding, P&L)
 *      - Margin ratio and liquidation proximity
 *
 *      Strategy flow:
 *      1. User deposits USDC collateral → receives vault shares
 *      2. User opens a hedge (short via MockPerpEngine) using their collateral
 *      3. Hedge earns funding rate spread (basis trade)
 *      4. User can check unrealized P&L, margin, funding accrued
 *      5. User closes hedge → realized P&L is settled
 *      6. User withdraws collateral + profits
 *
 * @custom:security Uses ReentrancyGuard, SafeERC20, and Ownable.
 * @custom:assumption Collateral token uses 6 decimals (like USDC). Internal
 *                    accounting is done in 18 decimals for precision.
 */
contract StrategyVault is ERC20, Ownable, ReentrancyGuard {
    using SafeERC20 for IERC20;
    using DeltaNeutralMath for uint256;

    // =========================================================================
    // Constants
    // =========================================================================

    /// @dev Precision for internal accounting (18 decimals).
    uint256 private constant PRECISION = 1e18;
    /// @dev Scaling factor from 6-decimal USDC to 18-decimal internal.
    uint256 private constant USDC_SCALE = 1e12;

    // =========================================================================
    // Immutables & State
    // =========================================================================

    /// @notice The collateral token (MockUSDC).
    IERC20 public immutable collateralToken;
    /// @notice The price oracle.
    IPriceOracle public oracle;
    /// @notice The perpetual hedge engine.
    MockPerpEngine public perpEngine;
    /// @notice The fee manager.
    FeeManager public feeManager;

    /// @dev Per-user deposit state.
    struct UserState {
        uint256 collateralDeposited;  // In collateral token decimals (6)
        uint256 collateral18;         // Scaled to 18 decimals for calculations
        uint256 hedgeNotional;        // Notional hedge size in 18 decimals
        uint256 hedgeEntryPrice;      // Price when hedge was opened (18 decimals)
        bool    hedgeActive;          // Whether a hedge is currently open
        uint256 depositTimestamp;     // When the user last deposited
    }

    mapping(address => UserState) public userStates;

    /// @notice Total collateral in the vault (6-decimal).
    uint256 public totalCollateral;

    /// @notice Minimum deposit amount (6-decimal, default: 10 USDC).
    uint256 public minDeposit;

    // =========================================================================
    // Events
    // =========================================================================

    event Deposited(address indexed user, uint256 amount, uint256 sharesIssued);
    event Withdrawn(address indexed user, uint256 amount, uint256 sharesBurned);
    event HedgeOpened(address indexed user, uint256 notionalSize, uint256 entryPrice);
    event HedgeClosed(address indexed user, int256 realizedPnl);
    event OracleUpdated(address newOracle);
    event PerpEngineUpdated(address newEngine);

    // =========================================================================
    // Errors
    // =========================================================================

    error ZeroAmount();
    error ZeroAddress();
    error BelowMinDeposit(uint256 amount, uint256 minimum);
    error InsufficientShares(uint256 requested, uint256 available);
    error InsufficientCollateral(uint256 requested, uint256 available);
    error HedgeAlreadyActive();
    error NoActiveHedge();
    error HedgeStillActive();
    error InvalidNotional();

    // =========================================================================
    // Constructor
    // =========================================================================

    /**
     * @notice Deploys the StrategyVault.
     * @param _collateralToken Address of the collateral token (MockUSDC).
     * @param _oracle Address of the price oracle.
     * @param _perpEngine Address of the MockPerpEngine.
     * @param _feeManager Address of the FeeManager.
     * @param _minDeposit Minimum deposit in collateral token decimals.
     */
    constructor(
        address _collateralToken,
        address _oracle,
        address _perpEngine,
        address _feeManager,
        uint256 _minDeposit
    ) ERC20("DeltaNeutral Vault Shares", "dnvUSDC") Ownable(msg.sender) {
        if (_collateralToken == address(0)) revert ZeroAddress();
        if (_oracle == address(0)) revert ZeroAddress();
        if (_perpEngine == address(0)) revert ZeroAddress();
        if (_feeManager == address(0)) revert ZeroAddress();

        collateralToken = IERC20(_collateralToken);
        oracle = IPriceOracle(_oracle);
        perpEngine = MockPerpEngine(_perpEngine);
        feeManager = FeeManager(_feeManager);
        minDeposit = _minDeposit;
    }

    // =========================================================================
    // Deposit / Withdraw
    // =========================================================================

    /**
     * @notice Deposits collateral into the vault and mints shares.
     * @dev Shares are minted 1:1 with collateral (scaled to 18 decimals).
     *      User must approve the vault to transfer collateral first.
     * @param amount The amount of collateral to deposit (6-decimal).
     */
    function deposit(uint256 amount) external nonReentrant {
        if (amount == 0) revert ZeroAmount();
        if (amount < minDeposit) revert BelowMinDeposit(amount, minDeposit);

        // Transfer collateral from user
        collateralToken.safeTransferFrom(msg.sender, address(this), amount);

        // Mint shares 1:1 (scaled to 18 decimals)
        uint256 shares = amount * USDC_SCALE;
        _mint(msg.sender, shares);

        // Update user state
        UserState storage state = userStates[msg.sender];
        state.collateralDeposited += amount;
        state.collateral18 += shares; // same as amount * USDC_SCALE
        state.depositTimestamp = block.timestamp;

        totalCollateral += amount;

        emit Deposited(msg.sender, amount, shares);
    }

    /**
     * @notice Withdraws collateral by burning vault shares.
     * @dev User must close any active hedge before withdrawing.
     *      The amount withdrawn is proportional to shares burned.
     * @param shares The number of vault shares to burn (18-decimal).
     */
    function withdraw(uint256 shares) external nonReentrant {
        if (shares == 0) revert ZeroAmount();
        if (balanceOf(msg.sender) < shares) {
            revert InsufficientShares(shares, balanceOf(msg.sender));
        }

        UserState storage state = userStates[msg.sender];
        if (state.hedgeActive) revert HedgeStillActive();

        // Calculate collateral to return (scale from 18 to 6 decimals)
        uint256 collateralToReturn = shares / USDC_SCALE;
        if (collateralToReturn > state.collateralDeposited) {
            collateralToReturn = state.collateralDeposited;
        }

        // Burn shares
        _burn(msg.sender, shares);

        // Update state
        state.collateralDeposited -= collateralToReturn;
        state.collateral18 -= shares;
        totalCollateral -= collateralToReturn;

        // Transfer collateral back
        collateralToken.safeTransfer(msg.sender, collateralToReturn);

        emit Withdrawn(msg.sender, collateralToReturn, shares);
    }

    // =========================================================================
    // Hedge Management
    // =========================================================================

    /**
     * @notice Opens a delta-neutral hedge by shorting via the MockPerpEngine.
     * @dev Uses the user's deposited collateral to back the short position.
     *      The notional size determines the hedge exposure.
     *      hedgeNotional should be specified in 18 decimals.
     * @param hedgeNotional The notional size of the short hedge (18 decimals).
     */
    function openHedge(uint256 hedgeNotional) external nonReentrant {
        UserState storage state = userStates[msg.sender];

        if (state.hedgeActive) revert HedgeAlreadyActive();
        if (hedgeNotional == 0) revert InvalidNotional();
        if (state.collateral18 == 0) revert InsufficientCollateral(hedgeNotional, 0);

        // Get current price for recording
        (uint256 currentPrice, ) = oracle.getLatestPrice();

        // Open short on the perp engine
        perpEngine.openShort(hedgeNotional, state.collateral18);

        // Update user state
        state.hedgeActive = true;
        state.hedgeNotional = hedgeNotional;
        state.hedgeEntryPrice = currentPrice;

        emit HedgeOpened(msg.sender, hedgeNotional, currentPrice);
    }

    /**
     * @notice Closes the user's active hedge.
     * @dev Settles realized P&L from the MockPerpEngine.
     *      Performance fee is charged on positive P&L.
     */
    function closeHedge() external nonReentrant {
        UserState storage state = userStates[msg.sender];
        if (!state.hedgeActive) revert NoActiveHedge();

        // Close the short position on perp engine
        int256 realizedPnl = perpEngine.closeShort();

        // Charge performance fee on profit
        if (realizedPnl > 0) {
            uint256 profit = uint256(realizedPnl);
            uint256 fee = feeManager.calculatePerformanceFee(profit);
            if (fee > 0) {
                feeManager.recordFee(
                    address(collateralToken),
                    msg.sender,
                    fee,
                    "performance"
                );
            }
        }

        // Update user state
        state.hedgeActive = false;
        state.hedgeNotional = 0;
        state.hedgeEntryPrice = 0;

        emit HedgeClosed(msg.sender, realizedPnl);
    }

    // =========================================================================
    // View Functions
    // =========================================================================

    /**
     * @notice Returns the complete position state for a user.
     * @param user The user address.
     * @return collateral Collateral deposited (6 decimals).
     * @return shares Vault shares held (18 decimals).
     * @return hedgeActive Whether a hedge is currently open.
     * @return hedgeNotional Notional size of the hedge (18 decimals).
     * @return unrealizedPnl Current unrealized P&L (18 decimals, signed).
     * @return marginRatio Current margin ratio (basis points).
     * @return cumulativeFunding Total funding accrued (18 decimals, signed).
     */
    function getPositionState(address user) external view returns (
        uint256 collateral,
        uint256 shares,
        bool hedgeActive,
        uint256 hedgeNotional,
        int256 unrealizedPnl,
        uint256 marginRatio,
        int256 cumulativeFunding
    ) {
        UserState storage state = userStates[user];
        collateral = state.collateralDeposited;
        shares = balanceOf(user);
        hedgeActive = state.hedgeActive;
        hedgeNotional = state.hedgeNotional;

        if (state.hedgeActive) {
            unrealizedPnl = perpEngine.getUnrealizedPnl(address(this));
            marginRatio = perpEngine.getMarginRatio(address(this));
            cumulativeFunding = perpEngine.getCumulativeFunding(address(this));
        }
    }

    /**
     * @notice Returns the current oracle price.
     * @return price ETH/USD price (18 decimals).
     * @return updatedAt Timestamp of last update.
     */
    function getOraclePrice() external view returns (uint256 price, uint256 updatedAt) {
        return oracle.getLatestPrice();
    }

    /**
     * @notice Returns the current net exposure.
     * @dev In a perfect delta-neutral strategy, net exposure should be ~0.
     *      Spot exposure = collateral value in ETH terms.
     *      Hedge exposure = -notional (short).
     *      Net = spot - hedge.
     * @param user The user address.
     * @return netExposure The net exposure (positive = long, negative = short).
     */
    function getNetExposure(address user) external view returns (int256 netExposure) {
        UserState storage state = userStates[user];
        if (!state.hedgeActive) {
            return int256(state.collateral18);
        }
        // Net = collateral (spot long) - hedge notional (short)
        netExposure = int256(state.collateral18) - int256(state.hedgeNotional);
    }

    /**
     * @notice Returns the collateral ratio for a user.
     * @param user The user address.
     * @return ratio Collateral ratio in basis points.
     */
    function getCollateralRatio(address user) external view returns (uint256 ratio) {
        UserState storage state = userStates[user];
        if (!state.hedgeActive || state.hedgeNotional == 0) {
            return type(uint256).max;
        }
        ratio = DeltaNeutralMath.calculateCollateralRatio(
            state.collateral18,
            state.hedgeNotional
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
        oracle = IPriceOracle(_newOracle);
        emit OracleUpdated(_newOracle);
    }

    /**
     * @notice Updates the perp engine address. Owner only.
     * @param _newEngine The new perp engine address.
     */
    function setPerpEngine(address _newEngine) external onlyOwner {
        if (_newEngine == address(0)) revert ZeroAddress();
        perpEngine = MockPerpEngine(_newEngine);
        emit PerpEngineUpdated(_newEngine);
    }

    /**
     * @notice Updates the minimum deposit. Owner only.
     * @param _newMin The new minimum deposit amount (6-decimal).
     */
    function setMinDeposit(uint256 _newMin) external onlyOwner {
        minDeposit = _newMin;
    }

    /**
     * @notice Returns vault shares decimals (18).
     */
    function decimals() public pure override returns (uint8) {
        return 18;
    }
}
