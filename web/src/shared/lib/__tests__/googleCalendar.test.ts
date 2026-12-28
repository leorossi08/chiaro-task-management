import { expect, test } from "vitest";
import { googleCalendarUrl } from "../googleCalendar";

const params = (url: string) => new URL(url).searchParams;

test("a deadline with a time becomes a 30 minute event, in UTC", () => {
  const query = params(googleCalendarUrl("Ler & revisar #1", "2026-12-31T18:00:00.000Z"));
  expect(query.get("action")).toBe("TEMPLATE");
  expect(query.get("text")).toBe("Ler & revisar #1");
  expect(query.get("dates")).toBe("20261231T180000Z/20261231T183000Z");
});

test("a deadline without a time becomes an all-day event on the local date", () => {
  const due = new Date(2026, 11, 31, 23, 59).toISOString();
  expect(params(googleCalendarUrl("Fim do ano", due)).get("dates")).toBe("20261231/20270101");
});
