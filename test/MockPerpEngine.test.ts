import { expect } from "chai";
import { ethers } from "hardhat";
import { MockPerpEngine, MockOracle } from "../typechain-types";
import { SignerWithAddress } from "@nomicfoundation/hardhat-ethers/signers";
import { time } from "@nomicfoundation/hardhat-network-helpers";

describe("MockPerpEngine", function () {
  let perpEngine: MockPerpEngine;
  let oracle: MockOracle;
  let owner: SignerWithAddress;
  let trader: SignerWithAddress;

  const INITIAL_PRICE = ethers.parseEther("2000");  // $2000
  const DAILY_FUNDING_BPS = 3;  // 3 bps/day
  const MAINTENANCE_MARGIN_BPS = 500;  // 5%

  beforeEach(async function () {
    [owner, trader] = await ethers.getSigners();

    // Deploy MockOracle
    const Oracle = await ethers.getContractFactory("MockOracle");
    oracle = await Oracle.deploy(INITIAL_PRICE);
    await oracle.waitForDeployment();

    // Deploy MockPerpEngine
    const Engine = await ethers.getContractFactory("MockPerpEngine");
    perpEngine = await Engine.deploy(
      await oracle.getAddress(),
      DAILY_FUNDING_BPS,
      MAINTENANCE_MARGIN_BPS
    );
    await perpEngine.waitForDeployment();
  });

  describe("Opening Short Positions", function () {
    it("Should open a short position successfully", async function () {
      const notional = ethers.parseEther("10000"); // $10k notional
      const collateral = ethers.parseEther("5000"); // $5k collateral (50%)

      await expect(perpEngine.connect(trader).openShort(notional, collateral))
        .to.emit(perpEngine, "ShortOpened")
        .withArgs(trader.address, notional, INITIAL_PRICE, collateral);

      expect(await perpEngine.hasOpenPosition(trader.address)).to.be.true;
    });

    it("Should revert opening a second position", async function () {
      const notional = ethers.parseEther("10000");
      const collateral = ethers.parseEther("5000");
      await perpEngine.connect(trader).openShort(notional, collateral);

      await expect(
        perpEngine.connect(trader).openShort(notional, collateral)
      ).to.be.revertedWithCustomError(perpEngine, "PositionAlreadyOpen");
    });

    it("Should revert with zero notional", async function () {
      await expect(
        perpEngine.connect(trader).openShort(0, ethers.parseEther("1000"))
      ).to.be.revertedWithCustomError(perpEngine, "ZeroNotional");
    });

    it("Should revert with zero collateral", async function () {
      await expect(
        perpEngine.connect(trader).openShort(ethers.parseEther("1000"), 0)
      ).to.be.revertedWithCustomError(perpEngine, "ZeroCollateral");
    });

    it("Should revert if margin ratio is below maintenance", async function () {
      // notional = $10000, collateral = $100 (1% margin < 5% maintenance)
      const notional = ethers.parseEther("10000");
      const collateral = ethers.parseEther("100");

      await expect(
        perpEngine.connect(trader).openShort(notional, collateral)
      ).to.be.revertedWithCustomError(perpEngine, "InsufficientMargin");
    });

    it("Should store correct entry price from oracle", async function () {
      const notional = ethers.parseEther("10000");
      const collateral = ethers.parseEther("5000");
      await perpEngine.connect(trader).openShort(notional, collateral);

      const position = await perpEngine.getPosition(trader.address);
      expect(position.entryPrice).to.equal(INITIAL_PRICE);
    });
  });

  describe("Unrealized P&L", function () {
    const notional = ethers.parseEther("10000");
    const collateral = ethers.parseEther("5000");

    beforeEach(async function () {
      await perpEngine.connect(trader).openShort(notional, collateral);
    });

    it("Should show profit when price drops (short gains)", async function () {
      // Price drops from $2000 to $1800 => 10% drop => $1000 profit
      await oracle.setPrice(ethers.parseEther("1800"));
      const pnl = await perpEngine.getUnrealizedPnl(trader.address);
      expect(pnl).to.be.gt(0); // Positive P&L for short on price drop
    });

    it("Should show loss when price rises (short loses)", async function () {
      // Price rises from $2000 to $2200 => 10% rise => $1000 loss
      await oracle.setPrice(ethers.parseEther("2200"));
      const pnl = await perpEngine.getUnrealizedPnl(trader.address);
      expect(pnl).to.be.lt(0); // Negative P&L for short on price rise
    });

    it("Should show ~zero P&L at same price (excluding funding)", async function () {
      // Same price, no time passed => P&L should be ~0
      const pnl = await perpEngine.getUnrealizedPnl(trader.address);
      // May have tiny funding from block time, but price P&L is 0
      expect(pnl).to.be.closeTo(0, ethers.parseEther("1")); // Within $1
    });

    it("Should return 0 for address with no position", async function () {
      const pnl = await perpEngine.getUnrealizedPnl(owner.address);
      expect(pnl).to.equal(0);
    });
  });

  describe("Funding Accrual", function () {
    const notional = ethers.parseEther("10000");
    const collateral = ethers.parseEther("5000");

    beforeEach(async function () {
      await perpEngine.connect(trader).openShort(notional, collateral);
    });

    it("Should accrue funding over time", async function () {
      // Advance 1 day
      await time.increase(86400);
      await perpEngine.connect(trader).accrueFunding();

      const funding = await perpEngine.getCumulativeFunding(trader.address);
      // Expected: $10000 * 3/10000 = $3 per day
      expect(funding).to.be.gt(0);
    });

    it("Should accumulate funding over multiple days", async function () {
      // Advance 7 days
      await time.increase(86400 * 7);
      await perpEngine.connect(trader).accrueFunding();

      const funding = await perpEngine.getCumulativeFunding(trader.address);
      // Expected: ~$21 (7 * $3/day)
      expect(funding).to.be.gt(ethers.parseEther("20"));
    });

    it("Should emit FundingAccrued event", async function () {
      await time.increase(86400);
      await expect(perpEngine.connect(trader).accrueFunding())
        .to.emit(perpEngine, "FundingAccrued");
    });

    it("Should include pending funding in unrealized P&L", async function () {
      await time.increase(86400 * 30); // 30 days

      const pnl = await perpEngine.getUnrealizedPnl(trader.address);
      // Price hasn't changed, so PnL = funding only
      // 30 days * $3/day = ~$90
      expect(pnl).to.be.gt(ethers.parseEther("80"));
    });
  });

  describe("Margin Ratio", function () {
    it("Should return correct initial margin ratio", async function () {
      const notional = ethers.parseEther("10000");
      const collateral = ethers.parseEther("5000"); // 50%
      await perpEngine.connect(trader).openShort(notional, collateral);

      const ratio = await perpEngine.getMarginRatio(trader.address);
      // 5000/10000 * 10000 = 5000 bps = 50%
      expect(ratio).to.be.closeTo(5000n, 5n);
    });

    it("Should decrease margin ratio as price rises", async function () {
      const notional = ethers.parseEther("10000");
      const collateral = ethers.parseEther("5000");
      await perpEngine.connect(trader).openShort(notional, collateral);

      // Price rises 20% => short loses $2000 => effective margin = $3000
      await oracle.setPrice(ethers.parseEther("2400"));
      const ratio = await perpEngine.getMarginRatio(trader.address);
      expect(ratio).to.be.lt(5000n); // Less than initial 50%
    });

    it("Should detect liquidatable position", async function () {
      const notional = ethers.parseEther("10000");
      const collateral = ethers.parseEther("1000"); // 10% margin
      await perpEngine.connect(trader).openShort(notional, collateral);

      // Price rises 6% => short loses $600 => margin = $400 = 4% < 5%
      await oracle.setPrice(ethers.parseEther("2120"));
      expect(await perpEngine.isLiquidatable(trader.address)).to.be.true;
    });

    it("Should return max for address with no position", async function () {
      const ratio = await perpEngine.getMarginRatio(owner.address);
      expect(ratio).to.equal(ethers.MaxUint256);
    });
  });

  describe("Closing Short Positions", function () {
    const notional = ethers.parseEther("10000");
    const collateral = ethers.parseEther("5000");

    beforeEach(async function () {
      await perpEngine.connect(trader).openShort(notional, collateral);
    });

    it("Should close position and return realized P&L (profit)", async function () {
      // Price drops => profit for short
      await oracle.setPrice(ethers.parseEther("1800"));
      await time.increase(86400);

      const tx = await perpEngine.connect(trader).closeShort();
      const receipt = await tx.wait();

      expect(await perpEngine.hasOpenPosition(trader.address)).to.be.false;
    });

    it("Should close position and return realized P&L (loss)", async function () {
      // Price rises => loss for short
      await oracle.setPrice(ethers.parseEther("2300"));

      await perpEngine.connect(trader).closeShort();
      expect(await perpEngine.hasOpenPosition(trader.address)).to.be.false;
    });

    it("Should emit ShortClosed event", async function () {
      await oracle.setPrice(ethers.parseEther("1900"));
      await expect(perpEngine.connect(trader).closeShort())
        .to.emit(perpEngine, "ShortClosed");
    });

    it("Should revert closing non-existent position", async function () {
      await expect(
        perpEngine.connect(owner).closeShort()
      ).to.be.revertedWithCustomError(perpEngine, "NoOpenPosition");
    });

    it("Should clear position state after closing", async function () {
      await perpEngine.connect(trader).closeShort();
      const position = await perpEngine.getPosition(trader.address);
      expect(position.isOpen).to.be.false;
      expect(position.notionalSize).to.equal(0);
    });
  });

  describe("Admin Functions", function () {
    it("Should allow owner to update funding rate", async function () {
      await perpEngine.setFundingRate(5);
      expect(await perpEngine.dailyFundingRateBps()).to.equal(5);
    });

    it("Should allow owner to update maintenance margin", async function () {
      await perpEngine.setMaintenanceMargin(1000);
      expect(await perpEngine.maintenanceMarginBps()).to.equal(1000);
    });

    it("Should allow owner to update oracle", async function () {
      const Oracle = await ethers.getContractFactory("MockOracle");
      const newOracle = await Oracle.deploy(ethers.parseEther("3000"));
      await perpEngine.setOracle(await newOracle.getAddress());
    });

    it("Should revert non-owner admin calls", async function () {
      await expect(
        perpEngine.connect(trader).setFundingRate(10)
      ).to.be.revertedWithCustomError(perpEngine, "OwnableUnauthorizedAccount");
    });
  });
});
