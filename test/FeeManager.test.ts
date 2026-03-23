import { expect } from "chai";
import { ethers } from "hardhat";
import { FeeManager } from "../typechain-types";
import { SignerWithAddress } from "@nomicfoundation/hardhat-ethers/signers";

describe("FeeManager", function () {
  let feeManager: FeeManager;
  let owner: SignerWithAddress;
  let treasury: SignerWithAddress;
  let user1: SignerWithAddress;

  beforeEach(async function () {
    [owner, treasury, user1] = await ethers.getSigners();
    const Fee = await ethers.getContractFactory("FeeManager");
    feeManager = await Fee.deploy(
      treasury.address,
      1000, // 10% performance fee
      50    // 0.5% management fee
    );
    await feeManager.waitForDeployment();
  });

  describe("Deployment", function () {
    it("Should set correct fee rates", async function () {
      expect(await feeManager.performanceFeeBps()).to.equal(1000);
      expect(await feeManager.managementFeeBps()).to.equal(50);
    });

    it("Should set correct treasury", async function () {
      expect(await feeManager.treasury()).to.equal(treasury.address);
    });

    it("Should revert with zero treasury address", async function () {
      const Fee = await ethers.getContractFactory("FeeManager");
      await expect(
        Fee.deploy(ethers.ZeroAddress, 1000, 50)
      ).to.be.revertedWithCustomError(Fee, "ZeroAddress");
    });

    it("Should revert if performance fee exceeds max", async function () {
      const Fee = await ethers.getContractFactory("FeeManager");
      await expect(
        Fee.deploy(treasury.address, 2001, 50)
      ).to.be.revertedWithCustomError(Fee, "FeeTooHigh");
    });

    it("Should revert if management fee exceeds max", async function () {
      const Fee = await ethers.getContractFactory("FeeManager");
      await expect(
        Fee.deploy(treasury.address, 1000, 201)
      ).to.be.revertedWithCustomError(Fee, "FeeTooHigh");
    });
  });

  describe("Fee Calculation", function () {
    it("Should calculate performance fee correctly", async function () {
      const profit = ethers.parseEther("1000"); // $1000 profit
      const fee = await feeManager.calculatePerformanceFee(profit);
      // 10% of $1000 = $100
      expect(fee).to.equal(ethers.parseEther("100"));
    });

    it("Should calculate management fee correctly", async function () {
      const aum = ethers.parseEther("100000"); // $100k AUM
      const fee = await feeManager.calculateManagementFee(aum);
      // 0.5% of $100k = $500
      expect(fee).to.equal(ethers.parseEther("500"));
    });
  });

  describe("Fee Recording", function () {
    it("Should record fees and emit event", async function () {
      const token = ethers.ZeroAddress; // placeholder
      const amount = ethers.parseEther("100");
      await expect(feeManager.recordFee(token, user1.address, amount, "performance"))
        .to.emit(feeManager, "FeeCollected")
        .withArgs(token, user1.address, amount, "performance");
    });

    it("Should accumulate collected fees", async function () {
      const token = ethers.ZeroAddress;
      await feeManager.recordFee(token, user1.address, ethers.parseEther("50"), "performance");
      await feeManager.recordFee(token, user1.address, ethers.parseEther("30"), "performance");
      expect(await feeManager.collectedFees(token)).to.equal(ethers.parseEther("80"));
    });
  });

  describe("Admin Functions", function () {
    it("Should allow owner to update performance fee", async function () {
      await feeManager.setPerformanceFee(500);
      expect(await feeManager.performanceFeeBps()).to.equal(500);
    });

    it("Should revert setting fee above max", async function () {
      await expect(
        feeManager.setPerformanceFee(2001)
      ).to.be.revertedWithCustomError(feeManager, "FeeTooHigh");
    });

    it("Should allow owner to update treasury", async function () {
      await feeManager.setTreasury(user1.address);
      expect(await feeManager.treasury()).to.equal(user1.address);
    });

    it("Should revert non-owner admin calls", async function () {
      await expect(
        feeManager.connect(user1).setPerformanceFee(500)
      ).to.be.revertedWithCustomError(feeManager, "OwnableUnauthorizedAccount");
    });
  });
});
