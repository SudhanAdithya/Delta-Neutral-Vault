"""
Delta-Neutral Vault — Quantitative Simulation Engine
=====================================================

Models a delta-neutral basis-trade strategy:
  • Hold/lend 1 ETH of spot exposure (earns lending APY)
  • Short 1 ETH perpetual futures (earns/pays funding rate)
  • Net delta ≈ 0  →  profit comes from the funding-lending spread

Outputs per-day position snapshots with full P&L decomposition,
margin tracking, and liquidation detection.

Author:  Delta-Neutral Vault Project
License: MIT
"""

from dataclasses import dataclass, field
from typing import List, Dict, Optional
import numpy as np
import pandas as pd


# ─────────────────────────────────────────────────────────
# Configuration
# ─────────────────────────────────────────────────────────

@dataclass
class StrategyConfig:
    """All assumptions for one simulation scenario."""

    name: str = "Base Case"

    # ── Spot / Price ──
    eth_entry_price: float = 2_000.0       # USD
    eth_volatility: float = 0.60           # Annualised vol (σ)
    price_drift: float = 0.0              # Annualised μ  (0 = no trend)
    use_random_walk: bool = False          # True → GBM path; False → linear scenario

    # If use_random_walk is False, the exit price is linearly interpolated:
    eth_exit_price: Optional[float] = None  # defaults to entry if None

    # ── Position sizing ──
    collateral_usd: float = 10_000.0       # USDC deposited
    hedge_notional_usd: float = 10_000.0   # 1× leverage
    spot_eth_exposure: float = 5.0         # ETH held/lent (collateral / entry)

    # ── Lending ──
    lending_apy: float = 0.05              # 5 % annual

    # ── Perpetual Futures Funding ──
    daily_funding_rate_bps: float = 3.0    # bps/day  (positive → shorts receive)
    funding_rate_volatility: float = 0.0   # If > 0, adds noise to daily rate

    # ── Fees ──
    performance_fee_pct: float = 0.10      # 10 % of profit
    management_fee_pct: float = 0.005      # 0.5 % annual on AUM
    gas_cost_usd: float = 15.0             # total gas for entry+exit txns
    slippage_pct: float = 0.001            # 0.1 %

    # ── Margin / Liquidation ──
    maintenance_margin_pct: float = 0.05   # 5 %
    initial_margin_pct: float = 0.10       # 10 %

    # ── Horizon ──
    holding_days: int = 180                # simulation length
    random_seed: int = 42

    def __post_init__(self):
        if self.eth_exit_price is None:
            self.eth_exit_price = self.eth_entry_price
        # Derive spot exposure from collateral if not custom
        if self.spot_eth_exposure == 5.0:
            self.spot_eth_exposure = self.collateral_usd / self.eth_entry_price


# ─────────────────────────────────────────────────────────
# Simulation Engine
# ─────────────────────────────────────────────────────────

