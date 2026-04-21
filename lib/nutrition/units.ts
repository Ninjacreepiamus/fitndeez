import { round } from "@/lib/utils";

import type { PortionEstimate, StructuredMealItem } from "@/lib/nutrition/types";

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
  eleven: 11,
  twelve: 12,
  half: 0.5,
  quarter: 0.25,
};

const unitAliases: Record<string, string> = {
  cups: "cup",
  tablespoons: "tbsp",
  tablespoon: "tbsp",
  tbsps: "tbsp",
  teaspoons: "tsp",
  teaspoon: "tsp",
  tsps: "tsp",
  ounces: "oz",
  ounce: "oz",
  lbs: "lb",
  pounds: "lb",
  pound: "lb",
  grams: "gram",
  g: "gram",
  kilograms: "kg",
  kilogram: "kg",
  pieces: "piece",
  slices: "slice",
  ribs: "rib",
  wings: "wing",
  rings: "ring",
  strips: "strip",
  links: "link",
  patties: "patty",
  servings: "serving",
  bowls: "bowl",
  bowl: "bowl",
  scoops: "scoop",
  scoop: "scoop",
  plates: "plate",
  plate: "plate",
  handfuls: "handful",
  handful: "handful",
};

const gramUnits: Record<string, number> = {
  gram: 1,
  oz: 28.35,
  lb: 453.59,
  kg: 1000,
  tbsp: 15,
  tsp: 5,
};

export function normalizeUnit(value?: string | null) {
  if (!value) {
    return "serving";
  }

  const normalized = value.toLowerCase().replace(/[^a-z]/g, "");
  return unitAliases[normalized] ?? normalized ?? "serving";
}

export function parseAmount(value: string | number | null | undefined) {
  if (typeof value === "number" && Number.isFinite(value)) {
    return value;
  }

  const normalized = String(value ?? "")
    .trim()
    .toLowerCase()
    .replace(/(\d+)\s*-\s*(\d+)\/(\d+)/g, "$1 $2/$3")
    .replace(/(\d+)\s+and\s+(\d+)\/(\d+)/g, "$1 $2/$3")
    .replace(/(\d+)\/(\d+)(ths|th)?/g, "$1/$2");

  const mixedFractionMatch = normalized.match(/^(\d+)\s+(\d+)\/(\d+)$/);
  if (mixedFractionMatch) {
    return Number(mixedFractionMatch[1]) + Number(mixedFractionMatch[2]) / Number(mixedFractionMatch[3]);
  }

  const fractionMatch = normalized.match(/^(\d+)\s*\/\s*(\d+)$/);
  if (fractionMatch) {
    return Number(fractionMatch[1]) / Number(fractionMatch[2]);
  }

  if (/^\d+(\.\d+)?$/.test(normalized)) {
    return Number(normalized);
  }

  return spelledNumbers[normalized] ?? NaN;
}

export function parseQuantityText(quantityText: string) {
  const normalized = quantityText
    .toLowerCase()
    .replace(/approximately|approx|about|around|roughly/g, "")
    .replace(/\bof\b/g, "")
    .trim();
  const tokens = normalized.split(/\s+/).filter(Boolean);

  if (tokens.length === 0) {
    return { quantity: 1, unit: "serving" };
  }

  const joinedLead = tokens.slice(0, 2).join(" ");
  const amount = parseAmount(joinedLead);

  if (!Number.isNaN(amount)) {
    const unitToken = tokens[2] ?? tokens[1] ?? "serving";
    return { quantity: amount, unit: normalizeUnit(unitToken) };
  }

  const firstAmount = parseAmount(tokens[0]);

  if (!Number.isNaN(firstAmount)) {
    return {
      quantity: firstAmount,
      unit: normalizeUnit(tokens[1] ?? "serving"),
    };
  }

  return { quantity: 1, unit: normalizeUnit(tokens[0]) };
}

