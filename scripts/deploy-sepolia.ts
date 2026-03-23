import { ethers } from "hardhat";
import * as dotenv from "dotenv";
dotenv.config();

/**
 * @notice Deployment script for Sepolia testnet.
 * Uses real Chainlink ETH/USD price feed.
 */
async function main() {
  const [deployer] = await ethers.getSigners();
  console.log("Deploying to Sepolia with account:", deployer.address);
  console.log("Account balance:", (await ethers.provider.getBalance(deployer.address)).toString());

  // Chainlink ETH/USD on Sepolia
  const CHAINLINK_ETH_USD = process.env.CHAINLINK_ETH_USD_SEPOLIA
    || "0x694AA1769357215DE4FAC081bf1f309aDC325306";

  // =========================================================================
  // 1. Deploy MockUSDC (test token for Sepolia)
  // =========================================================================
  const MockUSDC = await ethers.getContractFactory("MockUSDC");
  const mockUSDC = await MockUSDC.deploy();
  await mockUSDC.waitForDeployment();
  console.log("MockUSDC deployed at:", await mockUSDC.getAddress());

  // =========================================================================
  // 2. Deploy ProjectToken (DNV)
  // =========================================================================
  const ProjectToken = await ethers.getContractFactory("ProjectToken");
  const initialSupply = ethers.parseEther("10000000");
  const projectToken = await ProjectToken.deploy(initialSupply);
  await projectToken.waitForDeployment();
  console.log("ProjectToken deployed at:", await projectToken.getAddress());

  // =========================================================================
  // 3. Deploy PriceOracle (Chainlink)
  // =========================================================================
  const PriceOracle = await ethers.getContractFactory("PriceOracle");
  const stalenessThreshold = 3600; // 1 hour
  const priceOracle = await PriceOracle.deploy(CHAINLINK_ETH_USD, stalenessThreshold);
  await priceOracle.waitForDeployment();
  console.log("PriceOracle (Chainlink) deployed at:", await priceOracle.getAddress());

  // =========================================================================
  // 4. Deploy MockPerpEngine
  // =========================================================================
  const MockPerpEngine = await ethers.getContractFactory("MockPerpEngine");
  const perpEngine = await MockPerpEngine.deploy(
    await priceOracle.getAddress(),
    3,    // 3 bps/day funding rate
    500   // 5% maintenance margin
  );
  await perpEngine.waitForDeployment();
  console.log("MockPerpEngine deployed at:", await perpEngine.getAddress());

  // =========================================================================
  // 5. Deploy FeeManager
  // =========================================================================
  const FeeManager = await ethers.getContractFactory("FeeManager");
  const feeManager = await FeeManager.deploy(
    deployer.address,
    1000,  // 10% performance fee
    50     // 0.5% management fee
  );
  await feeManager.waitForDeployment();
  console.log("FeeManager deployed at:", await feeManager.getAddress());

  // =========================================================================
  // 6. Deploy StrategyVault
  // =========================================================================
  const StrategyVault = await ethers.getContractFactory("StrategyVault");
  const strategyVault = await StrategyVault.deploy(
    await mockUSDC.getAddress(),
    await priceOracle.getAddress(),
    await perpEngine.getAddress(),
    await feeManager.getAddress(),
    10_000_000  // 10 USDC min deposit
  );
  await strategyVault.waitForDeployment();
  console.log("StrategyVault deployed at:", await strategyVault.getAddress());

  // =========================================================================
  // Summary
  // =========================================================================
  console.log("\n=== Sepolia Deployment Complete ===");
  console.log("MockUSDC:       ", await mockUSDC.getAddress());
  console.log("ProjectToken:   ", await projectToken.getAddress());
  console.log("PriceOracle:    ", await priceOracle.getAddress());
  console.log("MockPerpEngine: ", await perpEngine.getAddress());
  console.log("FeeManager:     ", await feeManager.getAddress());
  console.log("StrategyVault:  ", await strategyVault.getAddress());
  console.log("\nChainlink Feed: ", CHAINLINK_ETH_USD);
  console.log("\n⚠️  Save these addresses for verification and frontend configuration!");
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
