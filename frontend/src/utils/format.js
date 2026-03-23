import { ethers } from "ethers";

/**
 * Formats a BigInt value to a human-readable string.
 * @param {bigint} value - The value to format.
 * @param {number} decimals - Number of decimals in the value.
 * @param {number} displayDecimals - Number of decimals to display.
 * @returns {string} Formatted string.
 */
export function formatTokenAmount(value, decimals = 18, displayDecimals = 2) {
  if (value === undefined || value === null) return "0.00";
  try {
    const formatted = ethers.formatUnits(value, decimals);
    return parseFloat(formatted).toFixed(displayDecimals);
  } catch {
    return "0.00";
  }
}

/**
 * Formats a USD price value.
 * @param {bigint} value - Price in 18 decimals.
 * @returns {string} Formatted USD string.
 */
export function formatUSD(value) {
  if (!value) return "$0.00";
  try {
    const num = parseFloat(ethers.formatEther(value));
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: "USD",
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(num);
  } catch {
    return "$0.00";
  }
}

/**
 * Formats a signed P&L value.
 * @param {bigint} value - Signed P&L in 18 decimals.
 * @returns {object} { text, className }
 */
export function formatPnl(value) {
  if (!value) return { text: "$0.00", className: "neutral" };
  try {
    const num = parseFloat(ethers.formatEther(value));
    const sign = num >= 0 ? "+" : "";
    return {
      text: `${sign}${new Intl.NumberFormat("en-US", {
        style: "currency",
        currency: "USD",
      }).format(num)}`,
      className: num > 0 ? "positive" : num < 0 ? "negative" : "neutral",
    };
  } catch {
    return { text: "$0.00", className: "neutral" };
  }
}

/**
 * Formats basis points to percentage.
 * @param {bigint} bps - Value in basis points.
 * @returns {string} Percentage string.
 */
export function formatBps(bps) {
  if (!bps) return "0.00%";
  try {
    const pct = Number(bps) / 100;
    return `${pct.toFixed(2)}%`;
  } catch {
    return "0.00%";
  }
}

/**
 * Shortens an Ethereum address for display.
 * @param {string} address - Full address.
 * @returns {string} Shortened address.
 */
export function shortenAddress(address) {
  if (!address) return "";
  return `${address.slice(0, 6)}...${address.slice(-4)}`;
}

/**
 * Formats a timestamp to a readable date.
 * @param {bigint|number} timestamp - Unix timestamp.
 * @returns {string} Formatted date string.
 */
export function formatTimestamp(timestamp) {
  if (!timestamp) return "N/A";
  const date = new Date(Number(timestamp) * 1000);
  return date.toLocaleString();
}
