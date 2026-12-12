"use client";

import React, { useMemo, useState } from "react";
import {
  ArrowUpRight,
  BarChart3,
  Check,
  Code2,
  Copy,
  Cpu,
  ExternalLink,
  Link2,
  ShieldAlert,
  ShieldCheck,
  Terminal,
} from "lucide-react";
import { buildSurvivalStudy, isPoolAlive, LAUNCHPADS } from "@/lib/survival-math";
import type {
  ApiTraceEntry,
  CohortPoolRecord,
  LaunchpadId,
} from "@/lib/types";
import { KmSurvivalChart } from "./KmSurvivalChart";
import { LiquidityDecayScatter } from "./LiquidityDecayScatter";
import { MediaStudioTab } from "./MediaStudioTab";

interface Props {
  initialMode: "live" | "snapshot-replay";
  initialCapturedAt?: string;
  initialSolanaSlot: number;
  initialPools: CohortPoolRecord[];
  initialTraces: ApiTraceEntry[];
}

type TabId = "observatory" | "forensics" | "media" | "blinks";

function fmtUsd(n: number): string {
  if (n >= 1_000_000) return `$${(n / 1_000_000).toFixed(2)}M`;
  if (n >= 1_000) return `$${(n / 1_000).toFixed(1)}K`;
  return `$${n.toFixed(0)}`;
}

const PAD_COLOR = Object.fromEntries(LAUNCHPADS.map((l) => [l.id, l.color]));
const PAD_NAME = Object.fromEntries(LAUNCHPADS.map((l) => [l.id, l.shortLabel]));

