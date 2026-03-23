# Screenshot Checklist for Maximum Marks

Capture **all** of the following screenshots for your submission.
Name files using the numbering below for organization.

---

## Wallet & Deployment (5 screenshots)
- [ ] `01_wallet_sepolia_eth.png` — MetaMask showing Sepolia ETH balance
- [ ] `02_compile_output.png` — Terminal: `npx hardhat compile` success
- [ ] `03_deploy_output.png` — Terminal: deployment script with all contract addresses
- [ ] `04_deploy_tx_etherscan.png` — Etherscan: deployment transaction receipt
- [ ] `05_gas_report.png` — Terminal: `REPORT_GAS=true npx hardhat test` gas table

## Token Contract (4 screenshots)
- [ ] `06_token_etherscan_overview.png` — Etherscan: ProjectToken (DNV) overview page
- [ ] `07_token_verified_code.png` — Etherscan: "Contract" tab showing verified Solidity source
- [ ] `08_token_mint_tx.png` — Etherscan: mint() transaction receipt
- [ ] `09_token_transfer_tx.png` — Etherscan: token transfer transaction

## Contract Verification (4 screenshots)
- [ ] `10_vault_verified.png` — Etherscan: StrategyVault verified contract
- [ ] `11_perp_engine_verified.png` — Etherscan: MockPerpEngine verified contract
- [ ] `12_oracle_verified.png` — Etherscan: PriceOracle verified contract
- [ ] `13_fee_manager_verified.png` — Etherscan: FeeManager verified contract

## Contract Interaction (4 screenshots)
- [ ] `14_deposit_tx.png` — Etherscan: deposit() transaction with events
- [ ] `15_open_hedge_tx.png` — Etherscan: openHedge() transaction with events
- [ ] `16_close_hedge_tx.png` — Etherscan: closeHedge() transaction with events
- [ ] `17_read_position.png` — Etherscan: "Read Contract" → getPositionState() output

## Oracle Integration (2 screenshots)
- [ ] `18_oracle_price_read.png` — Etherscan: getLatestPrice() showing Chainlink data
- [ ] `19_oracle_price_frontend.png` — Frontend: Oracle price component with live data

## Frontend Dashboard (5 screenshots)
- [ ] `20_frontend_landing.png` — Dashboard landing page (wallet not connected)
- [ ] `21_frontend_connected.png` — Dashboard with wallet connected showing all components
- [ ] `22_frontend_deposit.png` — Deposit form with amount entered
- [ ] `23_frontend_hedge.png` — Hedge panel with position active
- [ ] `24_frontend_position.png` — Position view showing P&L, margin, funding

## Test Suite (2 screenshots)
- [ ] `25_tests_passing.png` — Terminal: `npx hardhat test` all green
- [ ] `26_test_coverage.png` — Terminal: coverage report summary

## Simulation & Plots (6 screenshots)
- [ ] `27_sim_output.png` — Terminal: simulation runner output with scenario summary
- [ ] `28_plot_pnl_vs_price.png` — Chart 1: P&L vs underlying price
- [ ] `29_plot_cum_funding.png` — Chart 2: Cumulative funding over time
- [ ] `30_plot_margin_stress.png` — Chart 3: Margin ratio under stress
- [ ] `31_plot_payoff.png` — Chart 4: Strategy payoff diagram
- [ ] `32_plot_sensitivity.png` — Chart 5: Sensitivity heatmap
- [ ] `33_plot_cum_pnl.png` — Chart 6: Cumulative P&L across scenarios

## Excel Workbook (3 screenshots)
- [ ] `34_excel_assumptions.png` — Assumptions sheet with parameters
- [ ] `35_excel_positions.png` — Positions sheet with daily data and chart
- [ ] `36_excel_scenario.png` — Scenario summary comparison chart

---

**Total: 35+ screenshots**

Save all to `screenshots/` folder. Use consistent PNG format at high resolution.
