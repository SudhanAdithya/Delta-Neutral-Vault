# Video Demo Script Outline
## Delta-Neutral DeFi Arbitrage & Hedging System

Total estimated time: **8–12 minutes**

---

## Part 1: Introduction (1 min)
- Show title slide: project name, your name, date
- State objective: "Design and analysis of an arbitrage strategy using crypto lending and perpetual futures hedging"
- Briefly explain what delta-neutral means in 2 sentences

---

## Part 2: Smart Contract Deployment (2 min)
- **Show MetaMask wallet** with Sepolia ETH
- **Show Hardhat compile output** in terminal
- **Run deployment script**: `npx hardhat run scripts/deploy-sepolia.ts --network sepolia`
- **Show terminal output** with deployed contract addresses
- Switch to Etherscan:
  - Show **ProjectToken (DNV)** verified contract
  - Show **StrategyVault** verified contract
  - Show **MockPerpEngine** verified contract
  - Click "Read Contract" to show oracle price read
  - Click "Write Contract" to show deposit function

---

## Part 3: Token Contract (1 min)
- On Etherscan, show ProjectToken:
  - Token name, symbol, decimals, total supply
  - Show verified source code tab
  - Show a mint transaction
  - Show a transfer transaction
- Briefly mention MockUSDC as collateral token

---

## Part 4: Frontend Dashboard (2 min)
- **Open the React dashboard** in browser
- Show wallet connection with MetaMask
- Show **Oracle Price** component (live ETH/USD from Chainlink)
- **Perform a deposit**: Enter 1000 USDC → click Deposit → show transaction
- Show **Position View** updating:
  - Collateral, shares, hedge status
- **Open a hedge**: Enter notional → click Open Hedge → show transaction
- Show updated position:
  - Hedge active, notional size, entry price, margin ratio, unrealized P&L
- **Close the hedge** and **withdraw**

---

## Part 5: Test Suite (1 min)
- Run `npx hardhat test` in terminal
- Show all tests passing (green checkmarks)
- Run `REPORT_GAS=true npx hardhat test` to show gas report
- Highlight key gas costs for deposit, openHedge, closeHedge

---

## Part 6: Simulation Results (2 min)
- Run `python3 simulation/run_simulation.py` in terminal
- Show summary output with 4 scenarios
- Open saved charts:
  - **Chart 1**: P&L vs Price (proves delta-neutrality)
  - **Chart 5**: Sensitivity heatmap (key insight chart)
  - **Chart 6**: Cumulative P&L across scenarios
- Briefly explain:
  - "Base case earns 13.35% annualized from funding + lending spread"
  - "Stress case shows the risk when funding goes negative"

---

## Part 7: Excel Workbook (1 min)
- Open Excel with imported CSVs
- Show the **Assumptions** sheet
- Show the **Positions** sheet with daily P&L
- Show the **Scenario Summary** comparison
- Show one chart created from the data

---

## Part 8: Key Findings & Conclusion (1 min)
- Summarize:
  - Delta-neutral strategy works as designed
  - Net price P&L ≈ 0 regardless of ETH movement
  - Profit comes from funding rate + lending spread
  - Main risks: negative funding, liquidation at high leverage, smart contract risk
- What I learned:
  - Solidity DeFi patterns, Chainlink oracles, quantitative finance on-chain
- Thank you / end

---

## Recording Tips
- Use 1920×1080 resolution
- Use a clean desktop background
- Turn off notifications
- Prepare all browser tabs in advance
- Use a calm, steady narration pace
- Pause briefly between sections
