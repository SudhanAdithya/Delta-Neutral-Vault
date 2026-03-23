# Methodology — Financial Strategy Deep Dive
## Delta-Neutral Arbitrage Using Crypto Lending and Perpetual Futures Hedging

---

## 1. What Is Crypto Lending?

Crypto lending allows holders of digital assets to **lend them to borrowers** and earn interest. The mechanism varies by protocol:

| Protocol | Mechanism | Typical ETH APY |
|----------|-----------|-----------------|
| **Aave** | Over-collateralized pool lending | 2–5% |
| **Compound** | Algorithmic interest rate pools | 1–4% |
| **Lido** | ETH staking delegation | 3–5% |
| **Ethena** | Synthetic dollar yield (USDe) | 5–15% |

**How it works:**
1. Lender deposits ETH into a lending pool
2. Pool issues receipt tokens (aETH, cETH, stETH)
3. Borrowers pay interest; lenders earn yield
4. Interest rate is determined by supply/demand (utilization ratio)

**Key formula:**
```
Lending Income = Principal × APY × (Days / 365)
```

For this project, we assume a **5% APY** on the collateral, representing lending the spot ETH portion of the position.

---

## 2. What Are Perpetual Futures?

Perpetual futures ("perps") are derivative contracts that:
- Track the price of an underlying asset (e.g., ETH)
- Have **no expiration date** (unlike traditional futures)
- Use a **funding rate mechanism** to keep the price anchored to spot

**Short selling via perps:**
- Opening a short position means you **profit when the price drops**
- Short P&L = Notional × (Entry Price − Current Price) / Entry Price

**Key platforms:** dYdX, GMX, Hyperliquid, Binance Futures, Aevo

---

## 3. How Do Funding Rates Work?

The funding rate is a periodic payment between long and short traders:

| Market Condition | Funding Rate | Who Pays | Who Receives |
|-----------------|--------------|----------|-------------|
| **Contango** (futures > spot) | Positive | Longs | **Shorts** |
| **Backwardation** (futures < spot) | Negative | **Shorts** | Longs |

**Typical mechanics:**
- Funding is exchanged every 8 hours on most exchanges
- Rate is proportional to the premium/discount between perp and spot price
- Historical average: ~0.01% per 8 hours = ~0.03% per day = **~10.95% APR**

**Funding payment formula:**
```
Daily Funding = Notional × (Daily Rate in bps / 10,000)
```

---

## 4. The Arbitrage Strategy (Basis Trade)

### 4.1 Strategy Design
The core idea is to **capture the spread** between lending yield and funding income while **eliminating price risk**:

```
Position:
  LONG:  1 ETH spot (or lent/staked ETH)
  SHORT: 1 ETH perpetual futures

Net Delta: +1 ETH − 1 ETH = 0  →  DELTA-NEUTRAL
```

### 4.2 Profit Formula

```
Net Profit ≈ Lending Income + Funding Received − Funding Paid − Fees − Gas − Slippage
```

Expanded:
```
Net P&L = (Collateral × Lending APY × Days/365)
        + (Notional × Daily Funding Rate × Days)
        - Performance Fee (% of profit)
        - Management Fee (% of AUM × Days/365)
        - Gas Cost (entry + exit transactions)
        - Slippage (% of notional × 2 trades)
```

### 4.3 Why It Works
In crypto markets, **contango is the norm** — perpetual futures typically trade at a premium to spot because of speculative demand. This means:
1. Shorts consistently **receive** funding payments
2. Lending ETH also earns yield
3. Since the position is delta-neutral, **price movements cancel out**
4. Profit comes purely from the yield spread

---

## 5. Delta-Neutrality Proof

For a 1:1 hedge ratio:

| Component | Exposure | If ETH +10% | If ETH −10% |
|-----------|----------|-------------|-------------|
| Spot (long 1 ETH) | +1 ETH | +$200 | −$200 |
| Perp short (1 ETH notional) | −1 ETH | −$200 | +$200 |
| **Net** | **0 ETH** | **$0** | **$0** |

The net price P&L is always ≈ $0, regardless of ETH price movement.

---

## 6. Unrealized P&L Estimation

At any point in time, the unrealized P&L has these components:

```
Unrealized P&L = Spot P&L + Short P&L + Cumulative Funding + Lending Income − Fees − Gas

Where:
  Spot P&L     = ETH_held × (Current_Price − Entry_Price)
  Short P&L    = Notional × (Entry_Price − Current_Price) / Entry_Price
  Cum. Funding = Σ(daily_funding) from day 1 to today
  Lending      = Collateral × APY × days_elapsed / 365
```

---

## 7. Collateral and Margin

### 7.1 Collateral
Collateral is the capital deposited to back the short position. It absorbs losses:
```
Effective Collateral = Initial Collateral + Short P&L + Cumulative Funding
```

### 7.2 Margin Ratio
```
Margin Ratio = Effective Collateral / Notional
```

- **Initial Margin**: Minimum required to open (10%)
- **Maintenance Margin**: Minimum to keep position open (5%)
- Below maintenance → position is **liquidatable**

### 7.3 Leverage
```
Leverage = Notional / Collateral
```
- 1× leverage: $10,000 collateral backs $10,000 notional (safest)
- 2× leverage: $10,000 collateral backs $20,000 notional (riskier)

### 7.4 Health Factor (Aave-style)
```
Health Factor = Margin Ratio / Maintenance Margin
```
- HF > 1: Safe
- HF = 1: At liquidation boundary
- HF < 1: Liquidatable

---

## 8. Risks

### 8.1 Funding Rate Risk
If markets enter **backwardation**, funding turns negative and shorts must **pay** longs. This erodes the profit margin.

### 8.2 Liquidation Risk
At higher leverage (2×+), a large price spike against the short can push margin below maintenance, triggering liquidation.

### 8.3 Smart Contract Risk
Bugs in lending or exchange contracts could lead to fund loss. Mitigated by using audited protocols and testing.

### 8.4 Liquidity Risk
In extreme market conditions, it may be difficult to close the short position without significant slippage.

### 8.5 Oracle Risk
Stale or manipulated oracle data could cause incorrect P&L calculations. Mitigated by staleness checks.

### 8.6 Counterparty Risk
On centralized platforms, exchange insolvency is a risk. On-chain protocols reduce but don't eliminate this.

---

## 9. Scenario Analysis

This project simulates 4 scenarios:

| Scenario | ETH Path | Funding | Lending | Key Insight |
|----------|----------|---------|---------|-------------|
| **Base** | Flat ($2,000) | 3 bps/day | 5% APY | Steady positive yield |
| **Optimistic** | +30% to $2,600 | 5 bps/day | 6% APY | Higher yield in contango |
| **Stress** | −40% to $1,200 | −2 bps/day | 3% APY | Negative funding eats profit |
| **GBM** | Random walk | 3 ± noise | 5% APY | Realistic volatility |

---

## 10. References

1. Ethena Labs. "How USDe Maintains Its Peg." https://ethena.fi
2. dYdX. "Perpetual Protocol Documentation." https://docs.dydx.exchange
3. Chainlink. "Using Data Feeds." https://docs.chain.link/data-feeds
4. Aave. "Risk Framework." https://docs.aave.com/risk
5. Binance. "Funding Rate History." https://www.binance.com/en/futures/funding-history
6. OpenZeppelin. "Contracts Library." https://docs.openzeppelin.com/contracts
7. Hull, J.C. "Options, Futures, and Other Derivatives." (Chapters on Futures pricing)
