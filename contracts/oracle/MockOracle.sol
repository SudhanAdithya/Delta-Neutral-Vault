// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "../interfaces/IPriceOracle.sol";
import "@openzeppelin/contracts/access/Ownable.sol";

/**
 * @title MockOracle
 * @author Delta-Neutral Vault Project
 * @notice Mock price oracle for local testing and development.
 * @dev Allows the owner to manually set the price, simulating Chainlink feeds.
 *      Implements the same IPriceOracle interface as PriceOracle.sol.
 */
contract MockOracle is IPriceOracle, Ownable {
    /// @notice The current mock price in 18 decimals.
    uint256 private _price;

    /// @notice The timestamp of the last price update.
    uint256 private _updatedAt;

    /// @notice Emitted when the mock price is updated.
    event PriceUpdated(uint256 oldPrice, uint256 newPrice);

    error ZeroPrice();

    /**
     * @notice Deploys the MockOracle with an initial price.
     * @param initialPrice The initial ETH/USD price in 18 decimals.
     *        Example: 2000 USD = 2000 * 1e18 = 2000000000000000000000
     */
    constructor(uint256 initialPrice) Ownable(msg.sender) {
        if (initialPrice == 0) revert ZeroPrice();
        _price = initialPrice;
        _updatedAt = block.timestamp;
    }

    /**
     * @notice Returns the current mock price.
     * @return price The mock price in 18 decimals.
     * @return updatedAt The timestamp of the last update.
     */
    function getLatestPrice() external view override returns (uint256 price, uint256 updatedAt) {
        return (_price, _updatedAt);
    }

    /**
     * @notice Returns 18 decimals.
     */
    function decimals() external pure override returns (uint8) {
        return 18;
    }

    /**
     * @notice Sets a new mock price. Owner only.
     * @param newPrice The new price in 18 decimals.
     */
    function setPrice(uint256 newPrice) external onlyOwner {
        if (newPrice == 0) revert ZeroPrice();
        emit PriceUpdated(_price, newPrice);
        _price = newPrice;
        _updatedAt = block.timestamp;
    }

    /**
     * @notice Returns the raw price value (for test convenience).
     */
    function price() external view returns (uint256) {
        return _price;
    }
}
