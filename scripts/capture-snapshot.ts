import fs from "node:fs";
import path from "node:path";

const envPath = path.resolve(process.cwd(), ".env");
if (fs.existsSync(envPath)) {
  for (const line of fs.readFileSync(envPath, "utf8").split(/\r?\n/)) {
    const t = line.trim();
    if (!t || t.startsWith("#") || !t.includes("=")) continue;
    const idx = t.indexOf("=");
    const k = t.slice(0, idx).trim();
    const v = t.slice(idx + 1).trim();
    if (!process.env[k]) process.env[k] = v;
  }
}

async function main() {
  const outPath = path.resolve(process.cwd(), "src/data/cohort-snapshot.json");
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  if (!fs.existsSync(outPath)) {
    fs.writeFileSync(outPath, JSON.stringify({ solanaSlot: 0, pools: [] }));
  }

  const { fetchSolanaLaunchpadCohorts } = await import(
    "../src/lib/coingecko-cohorts"
  );
  const { buildSurvivalStudy } = await import("../src/lib/survival-math");

  console.log("Capturing live CoinGecko + Solana Mainnet launchpad cohort snapshot...");
  const { solanaSlot, pools } = await fetchSolanaLaunchpadCohorts();
  const study = buildSurvivalStudy({
    mode: "live",
    solanaSlot,
    pools,
    minLiquidityUsd: 10_000,
    minVolume24hUsd: 5_000,
  });

  console.log(
    `Captured ${pools.length} pools at Solana slot #${solanaSlot} | Global survival: ${study.globalSurvivalPct.toFixed(
      1
    )}% | Renounced mints: ${study.globalRenouncedPct.toFixed(1)}%`
  );
  for (const c of study.cohorts) {
    console.log(
      `  ${c.meta.shortLabel.padEnd(14)} n=${c.sampleSize} alive=${c.aliveCount} (${c.overallSurvivalPct.toFixed(
        1
      )}%) mintRevoked=${c.renouncedMintPct.toFixed(0)}% freezeRevoked=${c.renouncedFreezePct.toFixed(0)}%`
    );
  }

  fs.writeFileSync(
    outPath,
    JSON.stringify(
      { capturedAt: new Date().toISOString(), solanaSlot, pools },
      null,
      2
    )
  );
  console.log(`Saved clean snapshot to ${outPath}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
