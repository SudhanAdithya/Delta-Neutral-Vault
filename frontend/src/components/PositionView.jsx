import React from "react";
import { formatTokenAmount, formatUSD, formatPnl, formatBps } from "../utils/format";
import { ethers } from "ethers";

export default function PositionView({ positionState, fundingRateBps, loading }) {
  if (loading) {
    return (
      <div className="card card-full" id="position-view-card">
        <div className="card-title">
          <span className="card-title-icon">📊</span>
          Position Overview
        </div>
        <div style={{ textAlign: "center", padding: "2rem", color: "var(--text-muted)" }}>
          <span className="spinner"></span>
          <span style={{ marginLeft: "0.5rem" }}>Loading position data...</span>
        </div>
      </div>
    );
  }

  if (!positionState) {
    return (
      <div className="card card-full" id="position-view-card">
        <div className="card-title">
          <span className="card-title-icon">📊</span>
          Position Overview
        </div>
        <div style={{ textAlign: "center", padding: "2rem", color: "var(--text-muted)" }}>
          Deposit collateral to see your position details.
        </div>
      </div>
    );
  }

  const {
    collateral,
    shares,
    hedgeActive,
    hedgeNotional,
    unrealizedPnl,
    marginRatio,
    cumulativeFunding,
  } = positionState;

  const pnl = formatPnl(unrealizedPnl);
  const marginPct = marginRatio && marginRatio < ethers.MaxUint256
    ? formatBps(marginRatio)
    : "N/A";

  const fundingDisplay = formatPnl(cumulativeFunding);
  
  // Calculate specific APY
  const dailyBps = fundingRateBps ? Number(fundingRateBps) / 100 : 0;
  const apy = dailyBps * 365; // Simple annualized APY

  return (
    <div className="card card-full" id="position-view-card">
      <div className="card-title" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div>
          <span className="card-title-icon">📊</span>
          Position Overview
        </div>
        <div style={{ display: 'flex', gap: '1rem', alignItems: 'center' }}>
          {fundingRateBps && (
            <span className="status-badge" style={{ background: 'var(--success-alpha)', color: 'var(--success)' }}>
              Arbitrage Spread: <strong style={{color: 'white' }}>{apy.toFixed(2)}% APY</strong>
            </span>
          )}
          {hedgeActive && (
            <span className="status-badge active">
              <span className="status-dot"></span>
              Delta-Neutral
            </span>
          )}
        </div>
      </div>

      <div className="stat-grid">
        <div className="stat-item">
          <div className="stat-label">Collateral</div>
          <div className="stat-value neutral" id="position-collateral">
            {formatTokenAmount(collateral, 6)} USDC
          </div>
        </div>

        <div className="stat-item">
          <div className="stat-label">Vault Shares</div>
          <div className="stat-value neutral" id="position-shares">
            {formatTokenAmount(shares, 18, 4)}
          </div>
        </div>

        <div className="stat-item">
          <div className="stat-label">Hedge Notional</div>
          <div className="stat-value neutral" id="position-notional">
            {hedgeActive ? formatUSD(hedgeNotional) : "—"}
          </div>
        </div>

        <div className="stat-item">
          <div className="stat-label">Unrealized P&L</div>
          <div className={`stat-value ${pnl.className}`} id="position-pnl">
            {hedgeActive ? pnl.text : "—"}
          </div>
        </div>

        <div className="stat-item">
          <div className="stat-label">Margin Ratio</div>
          <div className="stat-value neutral" id="position-margin">
            {hedgeActive ? marginPct : "—"}
          </div>
        </div>

        <div className="stat-item">
          <div className="stat-label">Funding Accrued</div>
          <div className={`stat-value ${fundingDisplay.className}`} id="position-funding">
            {hedgeActive ? fundingDisplay.text : "—"}
          </div>
        </div>
      </div>
    </div>
  );
}
