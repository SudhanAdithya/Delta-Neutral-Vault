import { run } from "hardhat";

/**
 * @notice Etherscan verification script.
 * Addresses updated from Sepolia deployment on 2026-03-22.
 */

// ============================================================================
// DEPLOYED CONTRACT ADDRESSES (Sepolia — 2026-03-22)
// ============================================================================
const DEPLOYER = "0xfb2584F3e0D134f39f5B1662300d7Fb05f8C1bB8";

const CONTRACTS = {
  MockUSDC: {
    address: "0xA1704BccD7A73d22ad86343d716d4a35EbfC2825",
    constructorArgs: [],
  },
  ProjectToken: {
    address: "0xd31C39566BB549d3d2Cd0f242d9D0e86643A72b5",
    constructorArgs: ["10000000000000000000000000"], // 10M * 1e18
  },
  PriceOracle: {
    address: "0x6eF5f464d1F4dfc7d12043ed138b0A694fA2ed09",
    constructorArgs: [
      "0x694AA1769357215DE4FAC081bf1f309aDC325306", // Chainlink ETH/USD Sepolia
      3600, // 1 hour staleness
    ],
  },
  MockPerpEngine: {
    address: "0x6e13150F390224D3529253d128FbDF529259500f",
    constructorArgs: [
      "0x6eF5f464d1F4dfc7d12043ed138b0A694fA2ed09", // PriceOracle address
      3,   // daily funding rate bps
      500, // maintenance margin bps
    ],
  },
  FeeManager: {
    address: "0xCFAbDbde5b93aAcD80a7F4D98977a065F409904b",
    constructorArgs: [
      DEPLOYER, // treasury = deployer
      1000, // 10% performance fee
      50,   // 0.5% management fee
    ],
  },
  StrategyVault: {
    address: "0x564f5b1FAd85dC366cd3613852cC3CF7c72BD0bf",
    constructorArgs: [
      "0xA1704BccD7A73d22ad86343d716d4a35EbfC2825", // MockUSDC
      "0x6eF5f464d1F4dfc7d12043ed138b0A694fA2ed09", // PriceOracle
      "0x6e13150F390224D3529253d128FbDF529259500f", // MockPerpEngine
      "0xCFAbDbde5b93aAcD80a7F4D98977a065F409904b", // FeeManager
      10000000, // 10 USDC min deposit
    ],
  },
};

async function main() {
  console.log("Starting Etherscan verification...\n");

  for (const [name, config] of Object.entries(CONTRACTS)) {
    if (config.address.startsWith("0xYOUR")) {
      console.log(`⏭️  Skipping ${name} — address not set`);
      continue;
    }

    try {
      console.log(`🔍 Verifying ${name} at ${config.address}...`);
      await run("verify:verify", {
        address: config.address,
        constructorArguments: config.constructorArgs,
      });
      console.log(`✅ ${name} verified successfully!\n`);
    } catch (error: any) {
      if (error.message.includes("Already Verified")) {
        console.log(`✅ ${name} already verified.\n`);
      } else {
        console.log(`❌ ${name} verification failed: ${error.message}\n`);
      }
    }
  }

  console.log("Verification complete!");
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
