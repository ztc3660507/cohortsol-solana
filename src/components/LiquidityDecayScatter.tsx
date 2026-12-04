"use client";

import React, { useMemo, useState } from "react";
import { LAUNCHPADS } from "@/lib/survival-math";
import type { CohortPoolRecord, LaunchpadId } from "@/lib/types";

interface Props {
  pools: CohortPoolRecord[];
  minLiquidityUsd: number;
  selectedPad: LaunchpadId | "all";
}

const COLOR_MAP = Object.fromEntries(LAUNCHPADS.map((l) => [l.id, l.color]));

export function LiquidityDecayScatter({
  pools,
  minLiquidityUsd,
  selectedPad,
}: Props) {
  const [hovered, setHovered] = useState<CohortPoolRecord | null>(null);

  const W = 540;
  const H = 260;
  const pad = { top: 18, right: 20, bottom: 34, left: 56 };
  const plotW = W - pad.left - pad.right;
  const plotH = H - pad.top - pad.bottom;

  const filtered = useMemo(
    () =>
      pools.filter(
        (p) =>
          (selectedPad === "all" || p.launchpadId === selectedPad) &&
          p.reserveUsd > 0 &&
          p.ageHours > 0
      ),
    [pools, selectedPad]
  );

  // Log10 axes: age from 0.2h to 1500h; liquidity from $100 to $5M
  const minLogX = Math.log10(0.2);
  const maxLogX = Math.log10(1500);
  const minLogY = Math.log10(100);
  const maxLogY = Math.log10(5_000_000);

  const toX = (h: number) => {
    const lx = Math.max(minLogX, Math.min(maxLogX, Math.log10(Math.max(0.2, h))));
    return pad.left + ((lx - minLogX) / (maxLogX - minLogX)) * plotW;
  };
  const toY = (liq: number) => {
    const ly = Math.max(minLogY, Math.min(maxLogY, Math.log10(Math.max(100, liq))));
    return pad.top + ((maxLogY - ly) / (maxLogY - minLogY)) * plotH;
  };

  const threshY = toY(minLiquidityUsd);

  return (
    <div className="rounded-2xl border border-white/[0.08] bg-[#0F1322] p-5">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-bold text-white">
            Liquidity Decay vs. Pool Age (Log-Log)
          </h3>
          <p className="text-xs text-slate-400">
            Each dot is a live Solana launchpad pool · Horizontal bar marks ${(minLiquidityUsd / 1000).toFixed(0)}K survival line
          </p>
        </div>
        {hovered ? (
          <div className="rounded-lg border border-white/10 bg-[#090C17] px-2.5 py-1 font-mono text-[11px] tabular-nums">
            <span className="text-white">{hovered.baseSymbol}</span>{" "}
            <span className="text-sky-400">
              ${(hovered.reserveUsd / 1000).toFixed(1)}K TVL
            </span>{" "}
            <span className="text-slate-400">{hovered.ageHours.toFixed(1)}h</span>
          </div>
        ) : (
          <span className="font-mono text-[11px] text-slate-500">
            n = {filtered.length} pools
          </span>
        )}
      </div>

      <svg viewBox={`0 0 ${W} ${H}`} className="h-[230px] w-full select-none">
        {/* Y ticks */}
        {[
          { v: 100, l: "$100" },
          { v: 1_000, l: "$1K" },
          { v: 10_000, l: "$10K" },
          { v: 100_000, l: "$100K" },
          { v: 1_000_000, l: "$1M" },
        ].map((t) => {
          const y = toY(t.v);
          return (
            <g key={t.v}>
              <line
                x1={pad.left}
                x2={pad.left + plotW}
                y1={y}
                y2={y}
                stroke="rgba(148,163,184,0.10)"
              />
              <text
                x={pad.left - 8}
                y={y + 4}
                textAnchor="end"
                fill="#64748B"
                fontSize="10"
                fontFamily="var(--font-jetbrains), monospace"
              >
                {t.l}
              </text>
            </g>
          );
        })}

        {/* X ticks */}
        {[
          { h: 1, l: "1h" },
          { h: 6, l: "6h" },
          { h: 24, l: "24h" },
          { h: 168, l: "7d" },
          { h: 720, l: "30d" },
        ].map((t) => {
          const x = toX(t.h);
          return (
            <g key={t.h}>
              <line
                x1={x}
                x2={x}
                y1={pad.top}
                y2={pad.top + plotH}
                stroke="rgba(148,163,184,0.06)"
              />
              <text
                x={x}
                y={H - 10}
                textAnchor="middle"
                fill="#64748B"
                fontSize="10"
                fontFamily="var(--font-jetbrains), monospace"
              >
                {t.l}
              </text>
            </g>
          );
        })}

        {/* Survival Threshold Line */}
        <line
          x1={pad.left}
          x2={pad.left + plotW}
          y1={threshY}
          y2={threshY}
          stroke="#8B5CF6"
          strokeWidth="1.5"
          strokeDasharray="5 4"
        />

        {/* Scatter dots */}
        {filtered.map((p) => (
          <circle
            key={p.poolAddress}
            cx={toX(p.ageHours)}
            cy={toY(p.reserveUsd)}
            r={hovered?.poolAddress === p.poolAddress ? 6 : 3.8}
            fill={COLOR_MAP[p.launchpadId] || "#94A3B8"}
            fillOpacity={p.reserveUsd >= minLiquidityUsd ? 0.9 : 0.45}
            stroke="#090C17"
            strokeWidth="1"
            onMouseEnter={() => setHovered(p)}
            onMouseLeave={() => setHovered(null)}
            className="cursor-pointer transition-all"
          />
        ))}
      </svg>

      <div className="mt-1 flex items-center justify-between text-[11px] text-slate-500">
        <span>Bright dots = above liquidity threshold · Faded = decayed</span>
        <span>Data by CoinGecko API</span>
      </div>
    </div>
  );
}
