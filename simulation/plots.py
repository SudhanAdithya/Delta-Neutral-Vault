"""
Delta-Neutral Vault — Publication-Quality Chart Generator
==========================================================

Generates 6 charts for the final report:
  1. P&L vs Underlying Price  (proves delta-neutrality)
  2. Cumulative Funding Over Time  (multi-rate comparison)
  3. Margin Ratio Under Stress  (liquidation threshold)
  4. Strategy Payoff Diagram  (30/90/180 day holds)
  5. Sensitivity Heatmap  (funding rate × holding period)
  6. Cumulative P&L Time Series  (all scenarios overlaid)

All charts are saved as high-res PNGs to the `plots/` directory.
"""

import os
import numpy as np
import pandas as pd
import matplotlib
matplotlib.use("Agg")  # non-interactive backend
import matplotlib.pyplot as plt
import matplotlib.ticker as mticker

# ── Style ────────────────────────────────────────────────

COLORS = {
    "spot":   "#6366f1",   # indigo
    "short":  "#ef4444",   # red
    "net":    "#10b981",   # green
    "fund1":  "#06b6d4",   # cyan
    "fund2":  "#a855f7",   # purple
    "fund3":  "#f59e0b",   # amber
    "fund4":  "#ec4899",   # pink
    "base":   "#6366f1",
    "opt":    "#10b981",
    "stress": "#ef4444",
    "gbm":    "#f59e0b",
    "margin": "#818cf8",
    "thresh": "#ef4444",
}

def _setup_style():
    plt.rcParams.update({
        "figure.facecolor":  "#0f172a",
        "axes.facecolor":    "#1e293b",
        "axes.edgecolor":    "#334155",
        "axes.labelcolor":   "#e2e8f0",
        "axes.titleweight":  "bold",
        "axes.grid":         True,
        "grid.color":        "#334155",
        "grid.alpha":        0.5,
        "text.color":        "#e2e8f0",
        "xtick.color":       "#94a3b8",
        "ytick.color":       "#94a3b8",
        "legend.facecolor":  "#1e293b",
        "legend.edgecolor":  "#334155",
        "legend.fontsize":   9,
        "font.family":       "sans-serif",
        "font.size":         11,
        "figure.dpi":        150,
        "savefig.dpi":       200,
        "savefig.bbox":      "tight",
        "savefig.facecolor": "#0f172a",
    })


def _save(fig, path):
    fig.savefig(path)
    plt.close(fig)
    print(f"  ✓ Saved {os.path.basename(path)}")


# ─────────────────────────────────────────────────────────
# Chart 1 — P&L vs Underlying Price
# ─────────────────────────────────────────────────────────

def plot_pnl_vs_price(output_dir: str,
                      entry_price: float = 2_000,
                      collateral: float = 10_000,
                      notional: float = 10_000):
    """Shows spot P&L, short P&L, and net P&L across prices."""
    _setup_style()

    prices = np.linspace(entry_price * 0.5, entry_price * 1.5, 200)
    eth_qty = collateral / entry_price

    spot_pnl  = eth_qty * (prices - entry_price)
    short_pnl = notional * (entry_price - prices) / entry_price
    net_pnl   = spot_pnl + short_pnl

    fig, ax = plt.subplots(figsize=(10, 6))
    ax.plot(prices, spot_pnl,  color=COLORS["spot"],  lw=2, label="Spot P&L (long ETH)")
    ax.plot(prices, short_pnl, color=COLORS["short"], lw=2, label="Short P&L (perp hedge)")
    ax.plot(prices, net_pnl,   color=COLORS["net"],   lw=2.5, ls="--", label="Net Price P&L (Δ-neutral)")
    ax.axhline(0, color="#475569", lw=0.8)
    ax.axvline(entry_price, color="#475569", lw=0.8, ls=":")

    ax.set_xlabel("ETH Price (USD)")
    ax.set_ylabel("Unrealized P&L (USD)")
    ax.set_title("Chart 1 — P&L vs Underlying Price (Proves Delta-Neutrality)")
    ax.legend(loc="upper left")
    ax.yaxis.set_major_formatter(mticker.FuncFormatter(lambda x, _: f"${x:,.0f}"))
    ax.xaxis.set_major_formatter(mticker.FuncFormatter(lambda x, _: f"${x:,.0f}"))

    _save(fig, os.path.join(output_dir, "01_pnl_vs_price.png"))


# ─────────────────────────────────────────────────────────
# Chart 2 — Cumulative Funding Over Time
# ─────────────────────────────────────────────────────────

