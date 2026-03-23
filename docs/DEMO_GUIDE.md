# Demo Guide
## Delta-Neutral Vault — Live Walkthrough

---

## Quick Demo (5 minutes)

### 1. Start Local Environment

```bash
# Terminal 1: Start Hardhat node
npx hardhat node

# Terminal 2: Deploy contracts
npx hardhat run scripts/deploy-local.ts --network localhost
```

### 2. Start Frontend

```bash
# Terminal 3: Start frontend
cd frontend
npm run dev
```

### 3. Configure MetaMask

1. Open MetaMask
2. Add Custom Network:
   - Network Name: Hardhat Local
   - RPC URL: `http://127.0.0.1:8545`
   - Chain ID: `31337`
   - Currency: ETH
3. Import the first Hardhat account:
   - Private Key: `0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80`
   - (This is the default Hardhat account #0 — DO NOT use on mainnet)

---

## Demo Walkthrough

### Step 1: Connect Wallet
- Open `http://localhost:3000`
- Click "Connect Wallet"
- Approve MetaMask connection
- **Verify**: Wallet address appears in navbar

### Step 2: Mint Test USDC
- Click "🪙 Mint 10,000 Test USDC"
- Approve the transaction in MetaMask
- **Verify**: USDC balance updates to 10,000

### Step 3: Deposit Collateral
- Enter `1000` in the deposit field
- Click "📥 Deposit Collateral"
- Approve two transactions: (1) USDC approval, (2) deposit
- **Verify**: Vault shares appear, collateral shows in position view

### Step 4: View Oracle Price
- Oracle price card shows current ETH/USD price
- **Verify**: Price shows $2,000.00 (mock oracle default)

### Step 5: Open Hedge
- Enter `500` in hedge notional field (represents $500 short)
- Click "🔒 Open Short Hedge"
- **Verify**: 
  - Hedge status changes to "Active"
  - Position view shows hedge notional, entry price
  - Margin ratio displayed

### Step 6: Observe P&L
- **For a full demo**: Use Hardhat console to change the oracle price:
  ```bash
  npx hardhat console --network localhost
  
  const oracle = await ethers.getContractAt("MockOracle", "ORACLE_ADDRESS");
  await oracle.setPrice(ethers.parseEther("1800")); // Drop 10%
  ```
- Refresh dashboard — unrealized P&L should be positive (short profits on drop)

### Step 7: Close Hedge
- Click "🔓 Close Hedge & Realize P&L"
- **Verify**: P&L is realized, hedge status returns to inactive

### Step 8: Withdraw
- Enter your share balance in the withdraw field
- Click "📤 Withdraw Collateral"
- **Verify**: USDC returned to wallet, vault shares burned

---

## Key Points to Highlight During Demo

1. **Delta-neutral mechanism**: Explain how spot + short = 0 net exposure
2. **Funding rate**: Show cumulative funding accrual (advance time on Hardhat)
3. **Oracle integration**: Show price fetching via Chainlink interface
4. **Security**: Point out ReentrancyGuard, SafeERC20, access control
5. **Test suite**: Run `npx hardhat test` to show all tests passing
6. **Gas report**: Run `REPORT_GAS=true npx hardhat test` to show gas usage

---

## Advanced Demo: Time Manipulation

```javascript
// In Hardhat console, advance 30 days:
await ethers.provider.send("evm_increaseTime", [86400 * 30]);
await ethers.provider.send("evm_mine", []);
// Refresh dashboard to see 30 days of funding accrued
```