function detectFoodProfile(food: string) {
  const value = food.toLowerCase();

  if (value.includes("baby back rib") || value.includes("pork rib") || value.includes("rib")) {
    return "ribs";
  }

  if (value.includes("wing")) {
    return "wings";
  }

  if (value.includes("onion ring")) {
    return "onion_rings";
  }

  if (value.includes("french fry") || value.includes("fries")) {
    return "fries";
  }

  if (value.includes("pizza")) {
    return "pizza";
  }

  if (value.includes("big mac")) {
    return "burger";
  }

  if (value.includes("mac and cheese") || value.includes("macaroni and cheese")) {
    return "mac_and_cheese";
  }

  if (
    value.includes("pasta") ||
    value.includes("spaghetti") ||
    value.includes("penne") ||
    value.includes("macaroni") ||
    value.includes("noodle") ||
    value.includes("angel hair")
  ) {
    return "pasta";
  }

  if (value.includes("rice")) {
    return "rice";
  }

  if (value.includes("burger") || value.includes("patty")) {
    return "burger";
  }

  return "generic";
}

function cupWeightForProfile(profile: string) {
  switch (profile) {
    case "mac_and_cheese":
      return { grams: 160, min: 130, max: 190, note: "Used prepared macaroni-and-cheese cup weight." };
    case "pasta":
      return { grams: 150, min: 125, max: 180, note: "Used cooked noodle/prepared pasta cup weight." };
    case "rice":
      return { grams: 158, min: 145, max: 175, note: "Used cooked rice cup weight." };
    case "fries":
      return { grams: 125, min: 100, max: 150, note: "Used restaurant-style fries cup weight." };
    default:
      return { grams: 240, min: 190, max: 280, note: "Used generic household cup conversion." };
  }
}

function countUnitWeight(item: StructuredMealItem) {
  const profile = detectFoodProfile(item.normalized_food);
  const largeModifier = item.modifiers.some((modifier) => modifier.toLowerCase() === "large");

  if (item.unit === "rib" || profile === "ribs") {
    return {
      grams: 45,
      min: 35,
      max: 60,
      note: "Estimated about 45g edible meat per baby back rib.",
      flag: "used_per_rib_heuristic",
    };
  }

  if (item.unit === "wing" || profile === "wings") {
    return {
      grams: 38,
      min: 30,
      max: 50,
      note: "Estimated a cooked wing at roughly 38g edible portion.",
      flag: "used_per_wing_heuristic",
    };
  }

  if (item.unit === "ring" || profile === "onion_rings") {
    return {
      grams: largeModifier ? 20 : 16,
      min: largeModifier ? 15 : 12,
      max: largeModifier ? 25 : 22,
      note: `Estimated ${largeModifier ? "large" : "standard"} onion ring weight from fried onion-ring references.`,
      flag: "used_per_ring_heuristic",
    };
  }

  if (item.unit === "slice" && profile === "pizza") {
    return {
      grams: 110,
      min: 90,
      max: 150,
      note: "Estimated one standard pizza slice at about 110g.",
      flag: "used_per_slice_heuristic",
    };
  }

  if (item.unit === "strip") {
    return {
      grams: 45,
      min: 35,
      max: 60,
      note: "Estimated one strip at roughly 45g.",
      flag: "used_per_strip_heuristic",
    };
  }

  if (item.unit === "link") {
    return {
      grams: 75,
      min: 60,
      max: 90,
      note: "Estimated one sausage link at roughly 75g.",
      flag: "used_per_link_heuristic",
    };
  }

  if (item.unit === "patty") {
    return {
      grams: 113,
      min: 90,
      max: 140,
      note: "Estimated one patty at roughly a quarter-pound cooked portion.",
      flag: "used_per_patty_heuristic",
    };
  }

  if (item.unit === "piece") {
    return {
      grams: 50,
      min: 35,
      max: 70,
      note: "Estimated one piece as a moderate restaurant portion.",
      flag: "used_piece_heuristic",
    };
  }

  return null;
}

