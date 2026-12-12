import React from "react";
import {
  fetchSolanaLaunchpadCohorts,
  getRecentTraces,
} from "@/lib/coingecko-cohorts";
import { CohortSolApp } from "@/components/CohortSolApp";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const { mode, capturedAt, solanaSlot, pools } = await fetchSolanaLaunchpadCohorts();
  return (
    <CohortSolApp
      initialMode={mode}
      initialCapturedAt={capturedAt}
      initialSolanaSlot={solanaSlot}
      initialPools={pools}
      initialTraces={getRecentTraces()}
    />
  );
}
