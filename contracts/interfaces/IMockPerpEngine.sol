// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/**
 * @title IMockPerpEngine
 * @notice Interface for the perpetual futures simulation engine.
 * @dev Defines the contract API for opening/closing shorts, accruing funding, and querying position state.
 */
interface IMockPerpEngine {
    /// @notice Emitted when a short position is opened.
    event ShortOpened(address indexed trader, uint256 notionalSize, uint256 entryPrice, uint256 collateral);
    /// @notice Emitted when a short position is closed.
    event ShortClosed(address indexed trader, int256 realizedPnl);
    /// @notice Emitted when funding is accrued on a position.
    event FundingAccrued(address indexed trader, int256 fundingAmount, uint256 cumulativeFunding);

    /**
     * @notice Opens a perpetual short position for the caller.
     * @param notionalSize The notional size of the short in USD (18 decimals).
     * @param collateral The collateral amount backing the position (18 decimals).
     */
    function openShort(uint256 notionalSize, uint256 collateral) external;

    /**
     * @notice Closes the caller's short position, settling realized P&L.
     * @return realizedPnl The realized profit or loss from the position.
     */
    function closeShort() external returns (int256 realizedPnl);

    /**
     * @notice Accrues funding on the caller's position based on elapsed time and funding rate.
     */
    function accrueFunding() external;

    /**
     * @notice Returns the unrealized P&L of a trader's position at the current oracle price.
     * @param trader The address of the trader.
     * @return pnl The unrealized P&L (positive = profit, negative = loss).
     */
    function getUnrealizedPnl(address trader) external view returns (int256 pnl);

    /**
     * @notice Returns the current margin ratio of a trader's position.
     * @param trader The address of the trader.
     * @return ratio The margin ratio in basis points (10000 = 100%).
     */
    function getMarginRatio(address trader) external view returns (uint256 ratio);

    /**
     * @notice Returns the total funding accrued on a trader's position.
     * @param trader The address of the trader.
     * @return funding The cumulative funding amount (signed).
     */
    function getCumulativeFunding(address trader) external view returns (int256 funding);

    /**
     * @notice Checks if a trader has an open position.
     * @param trader The address to check.
     * @return True if the trader has an open position.
     */
    function hasOpenPosition(address trader) external view returns (bool);
}