class DeltaNeutralSimulator:
    """Runs a day-by-day simulation of the delta-neutral strategy."""

    def __init__(self, config: StrategyConfig):
        self.cfg = config
        self.rng = np.random.default_rng(config.random_seed)

    # ── Price Path ───────────────────────────────────────

    def _generate_price_path(self) -> np.ndarray:
        """Generate daily ETH prices for the holding period."""
        n = self.cfg.holding_days + 1  # include day-0

        if self.cfg.use_random_walk:
            # Geometric Brownian Motion
            dt = 1 / 365
            drift = (self.cfg.price_drift - 0.5 * self.cfg.eth_volatility ** 2) * dt
            diffusion = self.cfg.eth_volatility * np.sqrt(dt)
            log_returns = drift + diffusion * self.rng.standard_normal(n - 1)
            log_prices = np.concatenate([[0], np.cumsum(log_returns)])
            prices = self.cfg.eth_entry_price * np.exp(log_prices)
        else:
            # Linear interpolation from entry to exit
            prices = np.linspace(
                self.cfg.eth_entry_price,
                self.cfg.eth_exit_price,
                n,
            )

        return prices

    # ── Funding Rate Path ────────────────────────────────

    def _generate_funding_path(self) -> np.ndarray:
        """Daily funding rate in decimal (positive = shorts receive)."""
        n = self.cfg.holding_days
        base = self.cfg.daily_funding_rate_bps / 10_000  # bps → decimal

        if self.cfg.funding_rate_volatility > 0:
            noise = self.rng.normal(0, self.cfg.funding_rate_volatility / 10_000, n)
            return base + noise
        return np.full(n, base)

    # ── Core Simulation ──────────────────────────────────

    def run(self) -> pd.DataFrame:
        """Execute the simulation and return a DataFrame of daily snapshots."""
        prices = self._generate_price_path()
        funding_rates = self._generate_funding_path()
        cfg = self.cfg

        records: List[Dict] = []

        # ── Day-0 state ──
        cum_funding = 0.0
        cum_lending = 0.0
        cum_mgmt_fee = 0.0
        entry_price = prices[0]
        slippage_cost = cfg.hedge_notional_usd * cfg.slippage_pct

        for day in range(cfg.holding_days + 1):
            price = prices[day]

            # ── Spot P&L (long ETH) ──
            spot_pnl = cfg.spot_eth_exposure * (price - entry_price)

            # ── Short P&L (perp short) ──
            short_pnl = cfg.hedge_notional_usd * (entry_price - price) / entry_price

            # ── Net price P&L (should be ≈ 0 for delta-neutral) ──
            net_price_pnl = spot_pnl + short_pnl

            # ── Funding accrual ──
            if day > 0:
                daily_funding = cfg.hedge_notional_usd * funding_rates[day - 1]
                cum_funding += daily_funding

            # ── Lending income ──
            if day > 0:
                daily_lending = (cfg.collateral_usd * cfg.lending_apy) / 365
                cum_lending += daily_lending

            # ── Management fee ──
            if day > 0:
                daily_mgmt = (cfg.collateral_usd * cfg.management_fee_pct) / 365
                cum_mgmt_fee += daily_mgmt

            # ── Gross profit ──
            gross_profit = cum_funding + cum_lending

            # ── Performance fee ──
            perf_fee = max(0, gross_profit * cfg.performance_fee_pct)

            # ── Total net P&L ──
            total_net_pnl = (
                net_price_pnl
                + cum_funding
                + cum_lending
                - perf_fee
                - cum_mgmt_fee
                - cfg.gas_cost_usd
                - slippage_cost
            )

            # ── Margin ratio ──
            effective_collateral = cfg.collateral_usd + short_pnl + cum_funding
            margin_ratio = (
                effective_collateral / cfg.hedge_notional_usd
                if cfg.hedge_notional_usd > 0
                else float("inf")
            )
            is_liquidatable = margin_ratio < cfg.maintenance_margin_pct

            # ── Collateral health factor ──
            health_factor = margin_ratio / cfg.maintenance_margin_pct if cfg.maintenance_margin_pct > 0 else float("inf")

            records.append({
                "day": day,
                "eth_price": round(price, 2),
                "spot_pnl": round(spot_pnl, 2),
                "short_pnl": round(short_pnl, 2),
                "net_price_pnl": round(net_price_pnl, 2),
                "daily_funding_rate_bps": round(funding_rates[day - 1] * 10_000, 4) if day > 0 else 0.0,
                "cum_funding": round(cum_funding, 2),
                "cum_lending": round(cum_lending, 2),
                "gross_profit": round(gross_profit, 2),
                "perf_fee": round(perf_fee, 2),
                "mgmt_fee": round(cum_mgmt_fee, 2),
                "gas_cost": round(cfg.gas_cost_usd, 2),
                "slippage_cost": round(slippage_cost, 2),
                "total_net_pnl": round(total_net_pnl, 2),
                "collateral": round(cfg.collateral_usd, 2),
                "effective_collateral": round(effective_collateral, 2),
                "margin_ratio_pct": round(margin_ratio * 100, 4),
                "health_factor": round(health_factor, 2),
                "is_liquidatable": is_liquidatable,
            })

        return pd.DataFrame(records)


