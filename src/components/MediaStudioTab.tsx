"use client";

import React, { useMemo, useState } from "react";
import { Check, Code2, Copy, FileText, Share2 } from "lucide-react";
import { renderEmbedSurvivalSvg } from "@/lib/embed-svg";
import type { SurvivalStudyResult } from "@/lib/types";

interface Props {
  study: SurvivalStudyResult;
}

export function MediaStudioTab({ study }: Props) {
  const [svgTheme, setSvgTheme] = useState<"dark" | "light">("dark");
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const isReplay = study.mode === "snapshot-replay";
  const modeLabel = isReplay ? "Snapshot Replay" : "Live";

  const origin =
    typeof window !== "undefined"
      ? window.location.origin
      : "https://cohortsol-solana.vercel.app";

  const svgPath = `/api/embed/survival.svg?minLiq=${study.minLiquidityUsd}&minVol=${study.minVolume24hUsd}&theme=${svgTheme}`;
  const fullSvgUrl = `${origin}${svgPath}`;
  const iframeSnippet = `<iframe src="${origin}/embed?minLiq=${study.minLiquidityUsd}&minVol=${study.minVolume24hUsd}" width="100%" height="440" frameborder="0" style="border-radius:14px;overflow:hidden;"></iframe>`;
  const markdownImgSnippet = `![Solana Launchpad Survival Curves](${fullSvgUrl})`;

  const svgDataUri = useMemo(() => {
    const raw = renderEmbedSurvivalSvg(study, svgTheme);
    return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(raw)}`;
  }, [study, svgTheme]);

  function copy(key: string, text: string) {
    navigator.clipboard?.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 1800);
  }

  return (
    <div className="space-y-5">
      {/* Embeddable Chart Preview */}
      <div className="rounded-2xl border border-white/[0.08] bg-[#0F1322] p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <Code2 className="h-4 w-4 text-violet-400" />
              <h2 className="text-base font-bold text-white">
                {modeLabel} Embeddable Chart for Newsletters, Substack &amp; Blogs
              </h2>
            </div>
            <p className="mt-1 text-xs text-slate-400">
              {isReplay
                ? "Embed the bundled CoinGecko snapshot with a Markdown image or HTML iframe."
                : "Embed a Markdown image or HTML iframe. The SVG stays updated with live CoinGecko Analyst API data."}
            </p>
          </div>
          <div className="flex items-center gap-1 rounded-lg border border-white/[0.08] bg-[#090C17] p-1 font-mono text-xs">
            {(["dark", "light"] as const).map((t) => (
              <button
                key={t}
                onClick={() => setSvgTheme(t)}
                className={`rounded-md px-2.5 py-1 capitalize transition ${
                  svgTheme === t
                    ? "bg-violet-600 text-white"
                    : "text-slate-400 hover:text-white"
                }`}
              >
                {t} SVG
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-hidden rounded-xl border border-white/[0.08] bg-[#090C17] p-3">
          <img
            src={svgDataUri}
            alt={`${modeLabel} Embeddable Solana Launchpad Survival SVG`}
            className="mx-auto max-h-[380px] w-full object-contain"
          />
        </div>

        <div className="mt-4 grid grid-cols-1 gap-3 lg:grid-cols-2">
          <div className="rounded-xl border border-white/[0.07] bg-[#090C17] p-3.5">
            <div className="mb-2 flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-200">
                Markdown {modeLabel} SVG (Substack / Mirror / GitHub)
              </span>
              <button
                onClick={() => copy("md-svg", markdownImgSnippet)}
                className="inline-flex items-center gap-1 rounded-md bg-white/[0.06] px-2 py-1 text-[11px] text-slate-200 hover:bg-white/[0.12]"
              >
                {copiedKey === "md-svg" ? (
                  <>
                    <Check className="h-3 w-3 text-sky-400" /> Copied
                  </>
                ) : (
                  <>
                    <Copy className="h-3 w-3" /> Copy
                  </>
                )}
              </button>
            </div>
            <code className="block break-all font-mono text-[11px] text-sky-300">
              {markdownImgSnippet}
            </code>
          </div>

          <div className="rounded-xl border border-white/[0.07] bg-[#090C17] p-3.5">
            <div className="mb-2 flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-200">
                Interactive HTML &lt;iframe&gt; Embed
              </span>
              <button
                onClick={() => copy("iframe", iframeSnippet)}
                className="inline-flex items-center gap-1 rounded-md bg-white/[0.06] px-2 py-1 text-[11px] text-slate-200 hover:bg-white/[0.12]"
              >
                {copiedKey === "iframe" ? (
                  <>
                    <Check className="h-3 w-3 text-sky-400" /> Copied
                  </>
                ) : (
                  <>
                    <Copy className="h-3 w-3" /> Copy
                  </>
                )}
              </button>
            </div>
            <code className="block break-all font-mono text-[11px] text-violet-300">
              {iframeSnippet}
            </code>
          </div>
        </div>
      </div>

      {/* Auto-Authored Research Note & X Thread */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {/* Markdown Editorial Report */}
        <div className="rounded-2xl border border-white/[0.08] bg-[#0F1322] p-5">
          <div className="mb-3 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <FileText className="h-4 w-4 text-sky-400" />
              <h3 className="text-sm font-bold text-white">
                Auto-Generated Research Brief (Markdown)
              </h3>
            </div>
            <button
              onClick={() => copy("report", study.markdownReport)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-violet-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-violet-500"
            >
              {copiedKey === "report" ? (
                <>
                  <Check className="h-3.5 w-3.5" /> Copied Report
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" /> Copy Markdown
                </>
              )}
            </button>
          </div>
          <pre className="max-h-[340px] overflow-auto whitespace-pre-wrap rounded-xl border border-white/[0.07] bg-[#090C17] p-3.5 font-mono text-[11px] leading-relaxed text-slate-300">
            {study.markdownReport}
          </pre>
        </div>

        {/* 5-Tweet X Data Story Thread */}
        <div className="rounded-2xl border border-white/[0.08] bg-[#0F1322] p-5">
          <div className="mb-3 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Share2 className="h-4 w-4 text-amber-400" />
              <h3 className="text-sm font-bold text-white">
                Shareable 5-Part X Data Story Thread
              </h3>
            </div>
            <button
              onClick={() => copy("thread", study.xThread.join("\n\n---\n\n"))}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/[0.06] px-3 py-1.5 text-xs font-semibold text-white hover:bg-white/[0.12]"
            >
              {copiedKey === "thread" ? (
                <>
                  <Check className="h-3.5 w-3.5 text-sky-400" /> Copied Thread
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" /> Copy All 5 Posts
                </>
              )}
            </button>
          </div>
          <div className="max-h-[340px] space-y-2.5 overflow-y-auto pr-1">
            {study.xThread.map((post, i) => (
              <div
                key={i}
                className="rounded-xl border border-white/[0.07] bg-[#090C17] p-3 text-xs leading-relaxed text-slate-200 whitespace-pre-wrap"
              >
                {post}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
