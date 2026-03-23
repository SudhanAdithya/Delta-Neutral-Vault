# Etherscan Verification Checklist
## What to Screenshot & Save After Deployment

---

## Contract Verification

For each of the 6 deployed contracts, capture:

### 1. MockUSDC
- [ ] Etherscan contract page URL
- [ ] Screenshot of "Contract" tab showing verified source code
- [ ] Screenshot of "Read Contract" tab
- [ ] Screenshot of deployment transaction

### 2. ProjectToken (DNV)
- [ ] Etherscan contract page URL
- [ ] Screenshot of verified source code
- [ ] Screenshot of "Read Contract" showing name, symbol, totalSupply

### 3. PriceOracle
- [ ] Etherscan contract page URL
- [ ] Screenshot of verified source code
- [ ] Screenshot of "Read Contract" showing getLatestPrice() result
- [ ] **Important**: Show Chainlink feed address in constructor args

### 4. MockPerpEngine
- [ ] Etherscan contract page URL
- [ ] Screenshot of verified source code
- [ ] Screenshot of "Read Contract" showing oracle address, funding rate

### 5. FeeManager
- [ ] Etherscan contract page URL
- [ ] Screenshot of verified source code
- [ ] Screenshot of "Read Contract" showing fee rates

### 6. StrategyVault
- [ ] Etherscan contract page URL
- [ ] Screenshot of verified source code
- [ ] Screenshot of "Read Contract" showing collateralToken, oracle

---

## Transaction Screenshots

Capture these key transactions:

### Setup
- [ ] Deployment transaction for each contract
- [ ] MockUSDC.mint() — minting test tokens

### Strategy Lifecycle
- [ ] MockUSDC.approve() — approving vault to spend USDC
- [ ] StrategyVault.deposit() — depositing collateral
- [ ] StrategyVault.openHedge() — opening a hedge
- [ ] StrategyVault.closeHedge() — closing the hedge
- [ ] StrategyVault.withdraw() — withdrawing collateral

---

## Frontend Screenshots
- [ ] Dashboard with wallet connected
- [ ] Oracle price display
- [ ] After deposit: showing balance and shares
- [ ] After opening hedge: showing position state
- [ ] Unrealized P&L display
- [ ] After closing: showing realized result

---

## Test & Gas Screenshots
- [ ] `npx hardhat test` output showing all tests passing
- [ ] `REPORT_GAS=true npx hardhat test` gas report output
- [ ] (Optional) `npx hardhat coverage` output

---

## How to Include in Report

For each Etherscan link in your report:
```
Contract: StrategyVault
Address: 0x1234...5678
Etherscan: https://sepolia.etherscan.io/address/0x1234...5678#code
```

For screenshots:
- Use PNG format at high resolution
- Include browser URL bar showing Etherscan domain
- Annotate key information if helpful
