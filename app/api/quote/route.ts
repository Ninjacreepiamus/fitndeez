import { NextResponse } from "next/server";

const fallbackQuote = {
  quote: "Small progress still counts. Keep showing up for yourself.",
  author: "FitnDeez",
};

export async function GET() {
  const apiKey = process.env.API_NINJAS_API_KEY;

  if (!apiKey) {
    return NextResponse.json({ quote: fallbackQuote });
  }

  try {
    const response = await fetch("https://api.api-ninjas.com/v2/quoteoftheday", {
      headers: {
        "X-Api-Key": apiKey,
      },
      next: {
        revalidate: 60 * 60 * 12,
      },
    });

    if (!response.ok) {
      throw new Error(`Quote API returned ${response.status}`);
    }

    const data = (await response.json()) as
      | { quote?: string; author?: string }
      | Array<{ quote?: string; author?: string }>;

    const payload = Array.isArray(data) ? data[0] : data;

    return NextResponse.json({
      quote: {
        quote: payload?.quote || fallbackQuote.quote,
        author: payload?.author || fallbackQuote.author,
      },
    });
  } catch (error) {
    console.error("Quote fetch failed", error);

    return NextResponse.json({ quote: fallbackQuote });
  }
}
