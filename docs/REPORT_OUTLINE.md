# Final Project Report Outline
## Delta-Neutral DeFi Arbitrage & Hedging System

---

## 1. Objective

This project implements a delta-neutral vault strategy on the Ethereum blockchain using Solidity smart contracts. The goal is to demonstrate a production-style DeFi system where users deposit collateral, hedge price risk through a simulated perpetual futures short, and earn yield from the funding rate spread (basis trade). The system integrates Chainlink oracles for external price data and tracks unrealized P&L, margin, collateral ratios, and funding accrual on-chain.

---

## 2. Why I Chose This Topic

- **Real-world DeFi strategy**: Delta-neutral basis trading is widely used by institutional DeFi participants (Ethena, dYdX)
- **Multi-contract complexity**: Requires orchestrating a vault, hedge engine, oracle, and fee system
- **Financial engineering on-chain**: Combines traditional quant concepts (margin, P&L, funding) with smart contract design
- **Academic rigor**: Demonstrates understanding of oracle integration, token standards, reentrancy protection, and gas optimization
- **Industry relevance**: Directly applicable to modern DeFi protocols

---

## 3. Expected Outcomes

1. A functioning vault contract that accepts deposits and mints ERC20 shares
2. A mock perpetual engine simulating realistic short positions with funding
3. Chainlink oracle integration for ETH/USD pricing
4. A React dashboard for interacting with all contracts
5. Comprehensive test coverage demonstrating correctness
6. Quantitative analysis of strategy payoff under different scenarios

---

## 4. Methodology

### 4.1 Research & Design
- Studied existing delta-neutral protocols (Ethena, Basis Trading)
- Analyzed Chainlink AggregatorV3Interface documentation
- Designed modular contract architecture separating concerns

### 4.2 Smart Contract Development
- Used Solidity 0.8.24 with OpenZeppelin 5.x
- Applied NatSpec documentation standards
- Implemented custom error types and detailed event emissions

### 4.3 Testing Strategy
- Unit tests for each contract in isolation
- Integration test for the full strategy lifecycle
- Edge case and revert testing
- Gas consumption measurement

### 4.4 Frontend Development
- React + Vite for fast development
- Ethers.js v6 for blockchain interaction
- Responsive design with CSS glassmorphism

---

## 5. Smart Contract Design

### 5.1 Contract Architecture Diagram

*[Insert architecture diagram here]*

### 5.2 StrategyVault.sol
- Core vault implementing deposit, withdraw, openHedge, closeHedge
- ERC20 share token (dnvUSDC) for proportional ownership
- User state tracking: collateral, shares, hedge status, P&L

### 5.3 MockPerpEngine.sol
- Simulates perpetual short positions
- Tracks: notional size, entry price, cumulative funding, collateral, position state
- Functions: openShort(), closeShort(), accrueFunding(), getUnrealizedPnl()
- Maintenance margin enforcement

### 5.4 PriceOracle.sol
- Wraps Chainlink AggregatorV3Interface
- Normalizes price to 18 decimals
- Staleness check for data freshness

### 5.5 FeeManager.sol
- Performance fee (10% of profits, capped at 20%)
- Management fee (0.5% of AUM, capped at 2%)
- Treasury withdrawal mechanism

### 5.6 ProjectToken.sol (DNV)
- ERC20 governance token
- 100M supply cap
- Owner-controlled minting with burn functionality

### 5.7 DeltaNeutralMath.sol
- Pure math library for margin ratio, P&L, funding, and liquidation calculations

---

## 6. Oracle Integration

### 6.1 Chainlink Price Feed
- Used AggregatorV3Interface for ETH/USD price
- Sepolia feed address: `0x694AA1769357215DE4FAC081bf1f309aDC325306`
- Decimal normalization from 8 to 18 decimals
- Staleness threshold: 1 hour (3600 seconds)

### 6.2 MockOracle for Testing
- Owner-settable price for deterministic testing
- Same interface as production oracle

---

## 7. Hedging and Arbitrage Framework

### 7.1 Delta-Neutral Strategy
- User deposits collateral (long spot exposure)
- System opens perpetual short (offsetting short exposure)
- Net delta ≈ 0 (market-neutral)

### 7.2 Arbitrage Logic
- Exploits the "basis" = futures price - spot price
- In contango (futures > spot), shorts receive positive funding
- Vault earns the spread between spot lending yield and short funding income

