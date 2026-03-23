#!/usr/bin/env python3
"""
Delta-Neutral Vault — Simulation Runner
========================================

Runs all preset scenarios, generates:
  • CSV files → excel/   (for Excel import)
  • PNG charts → plots/  (for report)
  • Summary table printed to console

Usage:
    python run_simulation.py
    python run_simulation.py --output-dir ../excel --plots-dir ../plots
"""

import os
import sys
import argparse
from pathlib import Path

# Add parent to path so we can import simulation package
sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

import pandas as pd
from simulation.engine import (
    DeltaNeutralSimulator,
    StrategyConfig,
    ALL_SCENARIOS,
    compute_summary,
)
from simulation.plots import generate_all_plots


def main():
    parser = argparse.ArgumentParser(description="Run delta-neutral strategy simulation")
    parser.add_argument("--output-dir", default=None, help="CSV output directory")
    parser.add_argument("--plots-dir", default=None, help="PNG output directory")
    args = parser.parse_args()

    # Resolve paths relative to project root
    project_root = Path(__file__).resolve().parent.parent
    csv_dir = Path(args.output_dir) if args.output_dir else project_root / "excel"
    png_dir = Path(args.plots_dir) if args.plots_dir else project_root / "plots"

    os.makedirs(csv_dir, exist_ok=True)
    os.makedirs(png_dir, exist_ok=True)

    print("=" * 65)
    print("  DELTA-NEUTRAL VAULT — QUANTITATIVE SIMULATION ENGINE")
    print("=" * 65)

    # ── Run all scenarios ────────────────────────────────
    scenario_dfs = {}
    summaries = []

    for factory in ALL_SCENARIOS:
        cfg = factory()
        print(f"\n▶ Running: {cfg.name} ...")
        sim = DeltaNeutralSimulator(cfg)
        df = sim.run()
        scenario_dfs[cfg.name] = df
        summaries.append(compute_summary(df, cfg))

        # Save per-scenario CSV
        safe_name = cfg.name.lower().replace(" ", "_")
        df.to_csv(csv_dir / f"positions_{safe_name}.csv", index=False)
        print(f"  ✓ Saved positions_{safe_name}.csv ({len(df)} rows)")

    # ── Summary CSV ──────────────────────────────────────
    summary_df = pd.DataFrame(summaries)
    summary_df.to_csv(csv_dir / "scenario_summary.csv", index=False)
    print(f"\n✓ Saved scenario_summary.csv")

    # ── Assumptions CSV ──────────────────────────────────
    base_cfg = ALL_SCENARIOS[0]()
    assumptions = {
        "parameter": [
            "ETH Entry Price",
            "Collateral (USDC)",
            "Hedge Notional",
            "Leverage",
            "Daily Funding Rate (bps)",
            "Lending APY (%)",
            "Performance Fee (%)",
            "Management Fee (%)",
            "Gas Cost (USD)",
            "Slippage (%)",
            "Maintenance Margin (%)",
            "Initial Margin (%)",
            "Holding Period (days)",
        ],
        "value": [
            base_cfg.eth_entry_price,
            base_cfg.collateral_usd,
            base_cfg.hedge_notional_usd,
            base_cfg.hedge_notional_usd / base_cfg.collateral_usd,
            base_cfg.daily_funding_rate_bps,
            base_cfg.lending_apy * 100,
            base_cfg.performance_fee_pct * 100,
            base_cfg.management_fee_pct * 100,
            base_cfg.gas_cost_usd,
            base_cfg.slippage_pct * 100,
            base_cfg.maintenance_margin_pct * 100,
            base_cfg.initial_margin_pct * 100,
            base_cfg.holding_days,
        ],
    }
    pd.DataFrame(assumptions).to_csv(csv_dir / "assumptions.csv", index=False)
    print("✓ Saved assumptions.csv")

    # ── Trade log CSV ────────────────────────────────────
    trades = []
    for factory in ALL_SCENARIOS:
        cfg = factory()
        trades.append({
            "scenario": cfg.name,
            "trade": "Open Short Hedge",
            "day": 0,
            "price": cfg.eth_entry_price,
            "notional": cfg.hedge_notional_usd,
            "collateral": cfg.collateral_usd,
            "gas_cost": cfg.gas_cost_usd * 0.6,
            "slippage_cost": cfg.hedge_notional_usd * cfg.slippage_pct,
        })
        exit_price = cfg.eth_exit_price if cfg.eth_exit_price else cfg.eth_entry_price
        trades.append({
            "scenario": cfg.name,
            "trade": "Close Short Hedge",
            "day": cfg.holding_days,
            "price": exit_price,
            "notional": cfg.hedge_notional_usd,
            "collateral": cfg.collateral_usd,
            "gas_cost": cfg.gas_cost_usd * 0.4,
            "slippage_cost": cfg.hedge_notional_usd * cfg.slippage_pct,
        })
    pd.DataFrame(trades).to_csv(csv_dir / "trades.csv", index=False)
    print("✓ Saved trades.csv")

    # ── Lending yield CSV (base case daily) ──────────────
    base_df = scenario_dfs["Base Case"]
    lending_df = base_df[["day", "cum_lending"]].copy()
    lending_df["daily_lending"] = lending_df["cum_lending"].diff().fillna(0)
    lending_df.to_csv(csv_dir / "lending_yield.csv", index=False)
    print("✓ Saved lending_yield.csv")

    # ── Perp funding CSV (base case daily) ───────────────
    funding_df = base_df[["day", "daily_funding_rate_bps", "cum_funding"]].copy()
    funding_df["daily_funding_usd"] = funding_df["cum_funding"].diff().fillna(0)
    funding_df.to_csv(csv_dir / "perp_funding.csv", index=False)
    print("✓ Saved perp_funding.csv")

    # ── Margin & collateral CSV ──────────────────────────
    margin_df = base_df[["day", "eth_price", "collateral", "effective_collateral",
                          "margin_ratio_pct", "health_factor", "is_liquidatable"]].copy()
    margin_df.to_csv(csv_dir / "margin_collateral.csv", index=False)
    print("✓ Saved margin_collateral.csv")

    # ── Unrealized P&L decomposition CSV ─────────────────
    pnl_df = base_df[["day", "eth_price", "spot_pnl", "short_pnl", "net_price_pnl",
                       "cum_funding", "cum_lending", "perf_fee", "mgmt_fee",
                       "gas_cost", "slippage_cost", "total_net_pnl"]].copy()
    pnl_df.to_csv(csv_dir / "unrealized_pnl.csv", index=False)
    print("✓ Saved unrealized_pnl.csv")

    # ── Generate charts ──────────────────────────────────
    generate_all_plots(str(png_dir), scenario_dfs)

    # ── Print summary ────────────────────────────────────
    print("\n" + "=" * 65)
    print("  SCENARIO SUMMARY")
    print("=" * 65)
    for s in summaries:
        print(f"\n  📋 {s['scenario']}")
        print(f"     Entry: ${s['entry_price']:,.0f} → Exit: ${s['exit_price']:,.0f}")
        print(f"     Leverage: {s['leverage']}×  |  Holding: {s['holding_days']} days")
        print(f"     Funding income:  ${s['total_funding']:,.2f}")
        print(f"     Lending income:  ${s['total_lending']:,.2f}")
        print(f"     Total fees:      ${s['total_fees']:,.2f}")
        print(f"     ─────────────────────────────")
        print(f"     Net P&L:         ${s['total_net_pnl']:,.2f}")
        print(f"     Annualised:      {s['annualized_return_pct']:.2f}%")
        print(f"     Min margin:      {s['min_margin_ratio_pct']:.2f}%")
        print(f"     Min health:      {s['min_health_factor']:.2f}")
        print(f"     Days liquidatable: {s['days_liquidatable']}")

    print(f"\n✅ All outputs saved:")
    print(f"   CSVs  → {csv_dir}/")
    print(f"   Plots → {png_dir}/")
    print(f"\n{'=' * 65}")


if __name__ == "__main__":
    main()
