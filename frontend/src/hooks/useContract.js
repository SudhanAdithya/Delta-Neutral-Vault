import { useState, useEffect, useCallback } from "react";
import { ethers } from "ethers";
import {
  ADDRESSES,
  MockUSDC_ABI,
  StrategyVault_ABI,
  PriceOracle_ABI,
  MockPerpEngine_ABI,
  ProjectToken_ABI,
} from "../utils/contracts";

/**
 * Hook to initialize ethers provider, signer, and all contract instances.
 * @param {string|null} account - The connected wallet address.
 * @returns {object} Contract instances and provider.
 */
export function useContracts(account) {
  const [contracts, setContracts] = useState(null);
  const [provider, setProvider] = useState(null);
  const [signer, setSigner] = useState(null);

  useEffect(() => {
    if (!account || !window.ethereum) return;

    const init = async () => {
      try {
        const prov = new ethers.BrowserProvider(window.ethereum);
        const sign = await prov.getSigner();
        setProvider(prov);
        setSigner(sign);

        setContracts({
          usdc: new ethers.Contract(ADDRESSES.MockUSDC, MockUSDC_ABI, sign),
          vault: new ethers.Contract(ADDRESSES.StrategyVault, StrategyVault_ABI, sign),
          oracle: new ethers.Contract(ADDRESSES.PriceOracle, PriceOracle_ABI, sign),
          perpEngine: new ethers.Contract(ADDRESSES.MockPerpEngine, MockPerpEngine_ABI, prov),
          projectToken: new ethers.Contract(ADDRESSES.ProjectToken, ProjectToken_ABI, prov),
        });
      } catch (err) {
        console.error("Failed to initialize contracts:", err);
      }
    };

    init();
  }, [account]);

  return { contracts, provider, signer };
}

/**
 * Hook to poll data at an interval.
 * @param {Function} fetchFn - Async function to call.
 * @param {number} interval - Polling interval in ms.
 * @param {Array} deps - Dependencies.
 */
export function usePolling(fetchFn, interval = 10000, deps = []) {
  useEffect(() => {
    fetchFn();
    const id = setInterval(fetchFn, interval);
    return () => clearInterval(id);
  }, deps);
}
