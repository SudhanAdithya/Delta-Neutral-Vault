# Deployment Guide
## Delta-Neutral Vault — Sepolia Testnet

---

## Prerequisites

1. **Node.js** ≥ 18 installed
2. **MetaMask** wallet with Sepolia ETH
3. **Alchemy or Infura** account for Sepolia RPC URL
4. **Etherscan API key** for contract verification

### Get Sepolia ETH
- Alchemy Faucet: https://sepoliafaucet.com/
- Google Cloud Faucet: https://cloud.google.com/application/web3/faucet/ethereum/sepolia

---

## Step 1: Configure Environment

```bash
cp .env.example .env
```

Edit `.env` with your values:
```
SEPOLIA_RPC_URL=https://eth-sepolia.g.alchemy.com/v2/YOUR_KEY
PRIVATE_KEY=0xYOUR_DEPLOYER_PRIVATE_KEY
ETHERSCAN_API_KEY=YOUR_ETHERSCAN_KEY
```

> ⚠️ **NEVER** commit your `.env` file or share your private key.

---

## Step 2: Install Dependencies

```bash
npm install
```

---

## Step 3: Compile Contracts

```bash
npx hardhat compile
```

Verify no compilation errors.

---

## Step 4: Deploy to Sepolia

```bash
npx hardhat run scripts/deploy-sepolia.ts --network sepolia
```

**Save the output!** You'll see deployed addresses:
```
MockUSDC:        0x...
ProjectToken:    0x...
PriceOracle:     0x...
MockPerpEngine:  0x...
FeeManager:      0x...
StrategyVault:   0x...
```

---

## Step 5: Verify on Etherscan

1. Open `scripts/verify.ts`
2. Replace all `0xYOUR_...` addresses with actual deployed addresses
3. Run:

```bash
npx hardhat run scripts/verify.ts --network sepolia
```

---

## Step 6: Configure Frontend

1. Open `frontend/src/utils/contracts.js`
2. Update `ADDRESSES` with your deployed addresses
3. Start the frontend:

```bash
cd frontend
npm install
npm run dev
```

---

## Step 7: Test the Deployment

1. Open the frontend at `http://localhost:3000`
2. Connect MetaMask to Sepolia
3. Mint test USDC using the "Mint 10,000 Test USDC" button
4. Deposit collateral
5. Open a hedge
6. Observe position state
7. Close hedge and withdraw

---

## Troubleshooting

| Issue | Solution |
|-------|----------|
| "Insufficient funds" | Get more Sepolia ETH from faucet |
| "Nonce too high" | Reset MetaMask account (Settings > Advanced > Clear Activity) |
| Verification fails | Wait 1-2 minutes after deployment, then retry |
| Oracle stale price | PriceOracle staleness threshold may need increasing for Sepolia |
