import React from "react";
import { shortenAddress } from "../utils/format";

export default function Navbar({ account, onConnect, onDisconnect }) {
  return (
    <nav className="navbar" id="navbar">
      <div className="navbar-brand">
        <div className="navbar-logo">Δ</div>
        <div>
          <div className="navbar-title">Delta-Neutral Vault</div>
          <div className="navbar-subtitle">DeFi Arbitrage & Hedging</div>
        </div>
      </div>

      <div>
        {account ? (
          <button
            className="btn wallet-btn wallet-connected"
            onClick={onDisconnect}
            id="wallet-disconnect-btn"
          >
            <span className="status-dot" style={{ background: "#10b981" }}></span>
            <span className="wallet-address">{shortenAddress(account)}</span>
          </button>
        ) : (
          <button
            className="btn btn-primary wallet-btn"
            onClick={onConnect}
            id="wallet-connect-btn"
          >
            🔗 Connect Wallet
          </button>
        )}
      </div>
    </nav>
  );
}
