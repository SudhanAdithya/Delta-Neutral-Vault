// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "@openzeppelin/contracts/access/Ownable.sol";
import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";

/**
 * @title FeeManager
 * @author Delta-Neutral Vault Project
 * @notice Manages protocol fee collection and distribution.
 * @dev Supports two fee types:
 *      1. Management fee: Flat percentage of AUM charged periodically.
 *      2. Performance fee: Percentage of profits taken on withdrawal.
 *      
 *      Fee rates are configurable by the owner up to a maximum cap.
 *      Collected fees can be withdrawn by the owner to the treasury.
 *
 * @custom:security Uses SafeERC20 for token transfers.
 */
contract FeeManager is Ownable {
    using SafeERC20 for IERC20;

    // =========================================================================
    // Constants
    // =========================================================================

    /// @notice Maximum performance fee: 20% (2000 bps).
    uint256 public constant MAX_PERFORMANCE_FEE_BPS = 2000;
    /// @notice Maximum management fee: 2% (200 bps).
    uint256 public constant MAX_MANAGEMENT_FEE_BPS = 200;
    /// @notice Basis points denominator.
    uint256 public constant BPS_DENOMINATOR = 10000;

    // =========================================================================
    // State
    // =========================================================================

    /// @notice Performance fee in basis points (default: 10% = 1000 bps).
    uint256 public performanceFeeBps;
    /// @notice Management fee in basis points (default: 0.5% = 50 bps).
    uint256 public managementFeeBps;

    /// @notice Treasury address that receives collected fees.
    address public treasury;

    /// @notice Total fees collected per token (token address => amount).
    mapping(address => uint256) public collectedFees;

    // =========================================================================
    // Events
    // =========================================================================

    event PerformanceFeeUpdated(uint256 oldFee, uint256 newFee);
    event ManagementFeeUpdated(uint256 oldFee, uint256 newFee);
    event TreasuryUpdated(address oldTreasury, address newTreasury);
    event FeeCollected(address indexed token, address indexed from, uint256 amount, string feeType);
    event FeesWithdrawn(address indexed token, address indexed to, uint256 amount);

    // =========================================================================
    // Errors
    // =========================================================================

    error FeeTooHigh(uint256 requested, uint256 maximum);
    error ZeroAddress();
    error NoFeesToWithdraw();

    // =========================================================================
    // Constructor
    // =========================================================================

    /**
     * @notice Deploys the FeeManager.
     * @param _treasury Address to receive protocol fees.
     * @param _performanceFeeBps Initial performance fee (basis points).
     * @param _managementFeeBps Initial management fee (basis points).
     */
    constructor(
        address _treasury,
        uint256 _performanceFeeBps,
        uint256 _managementFeeBps
    ) Ownable(msg.sender) {
        if (_treasury == address(0)) revert ZeroAddress();
        if (_performanceFeeBps > MAX_PERFORMANCE_FEE_BPS) {
            revert FeeTooHigh(_performanceFeeBps, MAX_PERFORMANCE_FEE_BPS);
        }
        if (_managementFeeBps > MAX_MANAGEMENT_FEE_BPS) {
            revert FeeTooHigh(_managementFeeBps, MAX_MANAGEMENT_FEE_BPS);
        }

        treasury = _treasury;
        performanceFeeBps = _performanceFeeBps;
        managementFeeBps = _managementFeeBps;
    }

    // =========================================================================
    // Fee Calculation
    // =========================================================================

    /**
     * @notice Calculates the performance fee on a profit amount.
     * @param profit The profit amount (18 decimals).
     * @return fee The performance fee to deduct.
     */
    function calculatePerformanceFee(uint256 profit) external view returns (uint256 fee) {
        fee = (profit * performanceFeeBps) / BPS_DENOMINATOR;
    }

    /**
     * @notice Calculates the management fee on an AUM amount.
     * @param aum The assets under management (18 decimals).
     * @return fee The management fee to deduct.
     */
    function calculateManagementFee(uint256 aum) external view returns (uint256 fee) {
        fee = (aum * managementFeeBps) / BPS_DENOMINATOR;
    }

    // =========================================================================
    // Fee Collection (called by vault)
    // =========================================================================

    /**
     * @notice Records a fee collection. Called by the vault contract.
     * @param token The token address the fee is denominated in.
     * @param from The user the fee was collected from.
     * @param amount The fee amount.
     * @param feeType A string label ("performance" or "management").
     */
    function recordFee(
        address token,
        address from,
        uint256 amount,
        string calldata feeType
    ) external {
        collectedFees[token] += amount;
        emit FeeCollected(token, from, amount, feeType);
    }

    // =========================================================================
    // Admin Functions
    // =========================================================================

    /**
     * @notice Withdraws collected fees to the treasury. Owner only.
     * @param token The token to withdraw fees for.
     */
    function withdrawFees(address token) external onlyOwner {
        uint256 amount = collectedFees[token];
        if (amount == 0) revert NoFeesToWithdraw();

        collectedFees[token] = 0;
        IERC20(token).safeTransfer(treasury, amount);

        emit FeesWithdrawn(token, treasury, amount);
    }

    /**
     * @notice Updates the performance fee. Owner only.
     * @param _newFeeBps New performance fee in basis points.
     */
    function setPerformanceFee(uint256 _newFeeBps) external onlyOwner {
        if (_newFeeBps > MAX_PERFORMANCE_FEE_BPS) {
            revert FeeTooHigh(_newFeeBps, MAX_PERFORMANCE_FEE_BPS);
        }
        emit PerformanceFeeUpdated(performanceFeeBps, _newFeeBps);
        performanceFeeBps = _newFeeBps;
    }

    /**
     * @notice Updates the management fee. Owner only.
     * @param _newFeeBps New management fee in basis points.
     */
    function setManagementFee(uint256 _newFeeBps) external onlyOwner {
        if (_newFeeBps > MAX_MANAGEMENT_FEE_BPS) {
            revert FeeTooHigh(_newFeeBps, MAX_MANAGEMENT_FEE_BPS);
        }
        emit ManagementFeeUpdated(managementFeeBps, _newFeeBps);
        managementFeeBps = _newFeeBps;
    }

    /**
     * @notice Updates the treasury address. Owner only.
     * @param _newTreasury New treasury address.
     */
    function setTreasury(address _newTreasury) external onlyOwner {
        if (_newTreasury == address(0)) revert ZeroAddress();
        emit TreasuryUpdated(treasury, _newTreasury);
        treasury = _newTreasury;
    }
}
