import { describe, expect, it } from "vitest";
import snapshotData from "@/data/cohort-snapshot.json";
import { renderEmbedSurvivalSvg } from "../embed-svg";
import {
  decodeSplMintBytes,
  SPL_TOKEN_2022_PROGRAM,
  SPL_TOKEN_PROGRAM,
} from "../spl-mint-decoder";
import {
  buildSurvivalStudy,
  computeKaplanMeierCurve,
  isPoolAlive,
} from "../survival-math";
import type { CohortPoolRecord } from "../types";

function makePool(
  overrides: Partial<CohortPoolRecord> = {}
): CohortPoolRecord {
  return {
    poolAddress: "Pool111",
    launchpadId: "pumpswap",
    name: "ALPHA / SOL",
    baseSymbol: "ALPHA",
    baseMint: "Mint111",
    quoteSymbol: "SOL",
    createdAt: new Date().toISOString(),
    ageHours: 12,
    priceUsd: 0.01,
    priceChange24hPct: 5,
    reserveUsd: 25_000,
    volume24hUsd: 15_000,
    fdvUsd: 100_000,
    txns24h: 200,
    buys24h: 110,
    sells24h: 90,
    uniqueTraders24h: 85,
    gtScore: 68,
    top10HolderPct: 24,
    mintState: {
      verified: true,
      slot: 477_280_000,
      program: "spl-token",
      mintAuthorityActive: false,
      freezeAuthorityActive: false,
      decimals: 6,
      supplyFormatted: 1_000_000_000,
      safetyTier: "renounced",
    },
    ...overrides,
  };
}

describe("Kaplan-Meier Launchpad Survival Engine", () => {
  it("computes exact nonparametric Kaplan-Meier step probabilities with right-censoring", () => {
    // n=4:
    // t=2h failed -> 1 - 1/4 = 0.75 (75%)
    // t=5h alive (censored)
    // t=10h failed -> n_at_risk=2, d=1 -> 0.75 * (1 - 1/2) = 0.375 (37.5%)
    // t=48h alive (censored)
    const pools = [
      makePool({ ageHours: 2, reserveUsd: 500, volume24hUsd: 100 }),
      makePool({ ageHours: 5, reserveUsd: 30_000, volume24hUsd: 20_000 }),
      makePool({ ageHours: 10, reserveUsd: 2_000, volume24hUsd: 100 }),
      makePool({ ageHours: 48, reserveUsd: 40_000, volume24hUsd: 50_000 }),
    ];

    const { curve, medianHalfLifeHours } = computeKaplanMeierCurve(
      pools,
      10_000,
      5_000
    );

    const s1h = curve.find((p) => p.horizonHours === 1)!.survivalRatePct;
    const s3h = curve.find((p) => p.horizonHours === 3)!.survivalRatePct;
    const s12h = curve.find((p) => p.horizonHours === 12)!.survivalRatePct;
    const s24h = curve.find((p) => p.horizonHours === 24)!.survivalRatePct;

    expect(s1h).toBeCloseTo(100, 6);
    expect(s3h).toBeCloseTo(75, 6);
    expect(s12h).toBeCloseTo(37.5, 6);
    expect(s24h).toBeCloseTo(37.5, 6);
    expect(medianHalfLifeHours).toBe(10);
  });

  it("enforces monotonically non-increasing Kaplan-Meier curve within [0, 100]", () => {
    const pools = Array.from({ length: 30 }, (_, i) =>
      makePool({
        ageHours: (i + 1) * 3,
        reserveUsd: i % 3 === 0 ? 500 : 25_000,
        volume24hUsd: i % 3 === 0 ? 100 : 12_000,
      })
    );
    const { curve } = computeKaplanMeierCurve(pools, 10_000, 5_000);
    for (let i = 1; i < curve.length; i++) {
      expect(curve[i].survivalRatePct).toBeLessThanOrEqual(
        curve[i - 1].survivalRatePct + 1e-9
      );
      expect(curve[i].survivalRatePct).toBeGreaterThanOrEqual(0);
      expect(curve[i].survivalRatePct).toBeLessThanOrEqual(100);
    }
  });

  it("applies dual liquidity + volume threshold strictly", () => {
    expect(isPoolAlive({ reserveUsd: 10_000, volume24hUsd: 5_000 }, 10_000, 5_000)).toBe(true);
    expect(isPoolAlive({ reserveUsd: 50_000, volume24hUsd: 200 }, 10_000, 5_000)).toBe(false);
    expect(isPoolAlive({ reserveUsd: 5_000, volume24hUsd: 50_000 }, 10_000, 5_000)).toBe(false);
  });

  it("ranks launchpads accurately and generates dynamic Markdown report and 5-tweet X thread", () => {
    const pools = [
      makePool({ launchpadId: "pumpswap", reserveUsd: 50_000, volume24hUsd: 40_000 }),
      makePool({ launchpadId: "pumpswap", reserveUsd: 30_000, volume24hUsd: 25_000 }),
      makePool({ launchpadId: "raydium-launchlab", reserveUsd: 1_000, volume24hUsd: 200 }),
      makePool({ launchpadId: "letsbonk-fun", reserveUsd: 500, volume24hUsd: 50 }),
    ];

    const study = buildSurvivalStudy({
      mode: "live",
      solanaSlot: 477_281_834,
      pools,
      minLiquidityUsd: 10_000,
      minVolume24hUsd: 5_000,
    });

    expect(study.leader?.meta.id).toBe("pumpswap");
    expect(study.leader?.overallSurvivalPct).toBe(100);
    expect(study.globalSurvivalPct).toBe(50);
    expect(study.headlineInsight).toContain("live Solana launchpad pools");
    expect(study.markdownReport).toContain("CoinGecko Analyst API");
    const date = study.generatedAt.slice(0, 10);
    expect(study.markdownReport).toContain(`(${date})`);
    expect(study.xThread).toHaveLength(5);
    expect(study.xThread[0]).toContain(`live Kaplan-Meier survival study (${date})`);
  });

  it("dates replay exports to the snapshot and describes observations without causal claims", () => {
    const { capturedAt, solanaSlot } = snapshotData;
    const study = buildSurvivalStudy({
      mode: "snapshot-replay",
      capturedAt,
      solanaSlot,
      pools: [makePool(), makePool({ reserveUsd: 500 })],
    });
    const replayLabel = `Snapshot Replay (${capturedAt.slice(0, 10)})`;

    for (const output of [study.headlineInsight, study.markdownReport, study.xThread.join("\n")]) {
      expect(output).toContain(replayLabel);
      expect(output).not.toMatch(/\blive\b|\bproving\b|governs token durability/i);
    }
    expect(study.markdownReport).toMatch(/Cross-sectional Kaplan-Meier approximation.*left-censored.*right-censored/);

    const svg = renderEmbedSurvivalSvg(study);
    expect(svg).toContain("SNAPSHOT REPLAY · CohortSol");
    expect(svg).toContain(`Captured ${capturedAt.slice(0, 10)}`);
    expect(svg).toContain("Data by CoinGecko API");
    expect(svg).not.toMatch(/\blive\b/i);
  });

  it("labels an undated replay without substituting the report generation date", () => {
    const study = buildSurvivalStudy({
      mode: "snapshot-replay",
      solanaSlot: 0,
      pools: [],
    });

    expect(study.markdownReport).toContain("Snapshot Replay");
    expect(study.markdownReport).not.toContain(study.generatedAt.slice(0, 10));
  });
});

