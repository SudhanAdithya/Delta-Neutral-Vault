import React, { useState } from "react";
import { ethers } from "ethers";

export default function HedgePanel({ contracts, account, hedgeActive, onTx, onRefresh }) {
  const [hedgeNotional, setHedgeNotional] = useState("");
  const [loading, setLoading] = useState(false);

  const handleOpenHedge = async () => {
    if (!contracts || !hedgeNotional) return;
    setLoading(true);
    onTx({ status: "pending", message: "Opening delta-neutral hedge..." });

    try {
      const notional = ethers.parseEther(hedgeNotional);
      const tx = await contracts.vault.openHedge(notional);
      await tx.wait();

      onTx({ status: "success", message: `Opened ${hedgeNotional} USD short hedge` });
      setHedgeNotional("");
      onRefresh();
    } catch (err) {
      console.error(err);
      onTx({ status: "error", message: err.reason || err.message || "Failed to open hedge" });
    } finally {
      setLoading(false);
    }
  };

  const handleCloseHedge = async () => {
    if (!contracts) return;
    setLoading(true);
    onTx({ status: "pending", message: "Closing hedge position..." });

    try {
      const tx = await contracts.vault.closeHedge();
      await tx.wait();

      onTx({ status: "success", message: "Hedge closed — P&L realized" });
      onRefresh();
    } catch (err) {
      console.error(err);
      onTx({ status: "error", message: err.reason || err.message || "Failed to close hedge" });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="card" id="hedge-panel-card">
      <div className="card-title">
        <span className="card-title-icon">🛡️</span>
        Hedge Management
      </div>

      <div style={{ marginBottom: "var(--space-md)" }}>
        <span className={`status-badge ${hedgeActive ? "active" : "inactive"}`}>
          <span className="status-dot"></span>
          {hedgeActive ? "Hedge Active" : "No Active Hedge"}
        </span>
      </div>

      {!hedgeActive ? (
        <>
          <div className="form-group">
            <label className="form-label">
              Short Notional Size (USD)
            </label>
            <input
              id="hedge-notional-input"
              className="form-input"
              type="number"
              placeholder="e.g., 5000 (for $5000 short)"
              value={hedgeNotional}
              onChange={(e) => setHedgeNotional(e.target.value)}
              disabled={loading}
            />
          </div>
          <p style={{ fontSize: "0.75rem", color: "var(--text-muted)", marginBottom: "var(--space-md)" }}>
            Opens a simulated perpetual short position to hedge your spot exposure.
            The short earns funding rate spread in contango conditions.
          </p>
          <button
            id="open-hedge-btn"
            className="btn btn-primary"
            onClick={handleOpenHedge}
            disabled={loading || !hedgeNotional}
          >
            {loading ? <span className="spinner"></span> : "🔒 Open Short Hedge"}
          </button>
        </>
      ) : (
        <>
          <p style={{ fontSize: "0.85rem", color: "var(--text-secondary)", marginBottom: "var(--space-md)" }}>
            Your delta-neutral hedge is active. Funding is accruing automatically.
            Close the hedge to realize P&L and enable withdrawals.
          </p>
          <button
            id="close-hedge-btn"
            className="btn btn-danger"
            onClick={handleCloseHedge}
            disabled={loading}
          >
            {loading ? <span className="spinner"></span> : "🔓 Close Hedge & Realize P&L"}
          </button>
        </>
      )}
    </div>
  );
}
