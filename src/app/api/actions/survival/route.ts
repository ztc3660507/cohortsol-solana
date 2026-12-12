import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import {
  Connection,
  PublicKey,
  Transaction,
  TransactionInstruction,
} from "@solana/web3.js";
import { fetchSolanaLaunchpadCohorts } from "@/lib/coingecko-cohorts";
import { buildSurvivalStudy } from "@/lib/survival-math";

export const dynamic = "force-dynamic";

const MEMO_PROGRAM_ID = new PublicKey(
  "MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr"
);

const HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET,POST,OPTIONS",
  "Access-Control-Allow-Headers":
    "Content-Type, Authorization, X-Accept-Action-Version, X-Accept-Blockchain-Ids",
  "X-Action-Version": "2.2.1",
  "X-Blockchain-Ids": "solana:5eykt4UsFv8P8NJdTREpY1vzqKqZKvdp",
};

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: HEADERS });
}

export async function GET(req: NextRequest) {
  try {
    const sp = req.nextUrl.searchParams;
    const minLiq = Math.max(1000, Number(sp.get("minLiq") || 10000));
    const minVol = Math.max(0, Number(sp.get("minVol") || 5000));
    const { mode, capturedAt, solanaSlot, pools } = await fetchSolanaLaunchpadCohorts();
    const study = buildSurvivalStudy({
      mode,
      capturedAt,
      solanaSlot,
      pools,
      minLiquidityUsd: minLiq,
      minVolume24hUsd: minVol,
    });

    const origin = req.nextUrl.origin;
    return NextResponse.json(
      {
        type: "action",
        icon: `${origin}/icon.svg`,
        title: `CohortSol ${mode === "live" ? "Live Study" : "Snapshot Replay"}: ${study.globalSurvivalPct.toFixed(1)}% Solana Launchpad Survival`,
        description: `${study.headlineInsight} Data by CoinGecko API + Solana Mainnet RPC.`,
        label: "Cite & Timestamp Study On-Chain (0-SOL Memo)",
        links: {
          actions: [
            {
              label: "Attest CohortSol Research Hash (SPL Memo)",
              href: `/api/actions/survival?minLiq=${minLiq}&minVol=${minVol}`,
            },
          ],
        },
      },
      { headers: HEADERS }
    );
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Blink GET failed" },
      { status: 500, headers: HEADERS }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as { account?: string };
    if (!body?.account) {
      return NextResponse.json(
        { error: "Missing signer account pubkey" },
        { status: 400, headers: HEADERS }
      );
    }

    const signer = new PublicKey(body.account);
    const sp = req.nextUrl.searchParams;
    const minLiq = Math.max(1000, Number(sp.get("minLiq") || 10000));
    const minVol = Math.max(0, Number(sp.get("minVol") || 5000));
    const { mode, capturedAt, solanaSlot, pools } = await fetchSolanaLaunchpadCohorts();
    const study = buildSurvivalStudy({
      mode,
      capturedAt,
      solanaSlot,
      pools,
      minLiquidityUsd: minLiq,
      minVolume24hUsd: minVol,
    });

    const digest = crypto
      .createHash("sha256")
      .update(
        JSON.stringify({
          slot: solanaSlot,
          n: study.totalPoolsAnalyzed,
          minLiq,
          minVol,
          leader: study.leader?.meta.id,
          globalSurv: Number(study.globalSurvivalPct.toFixed(2)),
        })
      )
      .digest("hex")
      .slice(0, 16);

    const memoText = `CohortSol|slot=${solanaSlot}|n=${study.totalPoolsAnalyzed}|alive=${study.globalSurvivalPct.toFixed(
      1
    )}%|top=${study.leader?.meta.id}:${study.leader?.overallSurvivalPct.toFixed(
      1
    )}%|sha=${digest}`;

    const connection = new Connection(
      process.env.SOLANA_RPC_URL || "https://api.mainnet-beta.solana.com",
      "confirmed"
    );
    const { blockhash } = await connection.getLatestBlockhash("confirmed");

    const tx = new Transaction({
      feePayer: signer,
      recentBlockhash: blockhash,
    }).add(
      new TransactionInstruction({
        programId: MEMO_PROGRAM_ID,
        keys: [{ pubkey: signer, isSigner: true, isWritable: false }],
        data: Buffer.from(memoText, "utf8"),
      })
    );

    const serialized = tx
      .serialize({ requireAllSignatures: false, verifySignatures: false })
      .toString("base64");

    return NextResponse.json(
      {
        type: "transaction",
        transaction: serialized,
        message: `Timestamp CohortSol launchpad survival study on Solana (${memoText}).`,
        memoText,
        studyHash: digest,
      },
      { headers: HEADERS }
    );
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Blink POST failed" },
      { status: 400, headers: HEADERS }
    );
  }
}
