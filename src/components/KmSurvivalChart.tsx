"use client";

import React, { useState } from "react";
import type { LaunchpadCohortStats, LaunchpadId } from "@/lib/types";

interface Props {
  cohorts: LaunchpadCohortStats[];
  minLiquidityUsd: number;
  minVolume24hUsd: number;
  selectedPad: LaunchpadId | "all";
  onSelectPad: (id: LaunchpadId | "all") => void;
}

export function KmSurvivalChart({
  cohorts,
  minLiquidityUsd,
  minVolume24hUsd,
  selectedPad,
  onSelectPad,
}: Props) {
  const [hoverCol, setHoverCol] = useState<number>(5); // Default inspect 24h horizon

  const W = 820;
  const H = 320;
  const pad = { top: 22, right: 24, bottom: 38, left: 48 };
  const plotW = W - pad.left - pad.right;
  const plotH = H - pad.top - pad.bottom;

  const horizons = cohorts[0]?.kmCurve ?? [];
  const toX = (i: number) =>
    pad.left + (horizons.length > 1 ? (i / (horizons.length - 1)) * plotW : 0);
  const toY = (pct: number) => pad.top + ((100 - pct) / 100) * plotH;

  const activeHorizon = horizons[hoverCol] ?? horizons[0];

  return (
    <div className="rounded-2xl border border-white/[0.08] bg-[#0F1322] p-5">
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-base font-bold tracking-tight text-white">
              Kaplan-Meier Launchpad Survival Curves
            </h2>
            <span className="rounded-md border border-violet-500/30 bg-violet-500/10 px-2 py-0.5 font-mono text-[10px] font-medium text-violet-300">
              NONPARAMETRIC S(t)
            </span>
          </div>
          <p className="mt-1 text-xs text-slate-400">
            Probability a launched pool maintains ≥${minLiquidityUsd.toLocaleString()} liquidity &amp; ≥${minVolume24hUsd.toLocaleString()} 24h volume across time post-launch
          </p>
        </div>

        {/* Horizon Hover Telemetry */}
        {activeHorizon && (
          <div className="rounded-xl border border-white/[0.07] bg-[#090C17] px-3.5 py-2 font-mono text-[11px] tabular-nums">
            <div className="mb-1 text-[10px] uppercase tracking-wider text-slate-400">
              Horizon: <span className="text-white">{activeHorizon.label}</span>
            </div>
            <div className="flex flex-wrap gap-3">
              {cohorts.map((c) => {
                const pt = c.kmCurve[hoverCol];
                return (
                  <span key={c.meta.id} className="inline-flex items-center gap-1.5">
                    <span
                      className="h-2 w-2 rounded-full"
                      style={{ backgroundColor: c.meta.color }}
                    />
                    <span className="text-slate-300">{c.meta.shortLabel}</span>
                    <span className="font-semibold text-white">
                      {pt ? `${pt.survivalRatePct.toFixed(1)}%` : "—"}
                    </span>
                  </span>
                );
              })}
            </div>
          </div>
        )}
      </div>

      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="h-[290px] w-full select-none"
        onMouseMove={(e) => {
          if (!horizons.length) return;
          const rect = e.currentTarget.getBoundingClientRect();
          const relX = ((e.clientX - rect.left) / rect.width) * W;
          const clamped = Math.max(pad.left, Math.min(pad.left + plotW, relX));
          const idx = Math.round(((clamped - pad.left) / plotW) * (horizons.length - 1));
          setHoverCol(Math.max(0, Math.min(horizons.length - 1, idx)));
        }}
      >
        {/* Horizontal percentage gridlines */}
        {[100, 75, 50, 25, 0].map((pct) => {
          const y = toY(pct);
          return (
            <g key={pct}>
              <line
                x1={pad.left}
                x2={pad.left + plotW}
                y1={y}
                y2={y}
                stroke={pct === 50 ? "rgba(139,92,246,0.28)" : "rgba(148,163,184,0.10)"}
                strokeDasharray={pct === 50 ? "5 4" : undefined}
              />
              <text
                x={pad.left - 8}
                y={y + 4}
                textAnchor="end"
                fill={pct === 50 ? "#C4B5FD" : "#64748B"}
                fontSize="10.5"
                fontFamily="var(--font-jetbrains), monospace"
              >
                {pct}%
              </text>
            </g>
          );
        })}

        {/* Vertical hover rule */}
        {horizons[hoverCol] && (
          <line
            x1={toX(hoverCol)}
            x2={toX(hoverCol)}
            y1={pad.top}
            y2={pad.top + plotH}
            stroke="rgba(248,250,252,0.25)"
            strokeDasharray="3 3"
          />
        )}

        {/* Kaplan-Meier step curves */}
        {cohorts.map((c) => {
          const dimmed = selectedPad !== "all" && selectedPad !== c.meta.id;
          const segs: string[] = [];
          c.kmCurve.forEach((pt, i) => {
            const x = toX(i);
            const y = toY(pt.survivalRatePct);
            if (i === 0) segs.push(`M${x.toFixed(1)},${y.toFixed(1)}`);
            else {
              const prevY = toY(c.kmCurve[i - 1].survivalRatePct);
              segs.push(
                `L${x.toFixed(1)},${prevY.toFixed(1)} L${x.toFixed(1)},${y.toFixed(1)}`
              );
            }
          });
          const curPt = c.kmCurve[hoverCol];
          return (
            <g key={c.meta.id} opacity={dimmed ? 0.2 : 1}>
              <path
                d={segs.join(" ")}
                fill="none"
                stroke={c.meta.color}
                strokeWidth={selectedPad === c.meta.id ? 3.5 : 2.6}
                strokeLinejoin="round"
              />
              {curPt && (
                <circle
                  cx={toX(hoverCol)}
                  cy={toY(curPt.survivalRatePct)}
                  r="4.5"
                  fill={c.meta.color}
                  stroke="#090C17"
                  strokeWidth="2"
                />
              )}
            </g>
          );
        })}

        {/* X axis horizon labels */}
        {horizons.map((h, i) => (
          <text
            key={h.label}
            x={toX(i)}
            y={H - 12}
            textAnchor="middle"
            fill={i === hoverCol ? "#F8FAFC" : "#64748B"}
            fontWeight={i === hoverCol ? "700" : "400"}
            fontSize="10.5"
            fontFamily="var(--font-jetbrains), monospace"
          >
            {h.label}
          </text>
        ))}
      </svg>

      {/* Interactive Venue Filter Pills */}
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.06] pt-3">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            onClick={() => onSelectPad("all")}
            className={`rounded-lg border px-2.5 py-1 text-[11px] font-medium transition ${
              selectedPad === "all"
                ? "border-violet-500/60 bg-violet-500/20 text-white"
                : "border-white/[0.08] bg-[#090C17] text-slate-400 hover:text-slate-200"
            }`}
          >
            All Venues
          </button>
          {cohorts.map((c) => (
            <button
              key={c.meta.id}
              onClick={() =>
                onSelectPad(selectedPad === c.meta.id ? "all" : c.meta.id)
              }
              className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] font-medium transition ${
                selectedPad === c.meta.id
                  ? "border-white/30 bg-white/10 text-white"
                  : "border-white/[0.08] bg-[#090C17] text-slate-300 hover:border-white/20"
              }`}
            >
              <span
                className="h-2 w-2 rounded-full"
                style={{ backgroundColor: c.meta.color }}
              />
              {c.meta.shortLabel}
              <span className="font-mono text-[10px] text-slate-400">
                {c.overallSurvivalPct.toFixed(0)}%
              </span>
            </button>
          ))}
        </div>
        <span className="text-[11px] text-slate-500">
          50% dashed line = Median Survival Half-Life · Data by CoinGecko API
        </span>
      </div>
      <p className="mt-2 text-[11px] leading-relaxed text-slate-400">
        Snapshot approximation · Failures are placed at the observed age (upper bound). Active pools are right-censored.
      </p>
    </div>
  );
}
