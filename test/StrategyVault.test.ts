import { expect } from "chai";
import { ethers } from "hardhat";
import { StrategyVault, MockUSDC, MockOracle, MockPerpEngine, FeeManager } from "../typechain-types";
import { SignerWithAddress } from "@nomicfoundation/hardhat-ethers/signers";

describe("StrategyVault", function () {
  let vault: StrategyVault;
  let usdc: MockUSDC;
  let oracle: MockOracle;
  let perpEngine: MockPerpEngine;
  let feeManager: FeeManager;
  let owner: SignerWithAddress;
  let user1: SignerWithAddress;
  let user2: SignerWithAddress;

  const INITIAL_PRICE = ethers.parseEther("2000"); // $2000
  const MIN_DEPOSIT = 10_000_000n; // 10 USDC (6 decimals)
  const DEPOSIT_AMOUNT = 1000_000_000n; // 1000 USDC (6 decimals)
  const USDC_SCALE = 1_000_000_000_000n; // 1e12

  beforeEach(async function () {
    [owner, user1, user2] = await ethers.getSigners();

    // Deploy MockUSDC
    const USDC = await ethers.getContractFactory("MockUSDC");
    usdc = await USDC.deploy();

    // Deploy MockOracle
    const Oracle = await ethers.getContractFactory("MockOracle");
    oracle = await Oracle.deploy(INITIAL_PRICE);

    // Deploy MockPerpEngine
    const Engine = await ethers.getContractFactory("MockPerpEngine");
    perpEngine = await Engine.deploy(await oracle.getAddress(), 3, 500);

    // Deploy FeeManager
    const Fee = await ethers.getContractFactory("FeeManager");
    feeManager = await Fee.deploy(owner.address, 1000, 50);

    // Deploy StrategyVault
    const Vault = await ethers.getContractFactory("StrategyVault");
    vault = await Vault.deploy(
      await usdc.getAddress(),
      await oracle.getAddress(),
      await perpEngine.getAddress(),
      await feeManager.getAddress(),
      MIN_DEPOSIT
    );

    // Mint USDC to users
    await usdc.connect(user1).mint(DEPOSIT_AMOUNT * 10n);
    await usdc.connect(user2).mint(DEPOSIT_AMOUNT * 10n);
  });

  describe("Deposits", function () {
    it("Should accept deposits and mint shares", async function () {
      await usdc.connect(user1).approve(await vault.getAddress(), DEPOSIT_AMOUNT);
      await expect(vault.connect(user1).deposit(DEPOSIT_AMOUNT))
        .to.emit(vault, "Deposited")
        .withArgs(user1.address, DEPOSIT_AMOUNT, DEPOSIT_AMOUNT * USDC_SCALE);

      // Check shares minted (1:1 with USDC scaled to 18 decimals)
      const shares = await vault.balanceOf(user1.address);
      expect(shares).to.equal(DEPOSIT_AMOUNT * USDC_SCALE);
    });

    it("Should update user state on deposit", async function () {
      await usdc.connect(user1).approve(await vault.getAddress(), DEPOSIT_AMOUNT);
      await vault.connect(user1).deposit(DEPOSIT_AMOUNT);

      const state = await vault.userStates(user1.address);
      expect(state.collateralDeposited).to.equal(DEPOSIT_AMOUNT);
    });

    it("Should update total collateral", async function () {
      await usdc.connect(user1).approve(await vault.getAddress(), DEPOSIT_AMOUNT);
      await vault.connect(user1).deposit(DEPOSIT_AMOUNT);
      expect(await vault.totalCollateral()).to.equal(DEPOSIT_AMOUNT);
    });

    it("Should revert deposit below minimum", async function () {
      const tooSmall = MIN_DEPOSIT - 1n;
      await usdc.connect(user1).approve(await vault.getAddress(), tooSmall);
      await expect(
        vault.connect(user1).deposit(tooSmall)
      ).to.be.revertedWithCustomError(vault, "BelowMinDeposit");
    });

    it("Should revert deposit of zero", async function () {
      await expect(
        vault.connect(user1).deposit(0)
      ).to.be.revertedWithCustomError(vault, "ZeroAmount");
    });

    it("Should allow multiple deposits", async function () {
      await usdc.connect(user1).approve(await vault.getAddress(), DEPOSIT_AMOUNT * 3n);
      await vault.connect(user1).deposit(DEPOSIT_AMOUNT);
      await vault.connect(user1).deposit(DEPOSIT_AMOUNT);

      const state = await vault.userStates(user1.address);
      expect(state.collateralDeposited).to.equal(DEPOSIT_AMOUNT * 2n);
    });
  });

  describe("Withdrawals", function () {
    beforeEach(async function () {
      await usdc.connect(user1).approve(await vault.getAddress(), DEPOSIT_AMOUNT);
      await vault.connect(user1).deposit(DEPOSIT_AMOUNT);
    });

    it("Should allow full withdrawal", async function () {
      const shares = await vault.balanceOf(user1.address);
      const balanceBefore = await usdc.balanceOf(user1.address);

      await vault.connect(user1).withdraw(shares);

      const balanceAfter = await usdc.balanceOf(user1.address);
      expect(balanceAfter - balanceBefore).to.equal(DEPOSIT_AMOUNT);
    });

    it("Should burn shares on withdrawal", async function () {
      const shares = await vault.balanceOf(user1.address);
      await vault.connect(user1).withdraw(shares);
      expect(await vault.balanceOf(user1.address)).to.equal(0);
    });

    it("Should revert withdrawal with insufficient shares", async function () {
      const tooMany = (await vault.balanceOf(user1.address)) + 1n;
      await expect(
        vault.connect(user1).withdraw(tooMany)
      ).to.be.revertedWithCustomError(vault, "InsufficientShares");
    });

    it("Should revert withdrawal of zero", async function () {
      await expect(
        vault.connect(user1).withdraw(0)
      ).to.be.revertedWithCustomError(vault, "ZeroAmount");
    });

    it("Should revert withdrawal while hedge is active", async function () {
      // Open a hedge first
      const hedgeNotional = ethers.parseEther("500");
      await vault.connect(user1).openHedge(hedgeNotional);

      const shares = await vault.balanceOf(user1.address);
      await expect(
        vault.connect(user1).withdraw(shares)
      ).to.be.revertedWithCustomError(vault, "HedgeStillActive");
    });
  });

  describe("Hedge Operations", function () {
    beforeEach(async function () {
      await usdc.connect(user1).approve(await vault.getAddress(), DEPOSIT_AMOUNT);
      await vault.connect(user1).deposit(DEPOSIT_AMOUNT);
    });

    it("Should open a hedge successfully", async function () {
      const hedgeNotional = ethers.parseEther("500");
      await expect(vault.connect(user1).openHedge(hedgeNotional))
        .to.emit(vault, "HedgeOpened");
    });

    it("Should update user hedge state", async function () {
      const hedgeNotional = ethers.parseEther("500");
      await vault.connect(user1).openHedge(hedgeNotional);

      const state = await vault.userStates(user1.address);
      expect(state.hedgeActive).to.be.true;
      expect(state.hedgeNotional).to.equal(hedgeNotional);
    });

    it("Should revert opening hedge without deposit", async function () {
      const hedgeNotional = ethers.parseEther("500");
      await expect(
        vault.connect(user2).openHedge(hedgeNotional)
      ).to.be.revertedWithCustomError(vault, "InsufficientCollateral");
    });

    it("Should revert opening second hedge", async function () {
      const hedgeNotional = ethers.parseEther("500");
      await vault.connect(user1).openHedge(hedgeNotional);
      await expect(
        vault.connect(user1).openHedge(hedgeNotional)
      ).to.be.revertedWithCustomError(vault, "HedgeAlreadyActive");
    });

    it("Should revert opening hedge with zero notional", async function () {
      await expect(
        vault.connect(user1).openHedge(0)
      ).to.be.revertedWithCustomError(vault, "InvalidNotional");
    });

    it("Should close hedge successfully", async function () {
      const hedgeNotional = ethers.parseEther("500");
      await vault.connect(user1).openHedge(hedgeNotional);

      await expect(vault.connect(user1).closeHedge())
        .to.emit(vault, "HedgeClosed");
    });

    it("Should revert closing hedge when none is active", async function () {
      await expect(
        vault.connect(user1).closeHedge()
      ).to.be.revertedWithCustomError(vault, "NoActiveHedge");
    });

    it("Should reset hedge state after closing", async function () {
      const hedgeNotional = ethers.parseEther("500");
      await vault.connect(user1).openHedge(hedgeNotional);
      await vault.connect(user1).closeHedge();

      const state = await vault.userStates(user1.address);
      expect(state.hedgeActive).to.be.false;
      expect(state.hedgeNotional).to.equal(0);
    });
  });

  describe("View Functions", function () {
    beforeEach(async function () {
      await usdc.connect(user1).approve(await vault.getAddress(), DEPOSIT_AMOUNT);
      await vault.connect(user1).deposit(DEPOSIT_AMOUNT);
    });

    it("Should return oracle price", async function () {
      const [price] = await vault.getOraclePrice();
      expect(price).to.equal(INITIAL_PRICE);
    });

    it("Should return position state", async function () {
      const state = await vault.getPositionState(user1.address);
      expect(state.collateral).to.equal(DEPOSIT_AMOUNT);
      expect(state.shares).to.equal(DEPOSIT_AMOUNT * USDC_SCALE);
      expect(state.hedgeActive).to.be.false;
    });

    it("Should return net exposure", async function () {
      // Without hedge: net exposure = collateral value
      const netExposure = await vault.getNetExposure(user1.address);
      expect(netExposure).to.equal(DEPOSIT_AMOUNT * USDC_SCALE);
    });

    it("Should return collateral ratio", async function () {
      const ratio = await vault.getCollateralRatio(user1.address);
      // No hedge => max
      expect(ratio).to.equal(ethers.MaxUint256);
    });
  });

  describe("Admin Functions", function () {
    it("Should allow owner to update oracle", async function () {
      const Oracle = await ethers.getContractFactory("MockOracle");
      const newOracle = await Oracle.deploy(ethers.parseEther("3000"));
      await vault.setOracle(await newOracle.getAddress());
    });

    it("Should allow owner to update min deposit", async function () {
      await vault.setMinDeposit(20_000_000n);
      expect(await vault.minDeposit()).to.equal(20_000_000n);
    });

    it("Should revert non-owner admin calls", async function () {
      await expect(
        vault.connect(user1).setMinDeposit(1)
      ).to.be.revertedWithCustomError(vault, "OwnableUnauthorizedAccount");
    });
  });
});
