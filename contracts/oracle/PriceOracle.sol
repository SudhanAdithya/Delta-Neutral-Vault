// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "@chainlink/contracts/src/v0.8/shared/interfaces/AggregatorV3Interface.sol";
import "../interfaces/IPriceOracle.sol";
import "@openzeppelin/contracts/access/Ownable.sol";

/**
 * @title PriceOracle
 * @author Delta-Neutral Vault Project
 * @notice Chainlink-powered price oracle for the Delta-Neutral Vault system.
 * @dev Wraps a Chainlink AggregatorV3Interface price feed and normalizes
 *      the price to 18 decimals. Includes a staleness check to reject
 *      outdated price data.
 *
 *      Deployed on Sepolia with the ETH/USD feed:
 *      0x694AA1769357215DE4FAC081bf1f309aDC325306
 */
contract PriceOracle is IPriceOracle, Ownable {
    /// @notice The Chainlink aggregator price feed.
    AggregatorV3Interface public immutable priceFeed;

    /// @notice Maximum allowable age for a price update (default: 1 hour).
    uint256 public stalenessThreshold;

    /// @notice Emitted when the staleness threshold is updated.
    event StalenessThresholdUpdated(uint256 oldThreshold, uint256 newThreshold);

    error StalePrice(uint256 updatedAt, uint256 threshold);
    error InvalidPrice(int256 price);
    error InvalidThreshold();

    /**
     * @notice Deploys the PriceOracle with a Chainlink price feed.
     * @param _priceFeed Address of the Chainlink AggregatorV3Interface contract.
     * @param _stalenessThreshold Maximum acceptable age of price data in seconds.
     */
    constructor(
        address _priceFeed,
        uint256 _stalenessThreshold
    ) Ownable(msg.sender) {
        priceFeed = AggregatorV3Interface(_priceFeed);
        stalenessThreshold = _stalenessThreshold;
    }

    /**
     * @notice Returns the latest ETH/USD price normalized to 18 decimals.
     * @dev Fetches latest round data from Chainlink, validates freshness and sign,
     *      then scales to 18 decimals.
     * @return price The current price in 18-decimal USD format.
     * @return updatedAt The timestamp of the latest price update.
     */
    function getLatestPrice() external view override returns (uint256 price, uint256 updatedAt) {
        (
            /* uint80 roundId */,
            int256 answer,
            /* uint256 startedAt */,
            uint256 _updatedAt,
            /* uint80 answeredInRound */
        ) = priceFeed.latestRoundData();

        // Validate price is positive
        if (answer <= 0) revert InvalidPrice(answer);

        // Validate freshness
        if (block.timestamp - _updatedAt > stalenessThreshold) {
            revert StalePrice(_updatedAt, stalenessThreshold);
        }

        // Normalize to 18 decimals
        uint8 feedDecimals = priceFeed.decimals();
        if (feedDecimals < 18) {
            price = uint256(answer) * 10 ** (18 - feedDecimals);
        } else {
            price = uint256(answer) / 10 ** (feedDecimals - 18);
        }

        updatedAt = _updatedAt;
    }

    /**
     * @notice Returns 18 (the normalized decimal count).
     */
    function decimals() external pure override returns (uint8) {
        return 18;
    }

    /**
     * @notice Updates the staleness threshold. Owner only.
     * @param _newThreshold The new maximum acceptable price age in seconds.
     */
    function setStalenessThreshold(uint256 _newThreshold) external onlyOwner {
        if (_newThreshold == 0) revert InvalidThreshold();
        emit StalenessThresholdUpdated(stalenessThreshold, _newThreshold);
        stalenessThreshold = _newThreshold;
    }
}