# ─────────────────────────────────────────────────────────
# Scenario Presets
# ─────────────────────────────────────────────────────────

def base_case() -> StrategyConfig:
    """Base Case: flat ETH, 3 bps/day funding, 5% lending."""
    return StrategyConfig(
        name="Base Case",
        eth_entry_price=2_000.0,
        eth_exit_price=2_000.0,
        collateral_usd=10_000.0,
        hedge_notional_usd=10_000.0,
        daily_funding_rate_bps=3.0,
        lending_apy=0.05,
        holding_days=180,
    )


def optimistic_case() -> StrategyConfig:
    """Optimistic: ETH rises 30 %, higher funding (5 bps), 6% lending."""
    return StrategyConfig(
        name="Optimistic Case",
        eth_entry_price=2_000.0,
        eth_exit_price=2_600.0,
        collateral_usd=10_000.0,
        hedge_notional_usd=10_000.0,
        daily_funding_rate_bps=5.0,
        lending_apy=0.06,
        holding_days=180,
    )


def stress_case() -> StrategyConfig:
    """Stress: ETH drops 40%, negative funding (-2 bps), 3% lending."""
    return StrategyConfig(
        name="Stress Case",
        eth_entry_price=2_000.0,
        eth_exit_price=1_200.0,
        collateral_usd=10_000.0,
        hedge_notional_usd=10_000.0,
        daily_funding_rate_bps=-2.0,
        lending_apy=0.03,
        holding_days=180,
    )


def gbm_case() -> StrategyConfig:
    """Stochastic: GBM random walk with noisy funding."""
    return StrategyConfig(
        name="GBM Random Walk",
        eth_entry_price=2_000.0,
        collateral_usd=10_000.0,
        hedge_notional_usd=10_000.0,
        daily_funding_rate_bps=3.0,
        funding_rate_volatility=2.0,
        lending_apy=0.05,
        holding_days=180,
        use_random_walk=True,
        eth_volatility=0.60,
        price_drift=0.0,
        random_seed=42,
    )


ALL_SCENARIOS = [base_case, optimistic_case, stress_case, gbm_case]


# ─────────────────────────────────────────────────────────
# Summary Metrics
# ─────────────────────────────────────────────────────────

def compute_summary(df: pd.DataFrame, cfg: StrategyConfig) -> Dict:
    """Compute summary metrics from a simulation DataFrame."""
    final = df.iloc[-1]
    return {
        "scenario": cfg.name,
        "holding_days": cfg.holding_days,
        "entry_price": cfg.eth_entry_price,
        "exit_price": final["eth_price"],
        "collateral_usd": cfg.collateral_usd,
        "hedge_notional_usd": cfg.hedge_notional_usd,
        "leverage": round(cfg.hedge_notional_usd / cfg.collateral_usd, 2),
        "total_funding": final["cum_funding"],
        "total_lending": final["cum_lending"],
        "gross_profit": final["gross_profit"],
        "total_fees": round(final["perf_fee"] + final["mgmt_fee"] + final["gas_cost"] + final["slippage_cost"], 2),
        "total_net_pnl": final["total_net_pnl"],
        "annualized_return_pct": round(
            (final["total_net_pnl"] / cfg.collateral_usd) * (365 / cfg.holding_days) * 100, 2
        ),
        "max_margin_ratio_pct": round(df["margin_ratio_pct"].max(), 2),
        "min_margin_ratio_pct": round(df["margin_ratio_pct"].min(), 2),
        "days_liquidatable": int(df["is_liquidatable"].sum()),
        "min_health_factor": round(df["health_factor"].min(), 2),
        "daily_funding_rate_bps": cfg.daily_funding_rate_bps,
        "lending_apy_pct": cfg.lending_apy * 100,
    }


if __name__ == "__main__":
    # Quick test
    cfg = base_case()
    sim = DeltaNeutralSimulator(cfg)
    df = sim.run()
    print(df.tail(5).to_string(index=False))
    print("\n", compute_summary(df, cfg))
