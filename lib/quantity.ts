const spelledNumbers: Record<string, number> = {
  a: 1,
  an: 1,
  one: 1,
  two: 2,
  three: 3,
  four: 4,
  five: 5,
  six: 6,
  seven: 7,
  eight: 8,
  nine: 9,
  ten: 10,
  half: 0.5,
  quarter: 0.25,
};

const gramMap: Record<string, number> = {
  g: 1,
  gram: 1,
  grams: 1,
  oz: 28.35,
  ounce: 28.35,
  ounces: 28.35,
  lb: 453.59,
  lbs: 453.59,
  pound: 453.59,
  pounds: 453.59,
  kg: 1000,
  cup: 240,
  cups: 240,
  tbsp: 15,
  tablespoon: 15,
  tablespoons: 15,
  tsp: 5,
  teaspoon: 5,
  teaspoons: 5,
  slice: 30,
  slices: 30,
  piece: 50,
  pieces: 50,
  serving: 100,
  servings: 100,
  bowl: 350,
  bowls: 350,
  plate: 400,
  plates: 400,
  handful: 28,
  handfuls: 28,
};

function parseAmount(amount: string) {
  const normalized = amount.trim().toLowerCase();
  const fractionMatch = normalized.match(/(\d+)\s*\/\s*(\d+)/);

  if (fractionMatch) {
    return Number(fractionMatch[1]) / Number(fractionMatch[2]);
  }

  if (/^\d+(\.\d+)?$/.test(normalized)) {
    return Number(normalized);
  }

  return spelledNumbers[normalized] ?? NaN;
}

export function estimateGrams(quantity: string) {
  const normalized = quantity.toLowerCase().replace(/approximately|about|around/g, "").trim();
  const tokens = normalized.split(/\s+/).filter(Boolean);

  if (tokens.length === 0) {
    return 100;
  }

  const amount = parseAmount(tokens[0]);
  const maybeUnit = tokens[1] ?? "serving";
  const unitWeight = gramMap[maybeUnit] ?? gramMap.serving;

  if (!Number.isNaN(amount)) {
    return Math.max(amount * unitWeight, 20);
  }

  return gramMap[tokens[0]] ?? 100;
}
