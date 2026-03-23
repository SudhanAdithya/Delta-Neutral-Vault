// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/**
 * @title IPriceOracle
 * @notice Interface for price oracle used by the Delta-Neutral Vault system.
 * @dev Both PriceOracle (Chainlink) and MockOracle implement this interface.
 */
interface IPriceOracle {
    /**
     * @notice Returns the latest price of the asset in USD, normalized to 18 decimals.
     * @return price The asset price in 18-decimal USD format.
     * @return updatedAt The timestamp of the last price update.
     */
    function getLatestPrice() external view returns (uint256 price, uint256 updatedAt);

    /**
     * @notice Returns the number of decimals used by the oracle price.
     * @return The number of decimals (always 18 after normalization).
     */
    function decimals() external view returns (uint8);
}