### 7.3 Funding Rate Model
- Configurable daily rate in basis points (default: 3 bps/day ≈ 10.95% APR)
- Pro-rated by elapsed seconds
- Accrues to cumulative funding per position

---

## 8. Collateral and Margin Framework

### 8.1 Collateral Management
- Users deposit USDC (6 decimals) as collateral
- Internal accounting scaled to 18 decimals for precision
- Vault tracks per-user collateral and aggregate totals

### 8.2 Margin Calculations
- Initial margin: collateral / notional (must exceed maintenance)
- Maintenance margin: 5% (500 bps, configurable)
- Margin ratio: (collateral + unrealizedPnl) / notional × 10000

### 8.3 Liquidation
- Positions with margin below maintenance are flagged as liquidatable
- Not automatically liquidated (documented limitation)

---

## 9. Funding Rate Assumptions

*See ASSUMPTIONS.md for full details*

- Default rate: 3 bps/day (positive = shorts receive)
- Represents typical ETH contango during bull markets
- Historical reference: Binance average 0.01% per 8 hours

---

## 10. Screenshots and Etherscan Verification

### 10.1 Etherscan Verification

*[Insert Etherscan link for each contract]*

| Contract | Address | Etherscan Link |
|----------|---------|----------------|
| MockUSDC | [address] | [link] |
| ProjectToken | [address] | [link] |
| PriceOracle | [address] | [link] |
| MockPerpEngine | [address] | [link] |
| FeeManager | [address] | [link] |
| StrategyVault | [address] | [link] |

### 10.2 Screenshots

*[Insert screenshots of:]*
- [ ] Contract deployment transaction
- [ ] Etherscan verified contract page
- [ ] Frontend dashboard connected
- [ ] Deposit transaction
- [ ] Hedge open transaction
- [ ] Position state display
- [ ] Oracle price display
- [ ] Test results output

---

## 11. Testing Results

### 11.1 Test Output
*[Paste `npx hardhat test` output here]*

### 11.2 Gas Report
*[Paste gas report output here]*

### 11.3 Coverage Summary
*[Paste coverage output here]*

---

## 12. Gas Discussion

- Solidity optimizer enabled at 200 runs
- Custom errors used instead of require strings (saves ~200 gas per revert)
- Immutable variables for constant addresses (saves ~2100 gas per SLOAD)
- View functions for data reads (no gas for users)
- SafeERC20 adds ~2000 gas but prevents token-related bugs

---

## 13. Limitations

1. **Mock perpetual engine**: Not integrated with a live protocol
2. **Single-user hedge per vault**: Hedge is per-vault, not per-user
3. **No automatic liquidation**: Liquidation state is readable but not enforced
4. **Constant funding rate**: Rate doesn't change dynamically based on market
5. **No multi-collateral support**: Only supports one collateral token
6. **Single price feed**: Only supports ETH/USD

---

## 14. Future Improvements

1. Integration with live perp protocols (dYdX, GMX, Hyperliquid)
2. Multi-collateral vault support
3. Automated position rebalancing
4. Dynamic funding rate via TWAP oracle
5. Cross-chain deployment (Arbitrum, Optimism)
6. Governance voting with DNV token
7. Auto-compounding of funding profits
8. Full DAO treasury management

---

## 15. What I Learned

1. **OpenZeppelin contracts**: Using battle-tested implementations for ERC20, Ownable, ReentrancyGuard
2. **Chainlink integration**: How to fetch, validate, and normalize oracle price data
3. **DeFi architecture**: Vault pattern, composability, separation of concerns
4. **Fixed-point math**: Working with integers for financial calculations (no floats in Solidity)
5. **Testing methodology**: Unit testing, integration testing, and edge case coverage
6. **Gas optimization**: Balancing readability with efficiency
7. **Frontend-contract interaction**: Using ethers.js v6 with MetaMask

---

## Appendix

### A. Contract Source Code
*All code is available in the `contracts/` directory.*

### B. Full Test Output
*[Paste here]*

### C. Environment Configuration
*See `.env.example` for required environment variables.*

### D. References
1. Ethereum documentation: https://docs.soliditylang.org
2. OpenZeppelin docs: https://docs.openzeppelin.com
3. Chainlink docs: https://docs.chain.link
4. Ethena Labs: https://ethena.fi
5. dYdX documentation: https://docs.dydx.exchange