describe("Solana Mainnet SPL Token & Token-2022 Binary Mint Decoder", () => {
  it("decodes renounced SPL Token mint (mintAuthority=0, freezeAuthority=0)", () => {
    const buf = new Uint8Array(82);
    const dv = new DataView(buf.buffer);
    dv.setUint32(0, 0, true); // mint revoked
    dv.setBigUint64(36, 1_000_000_000_000_000n, true); // 1e15 raw -> 1B at 6 dec
    buf[44] = 6;
    buf[45] = 1;
    dv.setUint32(46, 0, true); // freeze revoked

    const d = decodeSplMintBytes(buf, SPL_TOKEN_PROGRAM, 477_281_834);
    expect(d.program).toBe("spl-token");
    expect(d.mintAuthorityActive).toBe(false);
    expect(d.freezeAuthorityActive).toBe(false);
    expect(d.supplyFormatted).toBeCloseTo(1_000_000_000, 0);
    expect(d.safetyTier).toBe("renounced");
  });

  it("classifies dual-risk Token-2022 mint accurately", () => {
    const buf = new Uint8Array(170);
    const dv = new DataView(buf.buffer);
    dv.setUint32(0, 1, true); // active mint authority
    dv.setBigUint64(36, 500_000_000n, true);
    buf[44] = 6;
    dv.setUint32(46, 1, true); // active freeze authority

    const d = decodeSplMintBytes(buf, SPL_TOKEN_2022_PROGRAM, 477_281_834);
    expect(d.program).toBe("token-2022");
    expect(d.mintAuthorityActive).toBe(true);
    expect(d.freezeAuthorityActive).toBe(true);
    expect(d.safetyTier).toBe("dual-risk");
  });
});

describe("Live Embeddable SVG Media Renderer", () => {
  it("renders valid dark and light SVG charts with CoinGecko API attribution", () => {
    const study = buildSurvivalStudy({
      mode: "live",
      solanaSlot: 477_281_834,
      pools: [
        makePool({ launchpadId: "pumpswap" }),
        makePool({ launchpadId: "meteora-damm-v2", reserveUsd: 200 }),
      ],
    });
    const darkSvg = renderEmbedSurvivalSvg(study, "dark");
    const lightSvg = renderEmbedSurvivalSvg(study, "light");

    expect(darkSvg).toContain("<svg");
    expect(darkSvg).toContain("LIVE · CohortSol");
    expect(darkSvg).toContain("2 live pools");
    expect(darkSvg).toContain("Data by CoinGecko API");
    expect(darkSvg).toContain("#0A0D18");
    expect(lightSvg).toContain("#FFFFFF");
  });
});
