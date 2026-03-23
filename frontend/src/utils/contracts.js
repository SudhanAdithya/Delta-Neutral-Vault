/**
 * Contract addresses and ABIs for the Delta-Neutral Vault system.
 * 
 * UPDATE these addresses after deployment.
 * For local development, run `npx hardhat run scripts/deploy-local.ts --network localhost`
 * and paste the deployed addresses here.
 */

// ============================================================================
// Contract Addresses (update after deployment)
// ============================================================================
export const ADDRESSES = {
  MockUSDC: "0xA1704BccD7A73d22ad86343d716d4a35EbfC2825",
  ProjectToken: "0xd31C39566BB549d3d2Cd0f242d9D0e86643A72b5",
  PriceOracle: "0x6eF5f464d1F4dfc7d12043ed138b0A694fA2ed09",
  MockPerpEngine: "0x6e13150F390224D3529253d128FbDF529259500f",
  FeeManager: "0xCFAbDbde5b93aAcD80a7F4D98977a065F409904b",
  StrategyVault: "0x564f5b1FAd85dC366cd3613852cC3CF7c72BD0bf",
};

// ============================================================================
// ABIs (minimal required functions)
// ============================================================================

export const MockUSDC_ABI = [
  "function mint(uint256 amount) external",
  "function approve(address spender, uint256 amount) external returns (bool)",
  "function balanceOf(address account) external view returns (uint256)",
  "function decimals() external view returns (uint8)",
  "function allowance(address owner, address spender) external view returns (uint256)",
];

export const StrategyVault_ABI = [
  "function deposit(uint256 amount) external",
  "function withdraw(uint256 shares) external",
  "function openHedge(uint256 hedgeNotional) external",
  "function closeHedge() external",
  "function getPositionState(address user) external view returns (uint256 collateral, uint256 shares, bool hedgeActive, uint256 hedgeNotional, int256 unrealizedPnl, uint256 marginRatio, int256 cumulativeFunding)",
  "function getOraclePrice() external view returns (uint256 price, uint256 updatedAt)",
  "function getNetExposure(address user) external view returns (int256)",
  "function getCollateralRatio(address user) external view returns (uint256)",
  "function balanceOf(address account) external view returns (uint256)",
  "function totalCollateral() external view returns (uint256)",
  "function minDeposit() external view returns (uint256)",
];

export const PriceOracle_ABI = [
  "function getLatestPrice() external view returns (uint256 price, uint256 updatedAt)",
  "function decimals() external pure returns (uint8)",
];

export const MockPerpEngine_ABI = [
  "function getUnrealizedPnl(address trader) external view returns (int256)",
  "function getMarginRatio(address trader) external view returns (uint256)",
  "function getCumulativeFunding(address trader) external view returns (int256)",
  "function hasOpenPosition(address trader) external view returns (bool)",
  "function dailyFundingRateBps() external view returns (int256)",
  "function maintenanceMarginBps() external view returns (uint256)",
];

export const ProjectToken_ABI = [
  "function balanceOf(address account) external view returns (uint256)",
  "function symbol() external view returns (string)",
  "function totalSupply() external view returns (uint256)",
];
