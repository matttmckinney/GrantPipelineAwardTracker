import type { Metadata } from "next";
import localFont from "next/font/local";
import { Header } from "@/components/Chrome";
import "./globals.css";

// Self-hosted (OFL) variable fonts, so builds never depend on fetching Google Fonts.
const body = localFont({ src: "./fonts/inter-latin-wght-normal.woff2", weight: "100 900", display: "swap" });
const head = localFont({ src: "./fonts/sora-latin-wght-normal.woff2", weight: "100 800", variable: "--font-head", display: "swap" });
const mono = localFont({ src: "./fonts/jetbrains-mono-latin-wght-normal.woff2", weight: "100 800", variable: "--font-mono", display: "swap" });

export const metadata: Metadata = {
  title: { default: "Grant Pipeline and Award Tracker | Head Start Solutions", template: "%s | Grant Pipeline" },
  description:
    "Decide which grants are worth chasing, plan every application backward from its deadline, and never miss a report on the awards you win.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={`${head.variable} ${mono.variable}`}>
      <body className={body.className}>
        <Header />
        <main>{children}</main>
      </body>
    </html>
  );
}
