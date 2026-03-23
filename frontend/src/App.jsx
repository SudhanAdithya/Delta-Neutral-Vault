import React, { useState, useCallback, useEffect } from "react";
import Navbar from "./components/Navbar";
import OraclePrice from "./components/OraclePrice";
import DepositWithdraw from "./components/DepositWithdraw";
import HedgePanel from "./components/HedgePanel";
import PositionView from "./components/PositionView";
import TransactionStatus from "./components/TransactionStatus";
import { useContracts } from "./hooks/useContract";

/**
 * Delta-Neutral Vault Dashboard
 * 
 * Main application component orchestrating:
 * - Wallet connection via MetaMask
 * - Oracle price display
 * - Collateral deposit/withdraw
 * - Hedge management (open/close short)
 * - Position state view (P&L, margin, funding)
 * - Transaction status notifications
 */
export default function App() {
  // =========================================================================
  // State
  // =========================================================================
  const [account, setAccount] = useState(null);
  const [chainId, setChainId] = useState(null);
  const [notifications, setNotifications] = useState([]);

  // Contract data
  const [oraclePrice, setOraclePrice] = useState(null);
  const [oracleUpdatedAt, setOracleUpdatedAt] = useState(null);
  const [usdcBalance, setUsdcBalance] = useState(null);
  const [vaultShares, setVaultShares] = useState(null);
  const [positionState, setPositionState] = useState(null);
  const [fundingRateBps, setFundingRateBps] = useState(null);
  const [loading, setLoading] = useState(false);

  const { contracts } = useContracts(account);

  // =========================================================================
  // Wallet Connection
  // =========================================================================
  const connectWallet = async () => {
    if (!window.ethereum) {
      addNotification({ status: "error", message: "MetaMask not detected. Please install MetaMask." });
      return;
    }

    try {
      const accounts = await window.ethereum.request({
        method: "eth_requestAccounts",
      });
      setAccount(accounts[0]);

      // Force switch to Sepolia
      const SEPOLIA_CHAIN_ID = "0xaa36a7";
      try {
        await window.ethereum.request({
          method: "wallet_switchEthereumChain",
          params: [{ chainId: SEPOLIA_CHAIN_ID }],
        });
      } catch (switchError) {
        // This error code indicates that the chain has not been added to MetaMask.
        if (switchError.code === 4902) {
          try {
            await window.ethereum.request({
              method: "wallet_addEthereumChain",
              params: [
                {
                  chainId: SEPOLIA_CHAIN_ID,
                  chainName: "Sepolia Testnet",
                  rpcUrls: ["https://rpc.sepolia.org"] /* Public fallback */,
                  nativeCurrency: { name: "Sepolia ETH", symbol: "SEP", decimals: 18 },
                  blockExplorerUrls: ["https://sepolia.etherscan.io"],
                },
              ],
            });
          } catch (addError) {
            console.error("Failed to add Sepolia network");
          }
        }
      }

      const chainId = await window.ethereum.request({ method: "eth_chainId" });
      setChainId(parseInt(chainId, 16));

      addNotification({ status: "success", message: "Wallet connected to Sepolia!" });
    } catch (err) {
      addNotification({ status: "error", message: "Failed to connect wallet." });
    }
  };

  const disconnectWallet = () => {
    setAccount(null);
    setChainId(null);
    setOraclePrice(null);
    setUsdcBalance(null);
    setVaultShares(null);
    setPositionState(null);
    addNotification({ status: "success", message: "Wallet disconnected." });
  };

  // Listen for account/chain changes
  useEffect(() => {
    if (!window.ethereum) return;

    const handleAccountsChanged = (accounts) => {
      if (accounts.length === 0) {
        disconnectWallet();
      } else {
        setAccount(accounts[0]);
      }
    };

    const handleChainChanged = (chainId) => {
      setChainId(parseInt(chainId, 16));
    };

    window.ethereum.on("accountsChanged", handleAccountsChanged);
    window.ethereum.on("chainChanged", handleChainChanged);

    return () => {
      window.ethereum.removeListener("accountsChanged", handleAccountsChanged);
      window.ethereum.removeListener("chainChanged", handleChainChanged);
    };
  }, []);

  // =========================================================================
  // Data Fetching
  // =========================================================================
  const fetchData = useCallback(async () => {
    if (!contracts || !account) return;
    setLoading(true);

    try {
      // Fetch oracle price
      const [price, updatedAt] = await contracts.vault.getOraclePrice();
      setOraclePrice(price);
      setOracleUpdatedAt(updatedAt);

      // Fetch USDC balance
      const balance = await contracts.usdc.balanceOf(account);
      setUsdcBalance(balance);

      // Fetch daily funding rate (Arbitrage Spread)
      const rateBps = await contracts.perpEngine.dailyFundingRateBps();
      setFundingRateBps(rateBps);

      // Fetch vault shares
      const shares = await contracts.vault.balanceOf(account);
      setVaultShares(shares);

      // Fetch position state
      const state = await contracts.vault.getPositionState(account);
      setPositionState({
        collateral: state[0],
        shares: state[1],
        hedgeActive: state[2],
        hedgeNotional: state[3],
        unrealizedPnl: state[4],
        marginRatio: state[5],
        cumulativeFunding: state[6],
      });
    } catch (err) {
      console.error("Error fetching data:", err);
    } finally {
      setLoading(false);
    }
  }, [contracts, account]);

  // Poll data every 15 seconds
  useEffect(() => {
    if (!contracts || !account) return;
    fetchData();
    const interval = setInterval(fetchData, 15000);
    return () => clearInterval(interval);
  }, [contracts, account, fetchData]);

  // =========================================================================
  // Notifications
  // =========================================================================
  const addNotification = (notification) => {
    setNotifications((prev) => [...prev, notification]);
  };

  // =========================================================================
  // Render
  // =========================================================================
  return (
    <div className="app">
      <Navbar
        account={account}
        onConnect={connectWallet}
        onDisconnect={disconnectWallet}
      />

      <main className="main-content">
        {!account ? (
          <div className="connect-prompt card card-full">
            <h2>Welcome to the Delta-Neutral Vault</h2>
            <p>
              Deposit collateral, open a perpetual short hedge, and earn yield
              from the funding rate spread — all while maintaining delta-neutral
              exposure. Connect your wallet to get started.
            </p>
            <button
              className="btn btn-primary"
              onClick={connectWallet}
              style={{ maxWidth: "300px", margin: "0 auto" }}
              id="hero-connect-btn"
            >
              🔗 Connect Wallet
            </button>
          </div>
        ) : (
          <>
            {/* Oracle Price */}
            <OraclePrice
              price={oraclePrice}
              updatedAt={oracleUpdatedAt}
              loading={loading && !oraclePrice}
            />

            {/* Position Overview */}
            <PositionView
              positionState={positionState}
              fundingRateBps={fundingRateBps}
              loading={loading && !positionState}
            />

            {/* Action Panels */}
            <div className="dashboard-grid">
              <DepositWithdraw
                contracts={contracts}
                account={account}
                usdcBalance={usdcBalance}
                vaultShares={vaultShares}
                onTx={addNotification}
                onRefresh={fetchData}
              />

              <HedgePanel
                contracts={contracts}
                account={account}
                hedgeActive={positionState?.hedgeActive}
                onTx={addNotification}
                onRefresh={fetchData}
              />
            </div>
          </>
        )}
      </main>

      <TransactionStatus notifications={notifications} />
    </div>
  );
}
