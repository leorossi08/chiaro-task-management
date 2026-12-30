/** A stroke keeps its place in this list. New inks go at the end. The colors follow the theme. */
export const INKS = [
  { name: "main", color: "fg" },
  { name: "blue", color: "doing" },
  { name: "red", color: "danger" },
  { name: "green", color: "done" },
] as const;

export const WIDTHS = [
  { name: "thin", width: 2 },
  { name: "medium", width: 3.5 },
  { name: "thick", width: 6 },
] as const;
