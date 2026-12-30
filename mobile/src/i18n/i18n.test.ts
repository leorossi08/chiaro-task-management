import { expect, it } from "vitest";
import { formatDue } from "./format";
import { strings } from "./strings";

const now = new Date(2027, 0, 13, 10); // A Wednesday.
const names = strings["pt-BR"].days;
const due = (...date: [number, number, number, number, number]) =>
  formatDue(new Date(...date).toISOString(), "pt-BR", names, now);

it("writes due dates the way people say them", () => {
  expect(due(2027, 0, 12, 9, 5)).toBe("ontem 09:05");
  expect(due(2027, 0, 13, 23, 59)).toBe("hoje");
  expect(due(2027, 0, 14, 0, 0)).toBe("amanhã 00:00");
  expect(due(2027, 0, 16, 23, 59)).toBe("sábado");
  expect(due(2027, 1, 20, 23, 59)).toBe("20 de fev");
  expect(due(2028, 1, 20, 23, 59)).toContain("2028");
});

/** Every text with its {{variables}}, so that a translation does not lose one. */
function variables(tree: object, path = ""): string[] {
  return Object.entries(tree).flatMap(([key, value]) =>
    typeof value === "string"
      ? [`${path}${key}: ${(value.match(/{{\w+}}/g) ?? []).sort().join()}`]
      : variables(value as object, `${path}${key}.`),
  );
}

it("keeps the same variables in every language", () => {
  const plural = (lines: string[]) => lines.filter((line) => !line.includes("_one:"));
  const expected = plural(variables(strings["pt-BR"]));
  expect(plural(variables(strings["en-US"]))).toEqual(expected);
  expect(plural(variables(strings["it-IT"]))).toEqual(expected);
});
