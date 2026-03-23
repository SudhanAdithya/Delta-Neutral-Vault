// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/**
 * @title DeltaNeutralMath
 * @author Delta-Neutral Vault Project
 * @notice Pure math library for delta-neutral strategy calculations.
 * @dev All calculations use 18-decimal fixed-point arithmetic.
 *      Basis points: 10000 = 100%. Prices in 18 decimals.
 */
library DeltaNeutralMath {
    /// @dev 1e18 constant for fixed-point operations.
    uint256 internal constant PRECISION = 1e18;
    /// @dev 100% in basis points.
    uint256 internal constant BPS_DENOMINATOR = 10000;
    /// @dev Seconds in one day (used for funding rate calculations).
    uint256 internal constant SECONDS_PER_DAY = 86400;

    /**
     * @notice Calculates unrealized P&L for a SHORT position.
     * @dev PnL = notionalSize * (entryPrice - currentPrice) / entryPrice
     *      Positive when price drops (short profits), negative when price rises.
     * @param entryPrice The price at which the short was opened (18 decimals).
     * @param currentPrice The current price of the underlying (18 decimals).
     * @param notionalSize The notional size of the position in USD (18 decimals).
     * @return pnl The unrealized P&L (signed).
     */
    function calculateShortPnl(
        uint256 entryPrice,
        uint256 currentPrice,
        uint256 notionalSize
    ) internal pure returns (int256 pnl) {
        if (entryPrice == 0) return 0;
        // PnL = notional * (entry - current) / entry
        int256 priceDelta = int256(entryPrice) - int256(currentPrice);
        pnl = (int256(notionalSize) * priceDelta) / int256(entryPrice);
    }

    /**
     * @notice Calculates the margin ratio of a position.
     * @dev marginRatio = (collateral + unrealizedPnl) / notionalSize * 10000
     *      Result is in basis points. Returns 0 if notional is 0.
     * @param collateral The collateral backing the position (18 decimals).
     * @param unrealizedPnl The current unrealized P&L (signed, 18 decimals).
     * @param notionalSize The notional size of the position (18 decimals).
     * @return ratio The margin ratio in basis points (10000 = 100%).
     */
    function calculateMarginRatio(
        uint256 collateral,
        int256 unrealizedPnl,
        uint256 notionalSize
    ) internal pure returns (uint256 ratio) {
        if (notionalSize == 0) return type(uint256).max;

        int256 effectiveMargin = int256(collateral) + unrealizedPnl;
        if (effectiveMargin <= 0) return 0;

        ratio = (uint256(effectiveMargin) * BPS_DENOMINATOR) / notionalSize;
    }

    /**
     * @notice Calculates daily funding payment for a position.
     * @dev funding = notionalSize * dailyFundingRateBps / BPS_DENOMINATOR * elapsedDays
     *      For shorts: positive funding rate means shorts RECEIVE payment.
     * @param notionalSize The notional size of the position (18 decimals).
     * @param dailyFundingRateBps The daily funding rate in basis points (can be negative).
     * @param elapsedSeconds The number of seconds since last accrual.
     * @return fundingPayment The funding payment amount (signed).
     */
    function calculateFunding(
        uint256 notionalSize,
        int256 dailyFundingRateBps,
        uint256 elapsedSeconds
    ) internal pure returns (int256 fundingPayment) {
        if (notionalSize == 0 || elapsedSeconds == 0) return 0;

        // Pro-rate the daily funding over the elapsed period
        fundingPayment = (int256(notionalSize) * dailyFundingRateBps * int256(elapsedSeconds))
            / (int256(BPS_DENOMINATOR) * int256(SECONDS_PER_DAY));
    }

    /**
     * @notice Calculates the collateral ratio (collateral / notional).
     * @param collateral The total collateral (18 decimals).
     * @param notionalSize The notional exposure (18 decimals).
     * @return ratio The collateral ratio in basis points.
     */
    function calculateCollateralRatio(
        uint256 collateral,
        uint256 notionalSize
    ) internal pure returns (uint256 ratio) {
        if (notionalSize == 0) return type(uint256).max;
        ratio = (collateral * BPS_DENOMINATOR) / notionalSize;
    }

    /**
     * @notice Calculates leverage from collateral and notional size.
     * @param notionalSize The notional exposure (18 decimals).
     * @param collateral The collateral amount (18 decimals).
     * @return leverage The leverage multiple * 100 (e.g., 200 = 2x leverage).
     */
    function calculateLeverage(
        uint256 notionalSize,
        uint256 collateral
    ) internal pure returns (uint256 leverage) {
        if (collateral == 0) return type(uint256).max;
        leverage = (notionalSize * 100) / collateral;
    }

    /**
     * @notice Checks if a position is below the maintenance margin threshold.
     * @param collateral The collateral amount (18 decimals).
     * @param unrealizedPnl The unrealized P&L (signed).
     * @param notionalSize The notional size (18 decimals).
     * @param maintenanceMarginBps The maintenance margin in basis points.
     * @return True if the position should be liquidated.
     */
    function isLiquidatable(
        uint256 collateral,
        int256 unrealizedPnl,
        uint256 notionalSize,
        uint256 maintenanceMarginBps
    ) internal pure returns (bool) {
        uint256 marginRatio = calculateMarginRatio(collateral, unrealizedPnl, notionalSize);
        return marginRatio < maintenanceMarginBps;
    }
}
