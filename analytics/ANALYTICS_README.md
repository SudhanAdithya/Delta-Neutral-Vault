# Analytics README
## Quantitative Analysis for Delta-Neutral Vault

---

## CSV Files

| File | Description |
|------|-------------|
| `pnl_scenarios.csv` | 10 P&L scenarios under different market conditions |
| `funding_rate_model.csv` | Cumulative funding effects over time |
| `margin_analysis.csv` | Margin ratio stress test under price movements |

---

## Column Formulas (Pseudocode)

### pnl_scenarios.csv

```
Price_Change_Pct           = (Current - Entry) / Entry × 100
Leverage                   = Hedge_Notional / Collateral
Spot_PnL                   = Collateral × Price_Change_Pct
Short_PnL                  = Notional × (Entry - Current) / Entry
Net_Price_PnL              = Spot_PnL + Short_PnL  (≈ 0 for delta-neutral)
Cumulative_Funding         = Notional × (Daily_Rate / 10000) × Days
Lending_Income             = Collateral × (Lending_APY / 100) × (Days / 365)
Performance_Fee            = max(0, Cumulative_Funding + Lending_Income) × 0.10
Total_Net_PnL              = Cumulative_Funding + Lending_Income - Gas_Cost - Performance_Fee
Margin_Ratio               = (Collateral + Short_PnL) / Notional × 100
```

### funding_rate_model.csv

```
Daily_Funding              = Notional × Daily_Rate_Bps / 10000
Cumulative_Funding         = Daily_Funding × Day
Annualized_APR             = Daily_Rate_Bps × 365 / 10000 × 100
Funding_To_Collateral_Pct  = Cumulative_Funding / Collateral × 100
```

### margin_analysis.csv

```
Short_PnL                  = Notional × (Entry_Price - Current_Price) / Entry_Price
Effective_Margin           = Collateral + Short_PnL
Margin_Ratio               = Effective_Margin / Notional × 100
Below_Maintenance          = Margin_Ratio < 5.00%
Liquidatable               = Below_Maintenance
```

---

## Suggested Charts for Report

### Chart 1: Unrealized P&L vs Underlying Price
- **Type**: Line chart
- **X-axis**: ETH current price ($1,000 to $3,000)
- **Y-axis**: Unrealized P&L (USD)
- **Lines**: Spot P&L (blue), Short P&L (red), Net P&L (green, ≈ 0)
- **Key insight**: Shows delta-neutral nature — net P&L stays flat

### Chart 2: Cumulative Funding Over Time
- **Type**: Multi-line chart
- **X-axis**: Days (1 to 365)
- **Y-axis**: Cumulative funding (USD)
- **Lines**: Different funding rates (1 bps, 3 bps, 5 bps, 10 bps)
- **Key insight**: Shows compounding effect of funding yield

### Chart 3: Margin Ratio Under Stress
- **Type**: Area chart
- **X-axis**: Price change % (-50% to +100%)
- **Y-axis**: Margin ratio (%)
- **Lines**: 1x leverage (blue), 2x leverage (red)
- **Threshold**: Horizontal line at 5% (maintenance margin)
- **Key insight**: Shows at what price move liquidation occurs

### Chart 4: Strategy Payoff Diagram
- **Type**: Line chart
- **X-axis**: ETH price at exit
- **Y-axis**: Total P&L (including funding, fees, gas)
- **Lines**: 30-day hold, 90-day hold, 180-day hold
- **Key insight**: Shows that longer holds accumulate more funding yield

### Chart 5: Sensitivity Analysis (Optional)
- **Type**: Heatmap / table
- **Axes**: Funding rate vs. holding period
- **Values**: Total net P&L
- **Key insight**: Shows optimal conditions for the strategy

---

## Scenario Table (Summary)

| Parameter | Value |
|-----------|-------|
| ETH entry price | $2,000 |
| Collateral | $10,000 USDC |
| Hedge notional | $10,000 (1x leverage) |
| Daily funding rate | 3 bps (0.03%/day) |
| Lending APY | 5% on collateral |
| Performance fee | 10% |
| Management fee | 0.5% |
| Maintenance margin | 5% |
| Gas cost estimate | $15 (4 transactions) |
| Break-even holding period | ~5 days (at 3 bps/day) |

---

## How to Use These CSVs

1. Import into Excel or Google Sheets
2. Create charts using the suggested layouts above
3. Adjust parameters in the "Scenario Table" assumptions
4. Screenshot charts for inclusion in the final report

---

## Excel/Sheets Tips

- Use `Ctrl+T` (Excel) to create formatted tables
- Use conditional formatting to highlight liquidation rows in red
- Use sparklines for compact trend visualization
- Export charts as PNG at high resolution for the report
