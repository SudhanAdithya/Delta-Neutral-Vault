import React, { useState } from "react";
import { ethers } from "ethers";
import { formatTokenAmount } from "../utils/format";

export default function DepositWithdraw({
  contracts,
  account,
  usdcBalance,
  vaultShares,
  onTx,
  onRefresh,
}) {
  const [depositAmount, setDepositAmount] = useState("");
  const [withdrawShares, setWithdrawShares] = useState("");
  const [loading, setLoading] = useState(false);

  const handleDeposit = async () => {
    if (!contracts || !depositAmount) return;
    setLoading(true);
    onTx({ status: "pending", message: "Approving USDC..." });

    try {
      // Amount in 6 decimals (USDC)
      const amount = ethers.parseUnits(depositAmount, 6);

      // Approve vault to spend USDC
      const approveTx = await contracts.usdc.approve(
        await contracts.vault.getAddress(),
        amount
      );
      await approveTx.wait();
      onTx({ status: "pending", message: "Depositing collateral..." });

      // Deposit
      const depositTx = await contracts.vault.deposit(amount);
      await depositTx.wait();

      onTx({ status: "success", message: `Deposited ${depositAmount} USDC` });
      setDepositAmount("");
      onRefresh();
    } catch (err) {
      console.error(err);
      onTx({ status: "error", message: err.reason || err.message || "Deposit failed" });
    } finally {
      setLoading(false);
    }
  };

  const handleWithdraw = async () => {
    if (!contracts || !withdrawShares) return;
    setLoading(true);
    onTx({ status: "pending", message: "Withdrawing collateral..." });

    try {
      // Shares in 18 decimals
      const shares = ethers.parseEther(withdrawShares);
      const tx = await contracts.vault.withdraw(shares);
      await tx.wait();

      onTx({ status: "success", message: `Withdrew ${withdrawShares} shares` });
      setWithdrawShares("");
      onRefresh();
    } catch (err) {
      console.error(err);
      onTx({ status: "error", message: err.reason || err.message || "Withdrawal failed" });
    } finally {
      setLoading(false);
    }
  };

  const handleMintUSDC = async () => {
    if (!contracts) return;
    setLoading(true);
    onTx({ status: "pending", message: "Minting test USDC..." });

    try {
      const amount = ethers.parseUnits("10000", 6); // 10k USDC
      const tx = await contracts.usdc.mint(amount);
      await tx.wait();
      onTx({ status: "success", message: "Minted 10,000 mUSDC" });
      onRefresh();
    } catch (err) {
      console.error(err);
      onTx({ status: "error", message: err.reason || err.message || "Mint failed" });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="card" id="deposit-withdraw-card">
      <div className="card-title">
        <span className="card-title-icon">💰</span>
        Collateral Management
      </div>

      {/* Balances */}
      <div className="stat-grid" style={{ marginBottom: "var(--space-lg)" }}>
        <div className="stat-item">
          <div className="stat-label">USDC Balance</div>
          <div className="stat-value neutral" id="usdc-balance">
            {formatTokenAmount(usdcBalance, 6)} mUSDC
          </div>
        </div>
        <div className="stat-item">
          <div className="stat-label">Vault Shares</div>
          <div className="stat-value neutral" id="vault-shares">
            {formatTokenAmount(vaultShares, 18, 4)} dnvUSDC
          </div>
        </div>
      </div>

      {/* Deposit */}
      <div className="form-group">
        <label className="form-label">Deposit USDC</label>
        <input
          id="deposit-amount-input"
          className="form-input"
          type="number"
          placeholder="Amount in USDC (e.g., 1000)"
          value={depositAmount}
          onChange={(e) => setDepositAmount(e.target.value)}
          disabled={loading}
        />
      </div>
      <button
        id="deposit-btn"
        className="btn btn-success"
        onClick={handleDeposit}
        disabled={loading || !depositAmount}
        style={{ marginBottom: "var(--space-md)" }}
      >
        {loading ? <span className="spinner"></span> : "📥 Deposit Collateral"}
      </button>

      {/* Withdraw */}
      <div className="form-group">
        <label className="form-label">Withdraw (Vault Shares)</label>
        <input
          id="withdraw-amount-input"
          className="form-input"
          type="number"
          placeholder="Shares to burn (18-decimal)"
          value={withdrawShares}
          onChange={(e) => setWithdrawShares(e.target.value)}
          disabled={loading}
        />
      </div>
      <button
        id="withdraw-btn"
        className="btn btn-danger"
        onClick={handleWithdraw}
        disabled={loading || !withdrawShares}
        style={{ marginBottom: "var(--space-md)" }}
      >
        {loading ? <span className="spinner"></span> : "📤 Withdraw Collateral"}
      </button>

      {/* Mint test tokens */}
      <button
        id="mint-usdc-btn"
        className="btn btn-outline btn-sm"
        onClick={handleMintUSDC}
        disabled={loading}
      >
        🪙 Mint 10,000 Test USDC
      </button>
    </div>
  );
}
