# Build Order — Day-by-Day Execution Plan
## Delta-Neutral DeFi Arbitrage & Hedging System

---

## Day 1: Foundation Setup
1. Install Node.js, Hardhat, and dependencies
   ```bash
   npm install
   ```
2. Compile all contracts
   ```bash
   npx hardhat compile
   ```
3. Run test suite on local Hardhat network
   ```bash
   npx hardhat test
   ```
4. Start local node and deploy contracts
   ```bash
   npx hardhat node
   npx hardhat run scripts/deploy-local.ts --network localhost
   ```
5. Fix any compilation or test issues

---

## Day 2: Understand the Contracts
1. Read through each Solidity file and understand the architecture:
   - `ProjectToken.sol` → ERC20 governance token
   - `MockUSDC.sol` → test collateral
   - `PriceOracle.sol` → Chainlink wrapper
   - `MockOracle.sol` → test oracle
   - `MockPerpEngine.sol` → perpetual futures engine
   - `StrategyVault.sol` → core vault (deposit/hedge/withdraw)
   - `FeeManager.sol` → fee collection
   - `DeltaNeutralMath.sol` → shared math library
2. Draw the architecture diagram showing contract interactions
3. Begin writing the Methodology section of the report

---

## Day 3: Sepolia Deployment
1. Get Sepolia ETH from a faucet
2. Create `.env` file from `.env.example`:
   ```bash
   cp .env.example .env
   # Fill in: SEPOLIA_URL, PRIVATE_KEY, ETHERSCAN_API_KEY
   ```
3. Deploy to Sepolia:
   ```bash
   npx hardhat run scripts/deploy-sepolia.ts --network sepolia
   ```
4. Verify all contracts on Etherscan:
   ```bash
   npx hardhat run scripts/verify.ts --network sepolia
   ```
5. **Take screenshots** (items 01–13 from SCREENSHOT_CHECKLIST)

---

## Day 4: Contract Interaction on Sepolia
1. On Etherscan, use "Write Contract" tab to:
   - Mint MockUSDC to your wallet
   - Approve StrategyVault to spend USDC
   - Deposit USDC into the vault
   - Open a hedge
   - Close the hedge
   - Withdraw
2. Take screenshots of each transaction (items 14–18)
3. Note down all contract addresses and tx hashes

---

## Day 5: Frontend
1. Install frontend dependencies:
   ```bash
   cd frontend
   npm install
   ```
2. Update contract addresses in `src/utils/contracts.js`
3. Copy ABIs from `artifacts/` to `src/abi/`
4. Start dev server:
   ```bash
   npm run dev
   ```
5. Connect MetaMask and test all features
6. Take frontend screenshots (items 20–24)

---

## Day 6: Simulation
1. Install Python dependencies:
   ```bash
   cd simulation
   pip install -r requirements.txt
   ```
2. Run the simulation:
   ```bash
   python run_simulation.py
   ```
3. Review generated CSVs in `excel/`
4. Review generated charts in `plots/`
5. Take simulation screenshots (items 27–33)

---

## Day 7: Excel Workbook
1. Open Excel and create a new workbook
2. Import each CSV from `excel/` into its own sheet
3. Follow `excel/EXCEL_README.md` for formatting
4. Create charts as described in the README
5. Apply conditional formatting
6. Take Excel screenshots (items 34–36)

---

## Day 8: Report Writing
1. Use `docs/REPORT_OUTLINE.md` as your template
2. Fill in all sections with your own understanding
3. Insert screenshots from `screenshots/`
4. Insert charts from `plots/`
5. Fill in Etherscan links table
6. Write the "What I Learned" section

---

## Day 9: Polish & Additional Documentation
1. Review all code for clean comments
2. Run gas report and add to report
3. Write abstract and conclusion
4. Add references section
5. Review `docs/ORIGINALITY_NOTES.md` and incorporate key points

---

## Day 10: Video & Submission
1. Follow `docs/VIDEO_DEMO_OUTLINE.md` to record demo
2. Do a final review of all materials
3. Organize submission folder:
   ```
   submission/
   ├── contracts/          (all .sol files)
   ├── scripts/            (deployment scripts)
   ├── test/               (test files)
   ├── frontend/           (React app)
   ├── excel/              (CSV data + Excel workbook)
   ├── plots/              (chart PNGs)
   ├── screenshots/        (all screenshots)
   ├── docs/               (all documentation)
   ├── simulation/         (Python code)
   ├── report.pdf          (final report)
   └── README.md           (project overview)
   ```
4. Submit!

---

## Quick Reference: Key Commands
```bash
# Compile contracts
npx hardhat compile

# Run tests
npx hardhat test

# Gas report
REPORT_GAS=true npx hardhat test

# Start local node
npx hardhat node

# Deploy local
npx hardhat run scripts/deploy-local.ts --network localhost

# Deploy Sepolia
npx hardhat run scripts/deploy-sepolia.ts --network sepolia

# Verify on Etherscan
npx hardhat run scripts/verify.ts --network sepolia

# Start frontend
cd frontend && npm run dev

# Run simulation
cd simulation && python run_simulation.py
```
