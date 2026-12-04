import type { SplMintDecodedState } from "./types";

export const SPL_TOKEN_PROGRAM = "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA";
export const SPL_TOKEN_2022_PROGRAM =
  "TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb";

function decodeBase64(b64: string): Uint8Array {
  if (typeof Buffer !== "undefined") {
    return new Uint8Array(Buffer.from(b64, "base64"));
  }
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

function readU32LE(b: Uint8Array, offset: number): number {
  return (
    (b[offset] |
      (b[offset + 1] << 8) |
      (b[offset + 2] << 16) |
      (b[offset + 3] << 24)) >>>
    0
  );
}

function readU64LE(b: Uint8Array, offset: number): bigint {
  const lo = BigInt(readU32LE(b, offset));
  const hi = BigInt(readU32LE(b, offset + 4));
  return (hi << 32n) | lo;
}

/**
 * Pure binary decoder for standard 82-byte SPL Token & Token-2022 Mint accounts:
 * - [0..4]   mintAuthorityOption (u32 LE: 0=None/Renounced, 1=Some/Active)
 * - [4..36]  mintAuthority pubkey
 * - [36..44] supply (u64 LE)
 * - [44]     decimals (u8)
 * - [45]     isInitialized (u8)
 * - [46..50] freezeAuthorityOption (u32 LE: 0=None/Renounced, 1=Some/Active)
 * - [50..82] freezeAuthority pubkey
 */
export function decodeSplMintBytes(
  raw: Uint8Array,
  ownerProgram: string,
  slot = 0
): SplMintDecodedState {
  if (raw.length < 82) {
    throw new Error(`Invalid SPL Mint length: ${raw.length}`);
  }
  const mintAuthorityActive = readU32LE(raw, 0) === 1;
  const supplyRaw = readU64LE(raw, 36);
  const decimals = raw[44];
  const freezeAuthorityActive = readU32LE(raw, 46) === 1;

  const supplyFormatted = Number(supplyRaw) / Math.pow(10, Math.min(decimals, 12));
  const program: SplMintDecodedState["program"] =
    ownerProgram === SPL_TOKEN_2022_PROGRAM
      ? "token-2022"
      : ownerProgram === SPL_TOKEN_PROGRAM
      ? "spl-token"
      : "unknown";

  let safetyTier: SplMintDecodedState["safetyTier"] = "renounced";
  if (mintAuthorityActive && freezeAuthorityActive) safetyTier = "dual-risk";
  else if (mintAuthorityActive) safetyTier = "mint-risk";
  else if (freezeAuthorityActive) safetyTier = "freeze-risk";

  return {
    verified: true,
    slot,
    program,
    mintAuthorityActive,
    freezeAuthorityActive,
    decimals,
    supplyFormatted,
    safetyTier,
  };
}

/**
 * Batch-decodes up to 200+ Solana SPL Token / Token-2022 mint accounts directly
 * from Solana Mainnet RPC in chunks of 90.
 */
export async function decodeSplMintsBatch(
  mintAddresses: string[],
  rpcUrl = process.env.SOLANA_RPC_URL || "https://api.mainnet-beta.solana.com"
): Promise<{ slot: number; decoded: Record<string, SplMintDecodedState> }> {
  const unique = Array.from(new Set(mintAddresses.filter(Boolean)));
  const decoded: Record<string, SplMintDecodedState> = {};
  let latestSlot = 0;

  const CHUNK = 50;
  const maxMints = Math.min(unique.length, 200);
  for (let i = 0; i < maxMints; i += CHUNK) {
    const batch = unique.slice(i, i + CHUNK);
    let json: {
      result?: {
        context?: { slot?: number };
        value?: Array<{ owner: string; data: [string, string] } | null>;
      };
    } | null = null;

    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const res = await fetch(rpcUrl, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            jsonrpc: "2.0",
            id: 1,
            method: "getMultipleAccounts",
            params: [batch, { encoding: "base64" }],
          }),
          signal: AbortSignal.timeout(15_000),
        });
        if (res.ok) {
          json = await res.json();
          if (json?.result?.value) break;
        }
      } catch {
        // retry after short backoff
      }
      await new Promise((r) => setTimeout(r, 350));
    }
    if (!json?.result?.value) continue;
    const slot = json.result?.context?.slot ?? 0;
    if (slot > latestSlot) latestSlot = slot;
    const values = json.result?.value ?? [];

    batch.forEach((mint, idx) => {
      const acc = values[idx];
      if (!acc?.data?.[0]) return;
      try {
        decoded[mint] = decodeSplMintBytes(
          decodeBase64(acc.data[0]),
          acc.owner,
          slot
        );
      } catch {
        // skip non-mint accounts
      }
    });
    if (i + CHUNK < maxMints) {
      await new Promise((r) => setTimeout(r, 250));
    }
  }

  return { slot: latestSlot, decoded };
}
