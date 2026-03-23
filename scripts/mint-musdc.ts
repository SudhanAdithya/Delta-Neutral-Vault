import { ethers } from "hardhat";

async function main() {
  const [deployer] = await ethers.getSigners();
  console.log("Minting with account:", deployer.address);

  const mockUSDCAddress = "0xA1704BccD7A73d22ad86343d716d4a35EbfC2825"; // deployed address
  const mockUSDC = await ethers.getContractAt("MockUSDC", mockUSDCAddress);

  // Mint 10,000 mUSDC (6 decimals)
  const amount = ethers.parseUnits("10000", 6);
  const tx = await mockUSDC.mint(amount);
  await tx.wait();

  console.log(`Minted 10,000 mUSDC to ${deployer.address}`);
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
