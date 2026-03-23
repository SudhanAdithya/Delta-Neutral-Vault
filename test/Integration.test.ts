import { expect } from "chai";
import { ethers } from "hardhat";
import { time } from "@nomicfoundation/hardhat-network-helpers";
import {
  StrategyVault,
  MockUSDC,
  MockOracle,
  MockPerpEngine,
  FeeManager,
  ProjectToken,
} from "../typechain-types";
import { SignerWithAddress } from "@nomicfoundation/hardhat-ethers/signers";

/**
 * @notice Integration test: full delta-neutral strategy lifecycle.
 * 
 * Scenario:
 * 1. Deploy all contracts
 * 2. User deposits 10,000 USDC collateral
 * 3. User opens a $5,000 notional short hedge
 * 4. ETH price moves (simulated via oracle)
 * 5. Funding accrues over 30 days
 * 6. Verify P&L and margin calculations
 * 7. User closes hedge
 * 8. User withdraws collateral
 * 9. Verify final balances
 */
describe("Integration: Full Strategy Lifecycle", function () {
  let vault: StrategyVault;
  let usdc: MockUSDC;
  let oracle: MockOracle;
  let perpEngine: MockPerpEngine;
  let feeManager: FeeManager;
  let projectToken: ProjectToken;
  let deployer: SignerWithAddress;
  let user: SignerWithAddress;

  const INITIAL_PRICE = ethers.parseEther("2000");
  const DEPOSIT_AMOUNT = 10_000_000_000n; // 10,000 USDC (6 decimals)
  const HEDGE_NOTIONAL = ethers.parseEther("5000"); // $5000 short notional
  const USDC_SCALE = 1_000_000_000_000n;

  before(async function () {
    [deployer, user] = await ethers.getSigners();

    // Deploy full stack
    usdc = await (await ethers.getContractFactory("MockUSDC")).deploy();
    projectToken = await (await ethers.getContractFactory("ProjectToken")).deploy(
      ethers.parseEther("10000000")
    );
    oracle = await (await ethers.getContractFactory("MockOracle")).deploy(INITIAL_PRICE);
    perpEngine = await (await ethers.getContractFactory("MockPerpEngine")).deploy(
      await oracle.getAddress(), 3, 500
    );
    feeManager = await (await ethers.getContractFactory("FeeManager")).deploy(
      deployer.address, 1000, 50
    );
    vault = await (await ethers.getContractFactory("StrategyVault")).deploy(
      await usdc.getAddress(),
      await oracle.getAddress(),
      await perpEngine.getAddress(),
      await feeManager.getAddress(),
      10_000_000n
    );

    // Mint USDC to user
    await usdc.connect(user).mint(DEPOSIT_AMOUNT);
  });

  it("Step 1: User deposits collateral", async function () {
    await usdc.connect(user).approve(await vault.getAddress(), DEPOSIT_AMOUNT);
    await vault.connect(user).deposit(DEPOSIT_AMOUNT);

    const shares = await vault.balanceOf(user.address);
    expect(shares).to.equal(DEPOSIT_AMOUNT * USDC_SCALE);

    const state = await vault.getPositionState(user.address);
    expect(state.collateral).to.equal(DEPOSIT_AMOUNT);
    expect(state.hedgeActive).to.be.false;

    console.log("    ✓ Deposited:", DEPOSIT_AMOUNT.toString(), "mUSDC (6 dec)");
    console.log("    ✓ Shares:", shares.toString());
  });

  it("Step 2: User opens a delta-neutral hedge", async function () {
    await vault.connect(user).openHedge(HEDGE_NOTIONAL);

    const state = await vault.getPositionState(user.address);
    expect(state.hedgeActive).to.be.true;
    expect(state.hedgeNotional).to.equal(HEDGE_NOTIONAL);

    console.log("    ✓ Hedge notional:", ethers.formatEther(HEDGE_NOTIONAL), "USD");
    console.log("    ✓ Entry price:", ethers.formatEther(INITIAL_PRICE), "USD");
  });

  it("Step 3: Price drops 10% — short profits", async function () {
    // ETH drops from $2000 to $1800
    await oracle.setPrice(ethers.parseEther("1800"));

    const state = await vault.getPositionState(user.address);
    const pnl = state.unrealizedPnl;

    console.log("    ✓ ETH price: $1800 (down 10%)");
    console.log("    ✓ Unrealized P&L:", ethers.formatEther(pnl), "USD");

    // Short should profit on price drop
    expect(pnl).to.be.gt(0);
  });

  it("Step 4: Price rises 15% — short loses (from original)", async function () {
    // ETH rises from $2000 to $2300
    await oracle.setPrice(ethers.parseEther("2300"));

    const state = await vault.getPositionState(user.address);
    const pnl = state.unrealizedPnl;

    console.log("    ✓ ETH price: $2300 (up 15%)");
    console.log("    ✓ Unrealized P&L:", ethers.formatEther(pnl), "USD");

    // Short should lose on price rise (P&L should be negative)
    expect(pnl).to.be.lt(0);
  });

  it("Step 5: Funding accrues over 30 days", async function () {
    // Reset price to entry for clean funding test
    await oracle.setPrice(INITIAL_PRICE);

    // Advance 30 days
    await time.increase(86400 * 30);

    const state = await vault.getPositionState(user.address);
    const funding = state.cumulativeFunding;

    console.log("    ✓ 30 days elapsed");
    console.log("    ✓ Cumulative funding:", ethers.formatEther(funding), "USD");

    // With positive funding rate (contango), shorts receive funding
    expect(funding).to.be.gt(0);
  });

  it("Step 6: Verify margin ratio is healthy", async function () {
    const state = await vault.getPositionState(user.address);
    const marginRatio = state.marginRatio;

    console.log("    ✓ Margin ratio:", marginRatio.toString(), "bps");

    // Should be well above 5% maintenance margin (500 bps)
    expect(marginRatio).to.be.gt(500n);
  });

  it("Step 7: User closes hedge", async function () {
    await vault.connect(user).closeHedge();

    const state = await vault.getPositionState(user.address);
    expect(state.hedgeActive).to.be.false;
    expect(state.hedgeNotional).to.equal(0);

    console.log("    ✓ Hedge closed successfully");
  });

  it("Step 8: User withdraws all collateral", async function () {
    const sharesBefore = await vault.balanceOf(user.address);
    const usdcBefore = await usdc.balanceOf(user.address);

    await vault.connect(user).withdraw(sharesBefore);

    const usdcAfter = await usdc.balanceOf(user.address);
    const sharesAfter = await vault.balanceOf(user.address);

    expect(sharesAfter).to.equal(0);
    expect(usdcAfter).to.be.gt(usdcBefore);

    console.log("    ✓ Withdrawn USDC:", (usdcAfter - usdcBefore).toString());
    console.log("    ✓ Final USDC balance:", usdcAfter.toString());
  });

  it("Step 9: Vault state is clean", async function () {
    expect(await vault.totalCollateral()).to.equal(0);
    expect(await vault.balanceOf(user.address)).to.equal(0);

    const state = await vault.getPositionState(user.address);
    expect(state.collateral).to.equal(0);
    expect(state.hedgeActive).to.be.false;

    console.log("    ✓ Vault is empty — lifecycle complete");
  });

  it("Step 10: ProjectToken governance token is functional", async function () {
    // Verify DNV token works
    expect(await projectToken.name()).to.equal("DeltaNeutralVault");
    expect(await projectToken.symbol()).to.equal("DNV");

    const totalSupply = await projectToken.totalSupply();
    expect(totalSupply).to.equal(ethers.parseEther("10000000"));

    // Mint some tokens to user
    await projectToken.mint(user.address, ethers.parseEther("1000"));
    expect(await projectToken.balanceOf(user.address)).to.equal(ethers.parseEther("1000"));

    console.log("    ✓ DNV token total supply:", ethers.formatEther(totalSupply));
    console.log("    ✓ User DNV balance:", ethers.formatEther(await projectToken.balanceOf(user.address)));
  });
});
