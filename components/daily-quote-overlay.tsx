"use client";

import { useEffect, useState } from "react";

type QuotePayload = {
  quote: string;
  author: string;
};

const fallbackQuote: QuotePayload = {
  quote: "Small progress still counts. Keep showing up for yourself.",
  author: "FitnDeez",
};

function getTodayKey() {
  const now = new Date();
  const year = now.getFullYear();
  const month = `${now.getMonth() + 1}`.padStart(2, "0");
  const day = `${now.getDate()}`.padStart(2, "0");

  return `${year}-${month}-${day}`;
}

export function DailyQuoteOverlay() {
  const [quote, setQuote] = useState<QuotePayload>(fallbackQuote);
  const [visible, setVisible] = useState(false);
  const [fading, setFading] = useState(false);

  useEffect(() => {
    const todayKey = getTodayKey();

    if (window.localStorage.getItem("fitndeez-quote-date") === todayKey) {
      return;
    }

    let cancelled = false;
    setVisible(true);

    async function loadQuote() {
      try {
        const response = await fetch("/api/quote", {
          cache: "no-store",
        });
        const data = (await response.json()) as { quote?: QuotePayload };

        if (!cancelled && data.quote) {
          setQuote(data.quote);
        }
      } catch (error) {
        console.error("Daily quote overlay failed", error);
      }
    }

    const fadeTimer = window.setTimeout(() => {
      if (!cancelled) {
        setFading(true);
      }
    }, 2000);

    const closeTimer = window.setTimeout(() => {
      if (!cancelled) {
        window.localStorage.setItem("fitndeez-quote-date", todayKey);
        setVisible(false);
      }
    }, 2600);

    loadQuote();

    return () => {
      cancelled = true;
      window.clearTimeout(fadeTimer);
      window.clearTimeout(closeTimer);
    };
  }, []);

  if (!visible) {
    return null;
  }

  return (
    <div
      className={`fixed inset-0 z-[100] flex items-center justify-center bg-background/90 px-6 backdrop-blur-md transition-opacity duration-500 ${
        fading ? "opacity-0" : "opacity-100"
      }`}
    >
      <div className="max-w-xl rounded-[2rem] border bg-card/95 p-8 text-center shadow-soft">
        <p className="text-xs uppercase tracking-[0.32em] text-muted-foreground">Today&apos;s quote</p>
        <p className="mt-5 font-display text-2xl leading-tight text-foreground sm:text-3xl">
          &ldquo;{quote.quote}&rdquo;
        </p>
        <p className="mt-4 text-sm text-muted-foreground">{quote.author}</p>
      </div>
    </div>
  );
}
