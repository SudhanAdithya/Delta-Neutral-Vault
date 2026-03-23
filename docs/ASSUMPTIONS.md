# Financial & Technical Assumptions
## Delta-Neutral Vault Strategy

---

## 1. Market Assumptions

| Parameter | Assumption | Justification |
|-----------|------------|---------------|
| ETH entry price | $2,000 | Round number for calculations |
| Funding rate | 3 bps/day (0.03%) | Approximately 10.95% APR; typical for ETH contango |
| Funding direction | Positive (shorts receive) | Assumes perpetual future trades at premium to spot (contango) |
| Funding constancy | Constant between owner updates | Simplification; real rates vary per 8-hour cycle |
| Price feed freshness | Max 1 hour staleness | Conservative for Chainlink on Sepolia |

---

## 2. Protocol Assumptions

| Parameter | Assumption | Justification |
|-----------|------------|---------------|
| Collateral token | USDC (6 decimals) | Industry standard stablecoin, mocked for testing |
| Internal precision | 18 decimals | Matches Ethereum-native precision |
| Share minting ratio | 1:1 (USDC to shares, scaled) | Simplified; real vaults use exchange rate curves |
| Performance fee | 10% (1000 bps) | Industry standard (Yearn, Convex: 10-20%) |
| Management fee | 0.5% (50 bps) | Below industry average (~2%) |
| Performance fee cap | 20% maximum | Protects users from governance manipulation |
| Management fee cap | 2% maximum | Same protections |

---

## 3. Margin & Risk Assumptions

| Parameter | Assumption | Justification |
|-----------|------------|---------------|
| Maintenance margin | 5% (500 bps) | Standard for crypto perp exchanges |
| Initial margin | Must exceed maintenance | Prevents immediate liquidation |
| Liquidation | Detectable but not auto-triggered | Simplification; real exchanges auto-liquidate |
| No socialized losses | Each position is independent | Simplification |

---

## 4. P&L Calculation Assumptions

| Calculation | Formula | Notes |
|-------------|---------|-------|
| Short P&L | `notional × (entryPrice - currentPrice) / entryPrice` | Standard short P&L formula |
| Funding payment | `notional × dailyRate / 10000 × elapsedSeconds / 86400` | Pro-rated from daily to seconds |
| Total unrealized P&L | `pricePnl + cumulativeFunding + pendingFunding` | Combined view |
| Margin ratio | `(collateral + unrealizedPnl) / notional × 10000` | In basis points |

---

## 5. Oracle Assumptions

| Assumption | Detail |
|------------|--------|
| Price source | Chainlink AggregatorV3Interface |
| Sepolia feed | ETH/USD at `0x694AA1769357215DE4FAC081bf1f309aDC325306` |
| Feed decimals | 8 (normalized to 18 in contract) |
| Negative price | Reverts (invalid) |
| Stale data | Reverts if price is older than staleness threshold |

---

## 6. Hedging Assumptions

| Assumption | Detail |
|------------|--------|
| Hedge type | Simulated perpetual short (no real exchange) |
| Position management | One position per user per vault |
| No slippage | Oracle price used directly (no order book depth) |
| No trading fees | Separate from protocol fees; in practice exchanges charge ~0.05% |
| Mark-to-market | Continuous based on oracle price |

---

## 7. Limitations of Assumptions

1. **Constant funding rate**: Real funding varies based on open interest imbalance
2. **No slippage model**: Real execution would have price impact
3. **No counterparty risk**: Mock engine doesn't simulate exchange risk
4. **Simplified share math**: Real vault shares track NAV over time
5. **No cross-margin**: Each position is isolated
6. **No insurance fund**: No mechanism for socializing losses

---

## 8. Gas Cost Assumptions

| Operation | Estimated Gas | Estimated Cost (at 30 gwei) |
|-----------|---------------|----------------------------|
| Deposit | ~120,000 | ~0.0036 ETH |
| Withdraw | ~100,000 | ~0.003 ETH |
| Open Hedge | ~150,000 | ~0.0045 ETH |
| Close Hedge | ~130,000 | ~0.0039 ETH |
| Accrue Funding | ~60,000 | ~0.0018 ETH |

> Gas costs are estimates and vary with network congestion and optimizer settings.
