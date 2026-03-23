import { expect } from "chai";
import { ethers } from "hardhat";
import { ProjectToken } from "../typechain-types";
import { SignerWithAddress } from "@nomicfoundation/hardhat-ethers/signers";

describe("ProjectToken (DNV)", function () {
  let token: ProjectToken;
  let owner: SignerWithAddress;
  let user1: SignerWithAddress;
  let user2: SignerWithAddress;

  const INITIAL_SUPPLY = ethers.parseEther("1000000"); // 1M tokens

  beforeEach(async function () {
    [owner, user1, user2] = await ethers.getSigners();
    const Token = await ethers.getContractFactory("ProjectToken");
    token = await Token.deploy(INITIAL_SUPPLY);
    await token.waitForDeployment();
  });

  describe("Deployment", function () {
    it("Should set the correct name and symbol", async function () {
      expect(await token.name()).to.equal("DeltaNeutralVault");
      expect(await token.symbol()).to.equal("DNV");
    });

    it("Should mint initial supply to deployer", async function () {
      expect(await token.balanceOf(owner.address)).to.equal(INITIAL_SUPPLY);
    });

    it("Should set correct total supply", async function () {
      expect(await token.totalSupply()).to.equal(INITIAL_SUPPLY);
    });

    it("Should set the deployer as owner", async function () {
      expect(await token.owner()).to.equal(owner.address);
    });

    it("Should revert if initial supply exceeds max", async function () {
      const Token = await ethers.getContractFactory("ProjectToken");
      const overMax = ethers.parseEther("100000001"); // > 100M
      await expect(Token.deploy(overMax)).to.be.revertedWithCustomError(
        Token, "ExceedsMaxSupply"
      );
    });
  });

  describe("Minting", function () {
    it("Should allow owner to mint tokens", async function () {
      const mintAmount = ethers.parseEther("500");
      await token.mint(user1.address, mintAmount);
      expect(await token.balanceOf(user1.address)).to.equal(mintAmount);
    });

    it("Should revert if non-owner tries to mint", async function () {
      const mintAmount = ethers.parseEther("500");
      await expect(
        token.connect(user1).mint(user2.address, mintAmount)
      ).to.be.revertedWithCustomError(token, "OwnableUnauthorizedAccount");
    });

    it("Should revert minting to zero address", async function () {
      await expect(
        token.mint(ethers.ZeroAddress, ethers.parseEther("1"))
      ).to.be.revertedWithCustomError(token, "ZeroAddress");
    });

    it("Should revert minting zero amount", async function () {
      await expect(
        token.mint(user1.address, 0)
      ).to.be.revertedWithCustomError(token, "ZeroAmount");
    });

    it("Should revert if minting exceeds max supply", async function () {
      const remaining = ethers.parseEther("99000000"); // 99M
      await token.mint(user1.address, remaining);
      await expect(
        token.mint(user1.address, ethers.parseEther("1"))
      ).to.be.revertedWithCustomError(token, "ExceedsMaxSupply");
    });

    it("Should emit TokensMinted event", async function () {
      const amount = ethers.parseEther("100");
      await expect(token.mint(user1.address, amount))
        .to.emit(token, "TokensMinted")
        .withArgs(user1.address, amount);
    });
  });

  describe("Burning", function () {
    it("Should allow holder to burn their tokens", async function () {
      const burnAmount = ethers.parseEther("1000");
      await token.burn(burnAmount);
      expect(await token.balanceOf(owner.address)).to.equal(INITIAL_SUPPLY - burnAmount);
    });

    it("Should revert burning more than balance", async function () {
      const excess = INITIAL_SUPPLY + ethers.parseEther("1");
      await expect(token.burn(excess)).to.be.reverted;
    });
  });

  describe("Transfers", function () {
    it("Should transfer tokens between accounts", async function () {
      const amount = ethers.parseEther("100");
      await token.transfer(user1.address, amount);
      expect(await token.balanceOf(user1.address)).to.equal(amount);
    });
  });
});
