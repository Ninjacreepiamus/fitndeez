"use client";

import { SessionProvider } from "next-auth/react";
import { ThemeProvider } from "next-themes";

import { DailyQuoteOverlay } from "@/components/daily-quote-overlay";

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <SessionProvider>
      <ThemeProvider attribute="class" defaultTheme="system" enableSystem disableTransitionOnChange>
        {children}
        <DailyQuoteOverlay />
      </ThemeProvider>
    </SessionProvider>
  );
}
