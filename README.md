# Delta-Neutral DeFi Arbitrage & Hedging System

> A production-style academic project implementing an on-chain delta-neutral vault strategy using Solidity smart contracts, Chainlink oracles, a mock perpetual futures engine, and a React dashboard.

---

## Table of Contents

- [Overview](#overview)
- [Architecture](#architecture)
- [Contract Design](#contract-design)
- [Strategy Mechanics](#strategy-mechanics)
- [Project Structure](#project-structure)
- [Getting Started](#getting-started)
- [Testing](#testing)
- [Deployment](#deployment)
- [Frontend Dashboard](#frontend-dashboard)
- [Analytics](#analytics)
- [Advanced Functionality](#advanced-functionality)
- [Security Considerations](#security-considerations)
- [Limitations & Future Work](#limitations--future-work)
- [License](#license)

---

## Overview

This project implements a **delta-neutral vault** strategy on Ethereum. Users deposit stablecoin collateral (USDC) into a smart contract vault, which simultaneously opens a **perpetual short hedge** to neutralize directional price risk. The vault earns yield from the **funding rate spread** (basis trade) — the difference between spot and perpetual futures prices.

### Key Features

- **On-chain vault** with ERC20 share tokens (dnvUSDC)
- **Chainlink oracle integration** for real-time ETH/USD prices
- **Mock perpetual engine** simulating short positions, funding accrual, margin, and P&L
- **Protocol fee system** with configurable performance and management fees
- **Governance token** (DNV) with supply cap and ownership controls
- **React dashboard** with wallet connect, live oracle data, and position management
- **Comprehensive test suite** with 40+ test cases and full lifecycle integration test
- **Gas reporting** via `hardhat-gas-reporter`

---

## Architecture

```
┌──────────────┐     ┌──────────────┐     ┌──────────────┐
│  Frontend    │────▶│ StrategyVault│────▶│MockPerpEngine│
│  (React)     │     │   (Core)     │     │  (Hedge Sim) │
└──────────────┘     └──────┬───────┘     └──────┬───────┘
                            │                    │
                     ┌──────▼───────┐     ┌──────▼───────┐
                     │  FeeManager  │     │  PriceOracle │
                     │  (Fees)      │     │  (Chainlink) │
                     └──────────────┘     └──────────────┘
                     
                     ┌──────────────┐
                     │ ProjectToken │
                     │   (DNV/Gov)  │
                     └──────────────┘
```

### Strategy Flow

1. **Deposit**: User deposits USDC → vault mints share tokens
2. **Hedge Open**: User opens a perpetual short position via MockPerpEngine
3. **Delta-Neutral**: Spot exposure (collateral) + Short exposure (hedge) ≈ 0 net delta
4. **Funding Yield**: Short position accrues funding rate payments (in contango)
5. **Monitor**: Dashboard shows unrealized P&L, margin ratio, cumulative funding
6. **Close**: User closes hedge → P&L realized → performance fee charged
7. **Withdraw**: User burns shares → receives collateral + net profit

---

## Contract Design

| Contract | Description | Key Functions |
|----------|-------------|---------------|
| `StrategyVault.sol` | Core vault for deposits, withdrawals, hedge lifecycle | `deposit()`, `withdraw()`, `openHedge()`, `closeHedge()`, `getPositionState()` |
| `MockPerpEngine.sol` | Perpetual short position simulator | `openShort()`, `closeShort()`, `accrueFunding()`, `getUnrealizedPnl()` |
| `PriceOracle.sol` | Chainlink AggregatorV3 wrapper | `getLatestPrice()`, `setStalenessThreshold()` |
| `MockOracle.sol` | Testing oracle with settable price | `setPrice()`, `getLatestPrice()` |
| `FeeManager.sol` | Performance/management fee collection | `calculatePerformanceFee()`, `withdrawFees()` |
| `ProjectToken.sol` | ERC20 governance token (DNV) | `mint()`, `burn()` |
| `MockUSDC.sol` | Test stablecoin (6 decimals) | `mint()`, `mintTo()` |
| `DeltaNeutralMath.sol` | Math library for P&L, margin, funding | `calculateShortPnl()`, `calculateMarginRatio()` |

---

## Project Structure

```
delta-neutral-vault/
├── contracts/
│   ├── core/         # StrategyVault, FeeManager
│   ├── hedge/        # MockPerpEngine
│   ├── oracle/       # PriceOracle, MockOracle
│   ├── token/        # ProjectToken (DNV), MockUSDC
│   ├── libraries/    # DeltaNeutralMath
│   └── interfaces/   # IPriceOracle, IMockPerpEngine, IStrategyVault
├── scripts/          # Deploy (local, Sepolia) and verify scripts
├── test/             # Unit tests + integration test
├── frontend/         # Vite + React dashboard
├── docs/             # Project documentation
├── analytics/        # CSV templates and quantitative analysis
├── hardhat.config.ts
├── package.json
└── README.md
```

---

## Getting Started

### Prerequisites

- Node.js ≥ 18
- npm or yarn
- MetaMask browser extension (for frontend)

### Installation

```bash
# Clone the project
cd delta-neutral-vault

# Install Hardhat dependencies
npm install

# Install frontend dependencies
cd frontend && npm install && cd ..
```

### Environment Setup

```bash
# Copy environment template
cp .env.example .env
# Edit .env with your keys (for Sepolia deployment)
```

---

## Testing

```bash
# Run all tests
npx hardhat test

# Run with gas reporting
REPORT_GAS=true npx hardhat test

# Run a specific test file
npx hardhat test test/Integration.test.ts
```

### Test Coverage

| Test File | Tests | Description |
|-----------|-------|-------------|
| `ProjectToken.test.ts` | 10 | Mint, burn, access control, supply cap |
| `MockPerpEngine.test.ts` | 17 | Shorts, P&L, funding, margin, liquidation |
| `StrategyVault.test.ts` | 16 | Deposits, withdrawals, hedge ops, views |
| `FeeManager.test.ts` | 10 | Fee calc, recording, admin |
| `Integration.test.ts` | 10 | Full lifecycle with logging |

---

## Deployment

### Local Development

```bash
# Terminal 1: Start local node
npx hardhat node

# Terminal 2: Deploy contracts
npx hardhat run scripts/deploy-local.ts --network localhost
```

### Sepolia Testnet

```bash
# Ensure .env is configured with RPC URL, private key, and Etherscan API key
npx hardhat run scripts/deploy-sepolia.ts --network sepolia

# Verify contracts on Etherscan
# Update addresses in scripts/verify.ts first
npx hardhat run scripts/verify.ts --network sepolia
```

See [DEPLOYMENT_GUIDE.md](docs/DEPLOYMENT_GUIDE.md) for detailed instructions.

---

## Frontend Dashboard

```bash
cd frontend
npm install
npm run dev
```

**Features:**
- MetaMask wallet connection
- Live oracle price display
- Deposit/withdraw USDC collateral
- Open/close short hedge
- Real-time position state (P&L, margin, funding)
- Transaction status notifications
- Dark glassmorphism design

---

## Analytics

See `analytics/` for CSV templates with formulas for:
- P&L scenarios across different ETH price movements
- Funding rate cumulative effects over time
- Margin ratio stress testing
- Strategy payoff diagrams

See [ANALYTICS_README.md](analytics/ANALYTICS_README.md) for formulas and chart suggestions.

---

## Advanced Functionality

| Category | Implementation |
|----------|---------------|
| **Chainlink Oracle** | `PriceOracle.sol` wraps AggregatorV3Interface with staleness checks |
| **DeFi Protocol Simulation** | `MockPerpEngine.sol` simulates perp exchange with funding/margin/P&L |
| **Frontend Design** | React + Vite dashboard with wallet connect and glassmorphism UI |
| **Gas Optimization** | Hardhat gas reporter, optimizer enabled at 200 runs |
| **Tokenomics** | DNV governance token with supply cap and fee discount utility |

---

## Security Considerations

- **ReentrancyGuard** on all state-changing functions in vault and perp engine
- **SafeERC20** for token transfers (prevents non-reverting token issues)
- **Ownable** access control on admin functions
- **Input validation** with custom errors for clear revert reasons
- **Staleness checks** on oracle price data
- **Maintenance margin** enforcement before opening shorts

---

## Limitations & Future Work

- **Mock perpetual engine**: No real protocol integration (would use dYdX, GMX, or Hyperliquid)
- **Single-user hedge**: Current design opens hedge per vault, not per user
- **No auto-liquidation**: Liquidation is queryable but not automatically triggered
- **Simplified funding**: Constant rate between updates (real protocols use dynamic rates)
- **Future**: Multi-asset vaults, automated rebalancing, cross-chain deployment, governance

---

## License

MIT License. For academic use.