def plot_cumulative_funding(output_dir: str,
                            notional: float = 10_000,
                            days: int = 365):
    """Multi-line: cumulative funding at different daily rates."""
    _setup_style()

    rates_bps = [1, 3, 5, 10]
    colors = [COLORS["fund1"], COLORS["fund2"], COLORS["fund3"], COLORS["fund4"]]
    t = np.arange(1, days + 1)

    fig, ax = plt.subplots(figsize=(10, 6))
    for rate, clr in zip(rates_bps, colors):
        daily = notional * rate / 10_000
        cum = daily * t
        apr = rate * 365 / 100
        ax.plot(t, cum, color=clr, lw=2, label=f"{rate} bps/day ({apr:.1f}% APR)")

    ax.set_xlabel("Days")
    ax.set_ylabel("Cumulative Funding Income (USD)")
    ax.set_title("Chart 2 — Cumulative Funding Rate Income Over Time")
    ax.legend(loc="upper left")
    ax.yaxis.set_major_formatter(mticker.FuncFormatter(lambda x, _: f"${x:,.0f}"))

    _save(fig, os.path.join(output_dir, "02_cumulative_funding.png"))


# ─────────────────────────────────────────────────────────
# Chart 3 — Margin Ratio Under Stress
# ─────────────────────────────────────────────────────────

def plot_margin_stress(output_dir: str,
                       entry_price: float = 2_000,
                       collateral: float = 10_000,
                       notional: float = 10_000,
                       maintenance_pct: float = 5.0):
    """Area chart: margin ratio at different price changes."""
    _setup_style()

    pct_changes = np.linspace(-0.50, 1.00, 300)
    prices = entry_price * (1 + pct_changes)

    # 1× leverage
    short_pnl_1x = notional * (entry_price - prices) / entry_price
    margin_1x = (collateral + short_pnl_1x) / notional * 100

    # 2× leverage
    notional_2x = collateral * 2
    short_pnl_2x = notional_2x * (entry_price - prices) / entry_price
    margin_2x = (collateral + short_pnl_2x) / notional_2x * 100

    fig, ax = plt.subplots(figsize=(10, 6))
    ax.fill_between(pct_changes * 100, margin_1x, alpha=0.2, color=COLORS["margin"])
    ax.plot(pct_changes * 100, margin_1x, color=COLORS["margin"], lw=2, label="1× Leverage")
    ax.plot(pct_changes * 100, margin_2x, color=COLORS["fund4"], lw=2, label="2× Leverage")
    ax.axhline(maintenance_pct, color=COLORS["thresh"], lw=2, ls="--", label=f"Maintenance Margin ({maintenance_pct}%)")
    ax.axhline(0, color="#475569", lw=0.8)

    ax.set_xlabel("ETH Price Change (%)")
    ax.set_ylabel("Margin Ratio (%)")
    ax.set_title("Chart 3 — Margin Ratio Under Price Stress")
    ax.legend(loc="upper right")
    ax.set_ylim(bottom=-20)
    ax.xaxis.set_major_formatter(mticker.FuncFormatter(lambda x, _: f"{x:+.0f}%"))

    _save(fig, os.path.join(output_dir, "03_margin_stress.png"))


# ─────────────────────────────────────────────────────────
# Chart 4 — Strategy Payoff Diagram
# ─────────────────────────────────────────────────────────

def plot_strategy_payoff(output_dir: str,
                         entry_price: float = 2_000,
                         collateral: float = 10_000,
                         notional: float = 10_000,
                         funding_bps: float = 3.0,
                         lending_apy: float = 0.05,
                         gas: float = 15.0):
    """Total P&L (including funding, fees, gas) at different exit prices."""
    _setup_style()

    prices = np.linspace(entry_price * 0.5, entry_price * 1.5, 200)
    eth_qty = collateral / entry_price
    hold_periods = [30, 90, 180]
    colors = [COLORS["fund1"], COLORS["fund2"], COLORS["fund3"]]

    fig, ax = plt.subplots(figsize=(10, 6))
    for days, clr in zip(hold_periods, colors):
        spot_pnl = eth_qty * (prices - entry_price)
        short_pnl = notional * (entry_price - prices) / entry_price
        cum_fund = notional * (funding_bps / 10_000) * days
        cum_lend = collateral * lending_apy * days / 365
        total = spot_pnl + short_pnl + cum_fund + cum_lend - gas
        ax.plot(prices, total, color=clr, lw=2, label=f"{days}-day hold")

    ax.axhline(0, color="#475569", lw=0.8)
    ax.axvline(entry_price, color="#475569", lw=0.8, ls=":")

    ax.set_xlabel("ETH Exit Price (USD)")
    ax.set_ylabel("Total Net P&L (USD)")
    ax.set_title("Chart 4 — Strategy Payoff by Holding Period")
    ax.legend(loc="lower right")
    ax.yaxis.set_major_formatter(mticker.FuncFormatter(lambda x, _: f"${x:,.0f}"))
    ax.xaxis.set_major_formatter(mticker.FuncFormatter(lambda x, _: f"${x:,.0f}"))

    _save(fig, os.path.join(output_dir, "04_payoff_diagram.png"))


