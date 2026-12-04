import React from "react";
import {
  fetchSolanaLaunchpadCohorts,
  getRecentTraces,
} from "@/lib/coingecko-cohorts";
import { CohortSolApp } from "@/components/CohortSolApp";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const { mode, solanaSlot, pools } = await fetchSolanaLaunchpadCohorts();
  return (
    <CohortSolApp
      initialMode={mode}
      initialSolanaSlot={solanaSlot}
      initialPools={pools}
      initialTraces={getRecentTraces()}
    />
  );
}
