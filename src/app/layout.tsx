import type { Metadata } from "next";
import { JetBrains_Mono, Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";

const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-jakarta",
  display: "swap",
});

const jetbrains = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-jetbrains",
  display: "swap",
});

export const metadata: Metadata = {
  title: "CohortSol — Solana Launchpad Survival & Liquidity Decay Observatory",
  description:
    "Live Kaplan-Meier survival study across Solana launchpads (PumpSwap, Meteora DAMM v2, Raydium LaunchLab, Bags.fm, LetsBonk) with Solana Mainnet SPL Mint binary decoding and embeddable media charts. Data by CoinGecko API.",
  icons: { icon: "/icon.svg" },
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={`${jakarta.variable} ${jetbrains.variable}`}>
      <body className="min-h-screen bg-[#090C17] font-sans text-slate-50 antialiased selection:bg-violet-500/30">
        {children}
      </body>
    </html>
  );
}