# ─────────────────────────────────────────────────────────
# Chart 5 — Sensitivity Heatmap
# ─────────────────────────────────────────────────────────

def plot_sensitivity_heatmap(output_dir: str,
                              collateral: float = 10_000,
                              notional: float = 10_000,
                              lending_apy: float = 0.05,
                              gas: float = 15.0):
    """Heatmap: funding rate × holding period → net P&L."""
    _setup_style()

    rates_bps = np.arange(-3, 11, 1)  # -3 to 10 bps
    hold_days = np.array([7, 14, 30, 60, 90, 120, 180, 270, 365])

    pnl_grid = np.zeros((len(rates_bps), len(hold_days)))
    for i, rate in enumerate(rates_bps):
        for j, days in enumerate(hold_days):
            funding = notional * (rate / 10_000) * days
            lending = collateral * lending_apy * days / 365
            pnl_grid[i, j] = funding + lending - gas

    fig, ax = plt.subplots(figsize=(11, 7))
    im = ax.imshow(pnl_grid, aspect="auto", cmap="RdYlGn",
                   origin="lower",
                   vmin=pnl_grid.min(), vmax=pnl_grid.max())

    ax.set_xticks(range(len(hold_days)))
    ax.set_xticklabels([str(d) for d in hold_days])
    ax.set_yticks(range(len(rates_bps)))
    ax.set_yticklabels([f"{r}" for r in rates_bps])

    ax.set_xlabel("Holding Period (Days)")
    ax.set_ylabel("Daily Funding Rate (bps)")
    ax.set_title("Chart 5 — Net P&L Sensitivity: Funding Rate × Holding Period")

    # Annotate cells
    for i in range(len(rates_bps)):
        for j in range(len(hold_days)):
            val = pnl_grid[i, j]
            color = "white" if abs(val) > pnl_grid.max() * 0.5 else "#1e293b"
            ax.text(j, i, f"${val:,.0f}", ha="center", va="center",
                    fontsize=7, color=color, fontweight="bold")

    cbar = fig.colorbar(im, ax=ax, shrink=0.8)
    cbar.set_label("Net P&L (USD)")

    _save(fig, os.path.join(output_dir, "05_sensitivity_heatmap.png"))


# ─────────────────────────────────────────────────────────
# Chart 6 — Cumulative P&L Time Series (All Scenarios)
# ─────────────────────────────────────────────────────────

def plot_cumulative_pnl_timeseries(output_dir: str,
                                    scenario_dfs: dict):
    """Overlay cumulative P&L for all scenarios."""
    _setup_style()

    color_map = {
        "Base Case":       COLORS["base"],
        "Optimistic Case": COLORS["opt"],
        "Stress Case":     COLORS["stress"],
        "GBM Random Walk": COLORS["gbm"],
    }

    fig, ax = plt.subplots(figsize=(10, 6))
    for name, df in scenario_dfs.items():
        clr = color_map.get(name, "#94a3b8")
        ax.plot(df["day"], df["total_net_pnl"], color=clr, lw=2, label=name)

    ax.axhline(0, color="#475569", lw=0.8)
    ax.set_xlabel("Day")
    ax.set_ylabel("Cumulative Net P&L (USD)")
    ax.set_title("Chart 6 — Cumulative P&L Across Scenarios")
    ax.legend(loc="best")
    ax.yaxis.set_major_formatter(mticker.FuncFormatter(lambda x, _: f"${x:,.0f}"))

    _save(fig, os.path.join(output_dir, "06_cumulative_pnl.png"))


# ─────────────────────────────────────────────────────────
# Generate All Charts
# ─────────────────────────────────────────────────────────

def generate_all_plots(output_dir: str, scenario_dfs: dict = None):
    """Generate all 6 charts and save to output_dir."""
    os.makedirs(output_dir, exist_ok=True)
    print("\n📊 Generating publication-quality charts...")

    plot_pnl_vs_price(output_dir)
    plot_cumulative_funding(output_dir)
    plot_margin_stress(output_dir)
    plot_strategy_payoff(output_dir)
    plot_sensitivity_heatmap(output_dir)

    if scenario_dfs:
        plot_cumulative_pnl_timeseries(output_dir, scenario_dfs)

    print(f"\n✅ All charts saved to {output_dir}/")
