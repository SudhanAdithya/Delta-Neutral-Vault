// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/**
 * @title IStrategyVault
 * @notice Interface for the Delta-Neutral Strategy Vault.
 */
interface IStrategyVault {
    /// @notice Emitted when a user deposits collateral.
    event Deposited(address indexed user, uint256 amount, uint256 sharesIssued);
    /// @notice Emitted when a user withdraws collateral.
    event Withdrawn(address indexed user, uint256 amount, uint256 sharesBurned);
    /// @notice Emitted when a hedge is opened for a user.
    event HedgeOpened(address indexed user, uint256 notionalSize, uint256 entryPrice);
    /// @notice Emitted when a hedge is closed for a user.
    event HedgeClosed(address indexed user, int256 realizedPnl);
    /// @notice Emitted when fees are collected.
    event FeesCollected(address indexed user, uint256 feeAmount);

    function deposit(uint256 amount) external;
    function withdraw(uint256 shares) external;
    function openHedge(uint256 hedgeNotional) external;
    function closeHedge() external;
    function getPositionState(address user) external view returns (
        uint256 collateral,
        uint256 shares,
        bool hedgeActive,
        uint256 hedgeNotional,
        int256 unrealizedPnl,
        uint256 marginRatio,
        int256 cumulativeFunding
    );
}
