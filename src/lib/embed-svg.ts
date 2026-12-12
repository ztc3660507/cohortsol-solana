import type { SurvivalStudyResult } from "./types";

function esc(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/**
 * Generates a standalone, publication-ready SVG Kaplan-Meier Survival Chart
 * designed for 1-line embedding in Substack, Ghost, Mirror, Notion, and GitHub Markdown.
 */
export function renderEmbedSurvivalSvg(
  study: SurvivalStudyResult,
  theme: "dark" | "light" = "dark"
): string {
  const isDark = theme === "dark";
  const isReplay = study.mode === "snapshot-replay";
  const badge = isReplay ? "SNAPSHOT REPLAY" : "LIVE";
  const poolLabel = isReplay ? "pools" : "live pools";
  const captureLabel = isReplay && study.capturedAt
    ? ` · Captured ${esc(study.capturedAt.slice(0, 10))}`
    : "";
  const bg = isDark ? "#0A0D18" : "#FFFFFF";
  const cardBorder = isDark ? "#1E293B" : "#E2E8F0";
  const textPrimary = isDark ? "#F8FAFC" : "#0F172A";
  const textMuted = isDark ? "#94A3B8" : "#475569";
  const grid = isDark ? "rgba(148,163,184,0.12)" : "rgba(15,23,42,0.08)";

  const W = 840;
  const H = 430;
  const pad = { top: 88, right: 32, bottom: 72, left: 56 };
  const plotW = W - pad.left - pad.right;
  const plotH = H - pad.top - pad.bottom;

  const horizons = study.cohorts[0]?.kmCurve ?? [];
  const toX = (i: number) =>
    pad.left + (horizons.length > 1 ? (i / (horizons.length - 1)) * plotW : 0);
  const toY = (pct: number) => pad.top + ((100 - pct) / 100) * plotH;

  const gridLines = [100, 75, 50, 25, 0]
    .map((pct) => {
      const y = toY(pct).toFixed(1);
      return `<line x1="${pad.left}" x2="${pad.left + plotW}" y1="${y}" y2="${y}" stroke="${grid}" stroke-width="1"/>
      <text x="${pad.left - 10}" y="${Number(y) + 4}" text-anchor="end" fill="${textMuted}" font-size="11" font-family="ui-monospace, monospace">${pct}%</text>`;
    })
    .join("\n");

  const xLabels = horizons
    .map((h, i) => {
      const x = toX(i).toFixed(1);
      return `<text x="${x}" y="${pad.top + plotH + 22}" text-anchor="middle" fill="${textMuted}" font-size="11" font-family="ui-monospace, monospace">${esc(h.label)}</text>`;
    })
    .join("\n");

  const curves = study.cohorts
    .map((c) => {
      // Kaplan-Meier step path
      const segs: string[] = [];
      c.kmCurve.forEach((pt, i) => {
        const x = toX(i);
        const y = toY(pt.survivalRatePct);
        if (i === 0) {
          segs.push(`M${x.toFixed(1)},${y.toFixed(1)}`);
        } else {
          const prevY = toY(c.kmCurve[i - 1].survivalRatePct);
          segs.push(`L${x.toFixed(1)},${prevY.toFixed(1)} L${x.toFixed(1)},${y.toFixed(1)}`);
        }
      });
      const lastPt = c.kmCurve[c.kmCurve.length - 1];
      const lx = toX(c.kmCurve.length - 1);
      const ly = toY(lastPt?.survivalRatePct ?? 0);
      return `<path d="${segs.join(" ")}" fill="none" stroke="${c.meta.color}" stroke-width="2.6" stroke-linejoin="round"/>
      <circle cx="${lx.toFixed(1)}" cy="${ly.toFixed(1)}" r="3.5" fill="${c.meta.color}"/>`;
    })
    .join("\n");

  const legend = study.cohorts
    .map((c, i) => {
      const x = pad.left + i * 155;
      const y = H - 22;
      return `<g transform="translate(${x}, ${y})">
        <rect x="0" y="-9" width="10" height="10" rx="2" fill="${c.meta.color}"/>
        <text x="15" y="0" fill="${textPrimary}" font-size="11" font-weight="600" font-family="system-ui, sans-serif">${esc(c.meta.shortLabel)} ${c.overallSurvivalPct.toFixed(0)}%</text>
      </g>`;
    })
    .join("\n");

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
  <rect width="${W}" height="${H}" rx="14" fill="${bg}" stroke="${cardBorder}" stroke-width="1.5"/>
  <text x="${pad.left}" y="34" fill="${textPrimary}" font-size="17" font-weight="700" font-family="system-ui, -apple-system, sans-serif">Solana Launchpad Liquidity Survival Curves (Kaplan-Meier)</text>
  <text x="${pad.left}" y="56" fill="${textMuted}" font-size="12" font-family="system-ui, sans-serif">${study.totalPoolsAnalyzed} ${poolLabel}${captureLabel} · Survival threshold: ≥$${(study.minLiquidityUsd / 1000).toFixed(0)}K TVL &amp; ≥$${(study.minVolume24hUsd / 1000).toFixed(0)}K 24h vol · Slot #${study.solanaSlot.toLocaleString()}</text>
  <text x="${W - pad.right}" y="34" text-anchor="end" fill="#38BDF8" font-size="11" font-weight="600" font-family="ui-monospace, monospace">${badge} · CohortSol</text>
  <text x="${W - pad.right}" y="54" text-anchor="end" fill="${textMuted}" font-size="10" font-family="ui-monospace, monospace">Data by CoinGecko API</text>
  ${gridLines}
  ${xLabels}
  ${curves}
  ${legend}
</svg>`;
}
