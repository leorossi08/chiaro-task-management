import { describe, expect, it } from "vitest";
import { buildCalendarIcs, calendarFileName } from "../calendarIcs";

describe("calendarIcs", () => {
  it("builds a timed VEVENT with VALARM reminders and RRULE", () => {
    const ics = buildCalendarIcs({
      title: "Reunião; equipe, sprint",
      description: "Linha 1\nLinha 2",
      dueAt: new Date(2027, 0, 15, 14, 30, 0).toISOString(),
      reminders: [0, 30, 120, 1440],
      repeat: "weekly:1,3",
      uid: "test-1@chiaro.app",
      now: new Date("2027-01-01T12:00:00Z"),
    });

    expect(ics).toContain("BEGIN:VCALENDAR\r\n");
    expect(ics).toContain("SUMMARY:Reunião\\; equipe\\, sprint\r\n");
    expect(ics).toContain("DESCRIPTION:Linha 1\\nLinha 2\r\n");
    expect(ics).toContain("RRULE:FREQ=WEEKLY;BYDAY=MO,WE\r\n");
    expect(ics).toContain("TRIGGER:PT0S\r\n");
    expect(ics).toContain("TRIGGER:-PT30M\r\n");
    expect(ics).toContain("TRIGGER:-PT2H\r\n");
    expect(ics).toContain("TRIGGER:-P1D\r\n");
    expect(ics).toContain("END:VCALENDAR\r\n");
  });

  it("builds an all-day event when due time is 23:59", () => {
    const ics = buildCalendarIcs({
      title: "Pagar conta",
      dueAt: new Date(2027, 4, 20, 23, 59, 0).toISOString(),
      reminders: [1440],
      repeat: "monthly:20",
      uid: "test-2@chiaro.app",
    });

    expect(ics).toContain("DTSTART;VALUE=DATE:20270520\r\n");
    expect(ics).toContain("DTEND;VALUE=DATE:20270521\r\n");
    expect(ics).toContain("RRULE:FREQ=MONTHLY;BYMONTHDAY=20\r\n");
    expect(ics).toContain("TRIGGER:-P1D\r\n");
  });

  it("generates safe ASCII filenames", () => {
    expect(calendarFileName("Reunião de Produto!")).toBe("reuniao-de-produto.ics");
    expect(calendarFileName("   ")).toBe("chiaro-evento.ics");
  });
});
