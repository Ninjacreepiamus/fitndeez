import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function round(value: number, precision = 1) {
  const factor = 10 ** precision;
  return Math.round(value * factor) / factor;
}

export function formatMacro(value: number) {
  return `${round(value, 0)}g`;
}

export function formatCalories(value: number) {
  return `${round(value, 0)} Calories`;
}

export function formatWeight(value: number) {
  return `${round(value, 1)} lb`;
}
