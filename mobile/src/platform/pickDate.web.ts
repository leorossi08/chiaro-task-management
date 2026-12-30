/** Only for the browser preview used in development. */
export async function pickDate(mode: "date" | "time", value: Date): Promise<Date | null> {
  const pad = (n: number) => String(n).padStart(2, "0");
  const day = `${value.getFullYear()}-${pad(value.getMonth() + 1)}-${pad(value.getDate())}`;
  const hour = `${pad(value.getHours())}:${pad(value.getMinutes())}`;
  const typed = window.prompt(mode, mode === "date" ? day : hour);
  if (!typed) return null;
  const picked = new Date(mode === "date" ? `${typed}T12:00` : `${day}T${typed}`);
  return Number.isNaN(picked.getTime()) ? null : picked;
}
