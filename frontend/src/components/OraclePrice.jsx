import React from "react";
import { formatUSD, formatTimestamp } from "../utils/format";

export default function OraclePrice({ price, updatedAt, loading }) {
  return (
    <div className="card card-full" id="oracle-price-card">
      <div className="card-title">
        <span className="card-title-icon">📡</span>
        Oracle Price Feed (ETH/USD)
      </div>
      <div className="oracle-price-container">
        <div>
          <div className="oracle-price-value" id="oracle-price-display">
            {loading ? (
              <span className="spinner"></span>
            ) : (
              formatUSD(price)
            )}
          </div>
          <div className="oracle-price-label">
            Powered by Chainlink / Mock Oracle
          </div>
        </div>
        <div className="oracle-update" id="oracle-update-time">
          Last updated: {formatTimestamp(updatedAt)}
        </div>
      </div>
    </div>
  );
}