function servingWeightForProfile(item: StructuredMealItem) {
  const profile = detectFoodProfile(item.normalized_food);
  const modifiers = item.modifiers.map((modifier) => modifier.toLowerCase());
  const input = item.input.toLowerCase();

  if (profile === "fries") {
    if (modifiers.includes("small") || /\bsmall\b/.test(input)) {
      return {
        grams: 71,
        min: 60,
        max: 85,
        note: "Estimated a small fries order at about 71g.",
        flag: "used_small_fries_heuristic",
      };
    }

    if (modifiers.includes("medium") || /\bmedium\b/.test(input)) {
      return {
        grams: 117,
        min: 100,
        max: 130,
        note: "Estimated a medium fries order at about 117g.",
        flag: "used_medium_fries_heuristic",
      };
    }

    if (modifiers.includes("large") || /\blarge\b/.test(input)) {
      return {
        grams: 154,
        min: 135,
        max: 175,
        note: "Estimated a large fries order at about 154g.",
        flag: "used_large_fries_heuristic",
      };
    }
  }

  if (profile === "burger") {
    if (item.normalized_food.includes("big mac")) {
      return {
        grams: 220,
        min: 200,
        max: 235,
        note: "Estimated one Big Mac sandwich at about 220g.",
        flag: "used_big_mac_serving_heuristic",
      };
    }

    return {
      grams: 170,
      min: 145,
      max: 200,
      note: "Estimated one burger serving at about 170g.",
      flag: "used_burger_serving_heuristic",
    };
  }

  return null;
}

export function estimatePortion(item: StructuredMealItem): PortionEstimate {
  const directUnit = gramUnits[item.unit];

  if (directUnit) {
    const grams = Math.max(item.quantity * directUnit, 5);
    return {
      grams: round(grams, 1),
      min_grams: round(grams * 0.97, 1),
      max_grams: round(grams * 1.03, 1),
      assumption: `Used direct ${item.unit}-to-gram conversion.`,
      unit_compatibility: "direct",
      flags: [],
    };
  }

  if (item.unit === "cup") {
    const cupWeight = cupWeightForProfile(detectFoodProfile(item.normalized_food));
    return {
      grams: round(item.quantity * cupWeight.grams, 1),
      min_grams: round(item.quantity * cupWeight.min, 1),
      max_grams: round(item.quantity * cupWeight.max, 1),
      assumption: cupWeight.note,
      unit_compatibility: "converted",
      flags: ["used_cup_conversion"],
    };
  }

  const countWeight = countUnitWeight(item);
  if (countWeight) {
    return {
      grams: round(item.quantity * countWeight.grams, 1),
      min_grams: round(item.quantity * countWeight.min, 1),
      max_grams: round(item.quantity * countWeight.max, 1),
      assumption: countWeight.note,
      unit_compatibility: "heuristic",
      flags: [countWeight.flag],
    };
  }

  const servingWeight = servingWeightForProfile(item);
  if (servingWeight && ["serving", "bowl", "plate", "scoop", "handful"].includes(item.unit)) {
    return {
      grams: round(item.quantity * servingWeight.grams, 1),
      min_grams: round(item.quantity * servingWeight.min, 1),
      max_grams: round(item.quantity * servingWeight.max, 1),
      assumption: servingWeight.note,
      unit_compatibility: "heuristic",
      flags: [servingWeight.flag],
    };
  }

  if (item.estimated_grams_hint && ["serving", "bowl", "plate", "scoop", "handful"].includes(item.unit)) {
    const grams = Math.max(item.estimated_grams_hint, 30);
    return {
      grams: round(grams, 1),
      min_grams: round(grams * 0.8, 1),
      max_grams: round(grams * 1.2, 1),
      assumption: "Used the parser's conservative gram estimate for a vague serving-based portion.",
      unit_compatibility: "heuristic",
      flags: ["used_model_gram_hint"],
    };
  }

  return {
    grams: round(Math.max(item.quantity * 100, 30), 1),
    min_grams: round(Math.max(item.quantity * 75, 20), 1),
    max_grams: round(Math.max(item.quantity * 130, 40), 1),
    assumption: "Used a conservative generic serving estimate because the unit was ambiguous.",
    unit_compatibility: "heuristic",
    flags: ["used_generic_serving_heuristic"],
  };
}

export function estimateGrams(quantityText: string) {
  const { quantity, unit } = parseQuantityText(quantityText);
  if (gramUnits[unit]) {
    return Math.max(quantity * gramUnits[unit], 5);
  }

  if (unit === "cup") {
    return Math.max(quantity * 240, 30);
  }

  return Math.max(quantity * 100, 30);
}
