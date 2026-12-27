import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatMoney(
  value: number | string | { toString(): string } | null | undefined,
  currency = "Br."
): string {
  const num = Number(value ?? 0);
  const formatted = num.toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return `${currency} ${formatted}`;
}

export function formatInt(value: number | null | undefined): string {
  return Math.round(Number(value ?? 0)).toLocaleString("en-US");
}

export function formatSequence(value: number | string, padding = 5): string {
  return String(Math.round(Number(value))).padStart(padding, "0");
}
