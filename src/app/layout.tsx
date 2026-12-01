import type { Metadata } from "next";
import { Inter, JetBrains_Mono } from "next/font/google";
import "./globals.css";
import { GrowthMetricsProvider } from "@/components/providers/GrowthMetricsProvider";
import { AppShell } from "@/components/layout/AppShell";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-jetbrains-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: "GrowthMetrics – Marketing Attribution, Experimentation & Revenue Intelligence",
  description:
    "Enterprise B2B SaaS quantitative marketing analytics platform covering multi-touch attribution, funnel conversion, CAC/ROI unit economics, cohort retention, and A/B experimentation.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${inter.variable} ${jetbrainsMono.variable}`}>
      <body className="font-sans">
        <GrowthMetricsProvider>
          <AppShell>{children}</AppShell>
        </GrowthMetricsProvider>
      </body>
    </html>
  );
}
