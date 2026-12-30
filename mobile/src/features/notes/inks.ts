import type { Colors } from "@/ui/theme";

/** A stroke keeps its place in this list. New inks go at the end. */
export const INKS = [
  { name: "main", color: "fg" },
  { name: "blue", color: "doing" },
  { name: "red", color: "danger" },
  { name: "green", color: "done" },
] as const satisfies { name: string; color: keyof Colors }[];

export const WIDTHS = [
  { name: "thin", width: 2 },
  { name: "medium", width: 3.5 },
  { name: "thick", width: 6 },
] as const;
