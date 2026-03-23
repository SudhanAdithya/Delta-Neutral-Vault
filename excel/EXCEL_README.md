# Excel Workbook Blueprint
## Delta-Neutral Vault Strategy Analysis

---

## How to Use

1. Open a **new Excel workbook**
2. Import each CSV below into its own worksheet using **Data → From Text/CSV**
3. Format each sheet as a **table** (Ctrl+T)
4. Add charts as described below
5. Apply conditional formatting for liquidation/negative P&L cells

---

## Sheet 1: Assumptions
**File:** `assumptions.csv`

| Column | Description |
|--------|-------------|
| parameter | Strategy parameter name |
| value | Numeric value |

These are the global inputs for the strategy. Change these to run sensitivity analysis.

---

## Sheet 2: Positions (Base Case)
**File:** `positions_base_case.csv`

| Column | Excel Formula Equivalent |
|--------|--------------------------|
| day | Row index |
| eth_price | Price path input |
| spot_pnl | `= spot_eth_exposure * (eth_price - entry_price)` |
| short_pnl | `= hedge_notional * (entry_price - eth_price) / entry_price` |
| net_price_pnl | `= spot_pnl + short_pnl` |
| daily_funding_rate_bps | Input (constant or variable) |
| cum_funding | `= SUMPRODUCT(hedge_notional * daily_rate_bps / 10000, days)` |
| cum_lending | `= collateral * lending_apy * day / 365` |
| gross_profit | `= cum_funding + cum_lending` |
| perf_fee | `= MAX(0, gross_profit * 0.10)` |
| mgmt_fee | `= collateral * 0.005 * day / 365` |
| total_net_pnl | `= net_price_pnl + cum_funding + cum_lending - perf_fee - mgmt_fee - gas - slippage` |
| margin_ratio_pct | `= (collateral + short_pnl + cum_funding) / hedge_notional * 100` |
| health_factor | `= margin_ratio_pct / maintenance_margin_pct` |
| is_liquidatable | `= IF(margin_ratio_pct < 5, TRUE, FALSE)` |

**Charts to create:**
- Line chart: `total_net_pnl` over `day`
- Line chart: `margin_ratio_pct` over `day` with threshold line at 5%

---

## Sheet 3: Trades
**File:** `trades.csv`

| Column | Description |
|--------|-------------|
| scenario | Which scenario |
| trade | Open Short / Close Short |
| day | Day of trade |
| price | ETH price at trade |
| notional | Hedge notional size |
| collateral | Collateral amount |
| gas_cost | Gas for this transaction |
| slippage_cost | Slippage cost |

---

## Sheet 4: Lending Yield
**File:** `lending_yield.csv`

| Column | Formula |
|--------|---------|
| day | Day number |
| cum_lending | `= collateral * lending_apy * day / 365` |
| daily_lending | `= cum_lending[today] - cum_lending[yesterday]` |

**Chart:** Bar chart of daily lending income

---

## Sheet 5: Perp Funding
**File:** `perp_funding.csv`

| Column | Formula |
|--------|---------|
| day | Day number |
| daily_funding_rate_bps | Input funding rate |
| cum_funding | `= SUM(daily_funding_usd[1:day])` |
| daily_funding_usd | `= hedge_notional * daily_rate_bps / 10000` |

**Chart:** Cumulative funding line chart

---

## Sheet 6: Margin & Collateral
**File:** `margin_collateral.csv`

| Column | Formula |
|--------|---------|
| margin_ratio_pct | `= effective_collateral / hedge_notional * 100` |
| health_factor | `= margin_ratio_pct / 5` |
| is_liquidatable | `= margin_ratio_pct < 5` |

**Conditional formatting:** Red fill for `is_liquidatable = TRUE`

---

## Sheet 7: Unrealized P&L Decomposition
**File:** `unrealized_pnl.csv`

Full decomposition of P&L components. Create a **stacked area chart** showing:
- spot_pnl (blue)
- short_pnl (red)
- cum_funding (green)
- cum_lending (cyan)
- Subtract: perf_fee, mgmt_fee, gas_cost, slippage_cost

---

## Sheet 8: Scenario Summary
**File:** `scenario_summary.csv`

Side-by-side comparison of all 4 scenarios. Create a **grouped bar chart** comparing:
- total_net_pnl across scenarios
- annualized_return_pct across scenarios

---

## Key Excel Formulas Reference

```excel
# Spot P&L
= eth_qty * (current_price - entry_price)

# Short P&L
= notional * (entry_price - current_price) / entry_price

# Net P&L (delta-neutral)
= spot_pnl + short_pnl    // ≈ 0

# Daily funding income
= notional * funding_rate_bps / 10000

# Cumulative funding
= SUMPRODUCT($B$2:B2)     // running sum

# Lending income
= collateral * lending_apy * day / 365

# Margin ratio
= (collateral + short_pnl + cum_funding) / notional * 100

# Health factor
= margin_ratio / maintenance_margin

# Break-even days
= (gas_cost + slippage_cost) / (daily_funding + daily_lending)

# Annualized return
= (total_pnl / collateral) * (365 / holding_days) * 100
```