export function CohortSolApp({
  initialMode,
  initialCapturedAt,
  initialSolanaSlot,
  initialPools,
  initialTraces,
}: Props) {
  const [tab, setTab] = useState<TabId>("observatory");
  const [minLiquidityUsd, setMinLiquidityUsd] = useState<number>(10_000);
  const [minVolume24hUsd, setMinVolume24hUsd] = useState<number>(5_000);
  const [selectedPad, setSelectedPad] = useState<LaunchpadId | "all">("all");
  const [onlyAlive, setOnlyAlive] = useState(false);

  // Blink attestation preview state
  const [txPreview, setTxPreview] = useState<{
    transaction: string;
    memoText: string;
    studyHash: string;
  } | null>(null);
  const [buildingTx, setBuildingTx] = useState(false);
  const [copiedBlink, setCopiedBlink] = useState(false);

  // Instant 60fps local Kaplan-Meier recomputation when changing thresholds!
  const study = useMemo(
    () =>
      buildSurvivalStudy({
        mode: initialMode,
        capturedAt: initialCapturedAt,
        solanaSlot: initialSolanaSlot,
        pools: initialPools,
        minLiquidityUsd,
        minVolume24hUsd,
      }),
    [initialMode, initialCapturedAt, initialSolanaSlot, initialPools, minLiquidityUsd, minVolume24hUsd]
  );

  const visiblePools = useMemo(() => {
    return study.pools
      .filter((p) => (selectedPad === "all" ? true : p.launchpadId === selectedPad))
      .filter((p) =>
        onlyAlive ? isPoolAlive(p, minLiquidityUsd, minVolume24hUsd) : true
      )
      .sort((a, b) => b.volume24hUsd - a.volume24hUsd);
  }, [study.pools, selectedPad, onlyAlive, minLiquidityUsd, minVolume24hUsd]);

  const blinkPath = `/api/actions/survival?minLiq=${minLiquidityUsd}&minVol=${minVolume24hUsd}`;

  async function buildCitationTx() {
    setBuildingTx(true);
    try {
      const res = await fetch(blinkPath, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ account: "11111111111111111111111111111111" }),
      });
      const d = await res.json();
      if (res.ok) setTxPreview(d);
    } finally {
      setBuildingTx(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#090C17] text-slate-50">
      {/* Editorial Research Desk Header */}
      <header className="sticky top-0 z-30 border-b border-white/[0.08] bg-[#090C17]/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <img
              src="/icon.svg"
              alt="CohortSol"
              className="h-8 w-8 rounded-lg border border-violet-500/35"
            />
            <div>
              <div className="flex items-center gap-2">
                <span className="text-sm font-extrabold tracking-tight text-white">
                  CohortSol
                </span>
                <span className="rounded-md border border-violet-500/35 bg-violet-500/15 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-violet-300">
                  SURVIVAL OBSERVATORY
                </span>
              </div>
              <p className="text-[11px] text-slate-400">
                Solana Launchpad Liquidity Decay &amp; On-Chain Authority Forensics
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="hidden items-center gap-2 rounded-lg border border-white/[0.08] bg-[#0F1322] px-3 py-1.5 font-mono text-[11px] tabular-nums md:flex">
              <span
                className={`h-2 w-2 rounded-full ${
                  study.mode === "live" ? "bg-sky-400" : "bg-amber-400"
                }`}
              />
              <span className="text-slate-200">
                {study.mode === "live" ? "CoinGecko Megafilter LIVE" : "Snapshot Replay"}
              </span>
              {study.solanaSlot > 0 && (
                <>
                  <span className="text-slate-600">|</span>
                  <span className="text-slate-400">
                    Solana #{study.solanaSlot.toLocaleString()}
                  </span>
                </>
              )}
            </div>

            <a
              href="https://www.coingecko.com/en/api"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/[0.08] bg-[#0F1322] px-2.5 py-1.5 text-[11px] font-medium text-slate-300 transition hover:border-violet-500/40 hover:text-white"
            >
              Data by CoinGecko API
              <ArrowUpRight className="h-3 w-3 text-slate-400" />
            </a>
          </div>
        </div>

        {/* Navigation */}
        <div className="mx-auto flex max-w-[1440px] gap-1 overflow-x-auto border-t border-white/[0.05] px-4 sm:px-6">
          {(
            [
              { id: "observatory", label: "Survival Observatory", icon: BarChart3 },
              {
                id: "forensics",
                label: `SPL Mint Forensics (${study.totalPoolsAnalyzed})`,
                icon: Cpu,
              },
              { id: "media", label: "Embed & Media Studio", icon: Code2 },
              { id: "blinks", label: "Solana Blinks & Trace", icon: Link2 },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setTab(item.id)}
                className={`flex shrink-0 items-center gap-2 border-b-2 px-3.5 py-2.5 text-xs font-semibold transition ${
                  active
                    ? "border-violet-500 text-white"
                    : "border-transparent text-slate-400 hover:text-slate-200"
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {item.label}
              </button>
            );
          })}
        </div>
      </header>

      <main className="mx-auto max-w-[1440px] px-4 py-5 sm:px-6">
        {/* Editorial Headline Callout + Survival Threshold Bar */}
        <div className="mb-5 rounded-2xl border border-violet-500/25 bg-gradient-to-r from-[#12162A] via-[#0F1322] to-[#0D1426] p-4 sm:p-5">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="max-w-3xl">
              <span className="font-mono text-[10px] font-semibold uppercase tracking-widest text-sky-400">
                {study.mode === "live" ? "LIVE EMPIRICAL FINDING" : "SNAPSHOT REPLAY FINDING"} · 5 SOLANA LAUNCHPADS
              </span>
              <h1 className="mt-1 text-base font-bold leading-snug text-white sm:text-lg">
                {study.headlineInsight}
              </h1>
            </div>

            {/* Interactive Threshold Presets */}
            <div className="flex shrink-0 flex-col gap-2 rounded-xl border border-white/[0.08] bg-[#090C17]/80 p-3">
              <div className="flex items-center justify-between gap-4 text-[11px]">
                <span className="font-medium text-slate-400">Min Liquidity</span>
                <div className="flex gap-1 font-mono">
                  {[5_000, 10_000, 25_000, 50_000].map((v) => (
                    <button
                      key={v}
                      onClick={() => setMinLiquidityUsd(v)}
                      className={`rounded px-2 py-0.5 text-[10px] transition ${
                        minLiquidityUsd === v
                          ? "bg-violet-600 text-white"
                          : "bg-white/[0.05] text-slate-400 hover:text-white"
                      }`}
                    >
                      ${v / 1000}K
                    </button>
                  ))}
                </div>
              </div>
              <div className="flex items-center justify-between gap-4 text-[11px]">
                <span className="font-medium text-slate-400">Min 24h Vol</span>
                <div className="flex gap-1 font-mono">
                  {[0, 5_000, 10_000, 25_000].map((v) => (
                    <button
                      key={v}
                      onClick={() => setMinVolume24hUsd(v)}
                      className={`rounded px-2 py-0.5 text-[10px] transition ${
                        minVolume24hUsd === v
                          ? "bg-sky-500 text-slate-950 font-bold"
                          : "bg-white/[0.05] text-slate-400 hover:text-white"
                      }`}
                    >
                      {v === 0 ? "Any" : `$${v / 1000}K`}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* TAB 1: SURVIVAL OBSERVATORY */}
        {tab === "observatory" && (
          <div className="space-y-5">
            {/* 4 Editorial KPI Cards */}
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              <div className="rounded-2xl border border-white/[0.08] bg-[#0F1322] p-4">
                <div className="text-[11px] uppercase tracking-wider text-slate-400">
                  Global Active Survival
                </div>
                <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-sky-400">
                  {study.globalSurvivalPct.toFixed(1)}%
                </div>
                <div className="mt-0.5 font-mono text-[11px] text-slate-400">
                  {study.totalAlivePools} of {study.totalPoolsAnalyzed} pools pass bar
                </div>
              </div>

              <div className="rounded-2xl border border-white/[0.08] bg-[#0F1322] p-4">
                <div className="text-[11px] uppercase tracking-wider text-slate-400">
                  Top Surviving Venue
                </div>
                <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-white">
                  {study.leader?.meta.shortLabel ?? "—"}
                </div>
                <div className="mt-0.5 font-mono text-[11px] text-sky-400">
                  {study.leader
                    ? `${study.leader.overallSurvivalPct.toFixed(1)}% active · ${study.leader.maxSurvivorAgeDays.toFixed(1)}d max`
                    : "—"}
                </div>
              </div>

              <div className="rounded-2xl border border-white/[0.08] bg-[#0F1322] p-4">
                <div className="text-[11px] uppercase tracking-wider text-slate-400">
                  Fully Renounced SPL Mints
                </div>
                <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-violet-300">
                  {study.globalRenouncedPct.toFixed(1)}%
                </div>
                <div className="mt-0.5 text-[11px] text-slate-400">
                  Both Mint &amp; Freeze revoked on Solana RPC
                </div>
              </div>

              <div className="rounded-2xl border border-white/[0.08] bg-[#0F1322] p-4">
                <div className="text-[11px] uppercase tracking-wider text-slate-400">
                  Cohort 24h Trading Vol
                </div>
                <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-white">
                  {fmtUsd(
                    study.cohorts.reduce((a, b) => a + b.totalVolume24hUsd, 0)
                  )}
                </div>
                <div className="mt-0.5 font-mono text-[11px] text-slate-400">
                  Across 5 Solana launchpads
                </div>
              </div>
            </div>

            {/* Hero Kaplan-Meier Curve */}
            <KmSurvivalChart
              cohorts={study.cohorts}
              minLiquidityUsd={minLiquidityUsd}
              minVolume24hUsd={minVolume24hUsd}
              selectedPad={selectedPad}
              onSelectPad={setSelectedPad}
            />

            {/* Bottom Dual Row: Leaderboard Table + Log-Log Scatter */}
            <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
              <div className="overflow-hidden rounded-2xl border border-white/[0.08] bg-[#0F1322] xl:col-span-7">
                <div className="border-b border-white/[0.06] px-5 py-3.5">
                  <h3 className="text-sm font-bold text-white">
                    Launchpad Survival &amp; Authority Hygiene Matrix
                  </h3>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-white/[0.06] bg-[#0B0E1A] text-[10px] uppercase tracking-wider text-slate-400">
                      <tr>
                        <th className="px-4 py-2.5">Launchpad</th>
                        <th className="px-3 py-2.5 text-right">Active Surv.</th>
                        <th className="px-3 py-2.5 text-right">24h KM</th>
                        <th className="px-3 py-2.5 text-right">Half-Life</th>
                        <th className="px-3 py-2.5 text-right">Mint Revoked</th>
                        <th className="px-4 py-2.5 text-right">24h Vol</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/[0.05] font-mono tabular-nums">
                      {study.cohorts.map((c) => (
                        <tr
                          key={c.meta.id}
                          onClick={() =>
                            setSelectedPad(
                              selectedPad === c.meta.id ? "all" : c.meta.id
                            )
                          }
                          className={`cursor-pointer transition hover:bg-white/[0.03] ${
                            selectedPad === c.meta.id ? "bg-violet-500/10" : ""
                          }`}
                        >
                          <td className="px-4 py-3 font-sans">
                            <div className="flex items-center gap-2">
                              <span
                                className="h-2.5 w-2.5 rounded-full"
                                style={{ backgroundColor: c.meta.color }}
                              />
                              <div>
                                <div className="font-semibold text-white">
                                  {c.meta.shortLabel}
                                </div>
                                <div className="font-mono text-[10px] text-slate-500">
                                  n={c.sampleSize} · med {c.medianAgeHours.toFixed(1)}h
                                </div>
                              </div>
                            </div>
                          </td>
                          <td className="px-3 py-3 text-right font-bold text-sky-400">
                            {c.overallSurvivalPct.toFixed(1)}%
                            <div className="text-[10px] font-normal text-slate-500">
                              {c.aliveCount}/{c.sampleSize}
                            </div>
                          </td>
                          <td className="px-3 py-3 text-right text-slate-200">
                            {c.survival24hPct.toFixed(1)}%
                          </td>
                          <td className="px-3 py-3 text-right text-amber-300">
                            {c.medianHalfLifeHours != null
                              ? `${c.medianHalfLifeHours.toFixed(1)}h`
                              : ">30d"}
                          </td>
                          <td className="px-3 py-3 text-right text-violet-300">
                            {c.renouncedMintPct.toFixed(0)}%
                          </td>
                          <td className="px-4 py-3 text-right text-slate-200">
                            {fmtUsd(c.totalVolume24hUsd)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="xl:col-span-5">
                <LiquidityDecayScatter
                  pools={study.pools}
                  minLiquidityUsd={minLiquidityUsd}
                  selectedPad={selectedPad}
                />
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: SPL MINT FORENSICS & COHORT LEDGER */}
        {tab === "forensics" && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/[0.08] bg-[#0F1322] p-4">
              <div>
                <h2 className="text-base font-bold text-white">
                  Solana Mainnet SPL Token &amp; Token-2022 Binary Mint Forensics
                </h2>
                <p className="text-xs text-slate-400">
                  Decodes raw 82-byte SPL Mint accounts directly via <code className="text-slate-300">getMultipleAccounts</code> alongside CoinGecko Analyst <code className="text-slate-300">/tokens/info</code> GT Score &amp; Top-10 whale share.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  onClick={() => setOnlyAlive((v) => !v)}
                  className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition ${
                    onlyAlive
                      ? "border-sky-400/50 bg-sky-500/15 text-sky-300"
                      : "border-white/10 bg-[#090C17] text-slate-300"
                  }`}
                >
                  {onlyAlive ? "Showing Survivors Only" : "Filter: Survivors Only"}
                </button>
              </div>
            </div>

            <div className="overflow-hidden rounded-2xl border border-white/[0.08] bg-[#0F1322]">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-white/[0.06] bg-[#0B0E1A] text-[10px] uppercase tracking-wider text-slate-400">
                    <tr>
                      <th className="px-4 py-3">Token &amp; Venue</th>
                      <th className="px-3 py-3 text-right">Age</th>
                      <th className="px-3 py-3 text-right">Liquidity</th>
                      <th className="px-3 py-3 text-right">24h Volume</th>
                      <th className="px-3 py-3">Status</th>
                      <th className="px-3 py-3">On-Chain SPL Program</th>
                      <th className="px-3 py-3">Mint / Freeze Auth</th>
                      <th className="px-3 py-3 text-right">Top-10 Whales</th>
                      <th className="px-4 py-3 text-right">Explorer</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/[0.05] font-mono tabular-nums">
                    {visiblePools.slice(0, 35).map((p) => {
                      const alive = isPoolAlive(p, minLiquidityUsd, minVolume24hUsd);
                      const ms = p.mintState;
                      return (
                        <tr key={p.poolAddress} className="hover:bg-white/[0.02]">
                          <td className="px-4 py-2.5 font-sans">
                            <div className="flex items-center gap-2">
                              <span
                                className="h-2 w-2 rounded-full"
                                style={{
                                  backgroundColor: PAD_COLOR[p.launchpadId],
                                }}
                              />
                              <div>
                                <div className="font-semibold text-white">
                                  {p.baseSymbol}
                                  <span className="ml-1 text-[10px] font-normal text-slate-500">
                                    / {p.quoteSymbol}
                                  </span>
                                </div>
                                <div className="text-[10px] text-slate-400">
                                  {PAD_NAME[p.launchpadId]}
                                </div>
                              </div>
                            </div>
                          </td>
                          <td className="px-3 py-2.5 text-right text-slate-300">
                            {p.ageHours >= 48
                              ? `${(p.ageHours / 24).toFixed(1)}d`
                              : `${p.ageHours.toFixed(1)}h`}
                          </td>
                          <td className="px-3 py-2.5 text-right text-slate-100">
                            {fmtUsd(p.reserveUsd)}
                          </td>
                          <td className="px-3 py-2.5 text-right text-sky-300">
                            {fmtUsd(p.volume24hUsd)}
                          </td>
                          <td className="px-3 py-2.5 font-sans">
                            {alive ? (
                              <span className="rounded-full bg-sky-500/15 px-2 py-0.5 text-[10px] font-semibold text-sky-300">
                                Alive
                              </span>
                            ) : (
                              <span className="rounded-full bg-rose-500/15 px-2 py-0.5 text-[10px] font-semibold text-rose-300">
                                Decayed
                              </span>
                            )}
                          </td>
                          <td className="px-3 py-2.5 text-[11px] text-slate-300">
                            {ms?.program === "token-2022"
                              ? "Token-2022"
                              : ms?.program === "spl-token"
                              ? "SPL Token"
                              : "—"}
                          </td>
                          <td className="px-3 py-2.5 font-sans">
                            {ms?.verified ? (
                              ms.safetyTier === "renounced" ? (
                                <span className="inline-flex items-center gap-1 rounded-full bg-violet-500/15 px-2 py-0.5 text-[10px] font-medium text-violet-300">
                                  <ShieldCheck className="h-3 w-3" /> Both Revoked
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] font-medium text-amber-300">
                                  <ShieldAlert className="h-3 w-3" /> {ms.safetyTier}
                                </span>
                              )
                            ) : (
                              <span className="text-[10px] text-slate-500">Unchecked</span>
                            )}
                          </td>
                          <td className="px-3 py-2.5 text-right text-slate-300">
                            {p.top10HolderPct != null
                              ? `${p.top10HolderPct.toFixed(1)}%`
                              : "—"}
                          </td>
                          <td className="px-4 py-2.5 text-right">
                            <a
                              href={`https://solscan.io/token/${p.baseMint}`}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 text-violet-400 hover:text-violet-300"
                            >
                              Solscan <ExternalLink className="h-3 w-3" />
                            </a>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* TAB 3: EMBED & MEDIA STUDIO */}
        {tab === "media" && <MediaStudioTab study={study} />}

        {/* TAB 4: SOLANA BLINKS & API TRACE */}
        {tab === "blinks" && (
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            <div className="space-y-4 rounded-2xl border border-white/[0.08] bg-[#0F1322] p-5">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-violet-500/35 bg-violet-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-violet-300">
                <Link2 className="h-3 w-3" /> Solana Actions Spec v2.2.1 Blink
              </span>
              <h2 className="text-base font-bold text-white">
                On-Chain Research Citation &amp; Survival Blink
              </h2>
              <p className="text-xs leading-relaxed text-slate-400">
                Publishes live Kaplan-Meier study stats via <code className="text-slate-200">/actions.json</code> &amp;{" "}
                <code className="text-slate-200">/api/actions/survival</code> and serializes a 0-SOL SPL Memo citation transaction anchoring the SHA-256 study hash to Solana Mainnet.
              </p>

              <div className="rounded-xl border border-violet-500/25 bg-[#090C17] p-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-white">
                    CohortSol Live Study: {study.globalSurvivalPct.toFixed(1)}% Survival
                  </span>
                  <span className="rounded bg-sky-500/15 px-2 py-0.5 font-mono text-[10px] text-sky-300">
                    LIVE BLINK
                  </span>
                </div>
                <p className="mt-2 text-xs leading-relaxed text-slate-300">
                  {study.headlineInsight}
                </p>

                <div className="mt-4 flex flex-wrap gap-2">
                  <button
                    onClick={buildCitationTx}
                    disabled={buildingTx}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-violet-600 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-violet-500 disabled:opacity-50"
                  >
                    <ShieldCheck className="h-4 w-4" />
                    {buildingTx
                      ? "Serializing SPL Memo..."
                      : "Build & Inspect 0-SOL SPL Memo Citation"}
                  </button>
                  <button
                    onClick={() => {
                      const origin = window.location.origin;
                      navigator.clipboard?.writeText(
                        `https://dial.to/?action=solana-action:${encodeURIComponent(
                          `${origin}${blinkPath}`
                        )}`
                      );
                      setCopiedBlink(true);
                      setTimeout(() => setCopiedBlink(false), 1800);
                    }}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/[0.05] px-3 py-2 text-xs font-medium text-slate-200 hover:bg-white/[0.1]"
                  >
                    {copiedBlink ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-sky-400" /> Copied
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" /> Copy dial.to Blink
                      </>
                    )}
                  </button>
                </div>

                {txPreview && (
                  <div className="mt-3 space-y-1.5 rounded-lg border border-sky-500/25 bg-sky-500/[0.06] p-3 font-mono text-[11px]">
                    <div className="flex items-center justify-between text-sky-300">
                      <span>SPL Memo Citation Serialized</span>
                      <span>SHA256: {txPreview.studyHash}</span>
                    </div>
                    <div className="break-all text-slate-200">{txPreview.memoText}</div>
                    <div className="break-all text-[10px] text-slate-400">
                      Base64 Tx: {txPreview.transaction.slice(0, 120)}...
                    </div>
                  </div>
                )}
              </div>
            </div>

            <div className="rounded-2xl border border-white/[0.08] bg-[#0F1322] p-5">
              <h3 className="flex items-center gap-2 text-base font-bold text-white">
                <Terminal className="h-4 w-4 text-sky-400" />
                Live CoinGecko Megafilter &amp; Solana RPC Telemetry
              </h3>
              <p className="mt-1 text-xs text-slate-400">
                Server-side trace of every CoinGecko Analyst API &amp; Solana Mainnet RPC request powering this study.
              </p>
              <div className="mt-4 max-h-[360px] space-y-2 overflow-y-auto pr-1">
                {initialTraces.map((t, i) => (
                  <div
                    key={`${t.timestamp}-${i}`}
                    className="rounded-lg border border-white/[0.06] bg-[#090C17] px-3 py-2 font-mono text-[11px]"
                  >
                    <div className="flex items-center justify-between">
                      <span
                        className={`rounded px-1.5 py-0.5 text-[10px] font-semibold uppercase ${
                          t.source === "coingecko-analyst"
                            ? "bg-violet-500/15 text-violet-300"
                            : "bg-sky-500/15 text-sky-300"
                        }`}
                      >
                        {t.source}
                      </span>
                      <span className="text-slate-400">
                        HTTP {t.status} · {t.latencyMs}ms {t.cached ? "(cache)" : "(live)"}
                      </span>
                    </div>
                    <div className="mt-1 break-all text-slate-300">{t.endpoint}</div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </main>

      <footer className="mt-8 border-t border-white/[0.06] bg-[#070A13] py-5">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-3 px-4 text-xs text-slate-500 sm:px-6">
          <div>
            CohortSol · Built for Long Tail: A CoinGecko API Hackathon on Solana (Analytics, Data &amp; Media Track)
          </div>
          <div className="flex items-center gap-3">
            <span>
              Market &amp; launchpad pool data by{" "}
              <a
                href="https://www.coingecko.com/en/api"
                target="_blank"
                rel="noreferrer"
                className="text-slate-300 underline decoration-slate-600 underline-offset-2 hover:text-white"
              >
                CoinGecko API
              </a>
            </span>
            <span>·</span>
            <span>
              {study.mode === "live"
                ? "SPL Mint authority verified live via Solana Mainnet RPC"
                : "SPL Mint authority captured via Solana Mainnet RPC"}
            </span>
          </div>
        </div>
      </footer>
    </div>
  );
}
