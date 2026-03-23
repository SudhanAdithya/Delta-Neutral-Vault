import { ethers } from "hardhat";

/**
 * @notice Deployment script for local development (Hardhat network).
 * Deploys all contracts with mock oracle and test tokens.
 */
async function main() {
  const [deployer] = await ethers.getSigners();
  console.log("Deploying contracts with account:", deployer.address);
  console.log("Account balance:", (await ethers.provider.getBalance(deployer.address)).toString());

  // =========================================================================
  // 1. Deploy MockUSDC
  // =========================================================================
  const MockUSDC = await ethers.getContractFactory("MockUSDC");
  const mockUSDC = await MockUSDC.deploy();
  await mockUSDC.waitForDeployment();
  console.log("MockUSDC deployed at:", await mockUSDC.getAddress());

  // =========================================================================
  // 2. Deploy ProjectToken (DNV) - Initial supply: 10M tokens
  // =========================================================================
  const ProjectToken = await ethers.getContractFactory("ProjectToken");
  const initialSupply = ethers.parseEther("10000000"); // 10M DNV
  const projectToken = await ProjectToken.deploy(initialSupply);
  await projectToken.waitForDeployment();
  console.log("ProjectToken (DNV) deployed at:", await projectToken.getAddress());

  // =========================================================================
  // 3. Deploy MockOracle (ETH/USD = $2000)
  // =========================================================================
  const MockOracle = await ethers.getContractFactory("MockOracle");
  const initialPrice = ethers.parseEther("2000"); // $2000 ETH/USD
  const mockOracle = await MockOracle.deploy(initialPrice);
  await mockOracle.waitForDeployment();
  console.log("MockOracle deployed at:", await mockOracle.getAddress());

  // =========================================================================
  // 4. Deploy MockPerpEngine
  // =========================================================================
  const MockPerpEngine = await ethers.getContractFactory("MockPerpEngine");
  const dailyFundingRate = 3; // 3 bps/day = ~10.95% APR (typical contango)
  const maintenanceMargin = 500; // 5% maintenance margin
  const perpEngine = await MockPerpEngine.deploy(
    await mockOracle.getAddress(),
    dailyFundingRate,
    maintenanceMargin
  );
  await perpEngine.waitForDeployment();
  console.log("MockPerpEngine deployed at:", await perpEngine.getAddress());

  // =========================================================================
  // 5. Deploy FeeManager
  // =========================================================================
  const FeeManager = await ethers.getContractFactory("FeeManager");
  const performanceFee = 1000; // 10% performance fee
  const managementFee = 50;    // 0.5% management fee
  const feeManager = await FeeManager.deploy(
    deployer.address, // treasury = deployer for testing
    performanceFee,
    managementFee
  );
  await feeManager.waitForDeployment();
  console.log("FeeManager deployed at:", await feeManager.getAddress());

  // =========================================================================
  // 6. Deploy StrategyVault
  // =========================================================================
  const StrategyVault = await ethers.getContractFactory("StrategyVault");
  const minDeposit = 10_000_000; // 10 USDC (6 decimals)
  const strategyVault = await StrategyVault.deploy(
    await mockUSDC.getAddress(),
    await mockOracle.getAddress(),
    await perpEngine.getAddress(),
    await feeManager.getAddress(),
    minDeposit
  );
  await strategyVault.waitForDeployment();
  console.log("StrategyVault deployed at:", await strategyVault.getAddress());

  // =========================================================================
  // Summary
  // =========================================================================
  console.log("\n=== Deployment Complete ===");
  console.log("MockUSDC:       ", await mockUSDC.getAddress());
  console.log("ProjectToken:   ", await projectToken.getAddress());
  console.log("MockOracle:     ", await mockOracle.getAddress());
  console.log("MockPerpEngine: ", await perpEngine.getAddress());
  console.log("FeeManager:     ", await feeManager.getAddress());
  console.log("StrategyVault:  ", await strategyVault.getAddress());

  // Mint test USDC to deployer
  const mintAmount = 1_000_000_000_000; // 1M USDC (6 decimals)
  await mockUSDC.mint(mintAmount);
  console.log("\nMinted 1,000,000 mUSDC to deployer");

  return {
    mockUSDC: await mockUSDC.getAddress(),
    projectToken: await projectToken.getAddress(),
    mockOracle: await mockOracle.getAddress(),
    perpEngine: await perpEngine.getAddress(),
    feeManager: await feeManager.getAddress(),
    strategyVault: await strategyVault.getAddress(),
  };
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
