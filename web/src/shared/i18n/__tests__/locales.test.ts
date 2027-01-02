import { describe, expect, it } from "vitest";
import { formatDueDate, formatNumber } from "../format";
import i18n from "../index";
import { enUS } from "../locales/en-US";
import { itIT } from "../locales/it-IT";
import { ptBR } from "../locales/pt-BR";

function collectKeys(obj: Record<string, unknown>, prefix = ""): string[] {
  const keys: string[] = [];
  for (const [key, value] of Object.entries(obj)) {
    const fullKey = prefix ? `${prefix}.${key}` : key;
    if (typeof value === "string") {
      keys.push(fullKey);
    } else if (value && typeof value === "object") {
      keys.push(...collectKeys(value as Record<string, unknown>, fullKey));
    }
  }
  return keys.sort();
}

function collectPlaceholders(obj: Record<string, unknown>, prefix = ""): Record<string, string[]> {
  const found: Record<string, string[]> = {};
  for (const [key, value] of Object.entries(obj)) {
    const fullKey = prefix ? `${prefix}.${key}` : key;
    if (typeof value === "string") {
      found[fullKey] = (value.match(/{{\w+}}/g) ?? []).sort();
    } else if (value && typeof value === "object") {
      Object.assign(found, collectPlaceholders(value as Record<string, unknown>, fullKey));
    }
  }
  return found;
}

describe("locale parity and formatting", () => {
  it("keeps the same {{placeholders}} in every language", () => {
    const expected = collectPlaceholders(ptBR);
    expect(collectPlaceholders(enUS)).toEqual(expected);
    expect(collectPlaceholders(itIT)).toEqual(expected);
  });

  it("keeps pt-BR, en-US and it-IT with the exact same set of non-empty keys", () => {
    const ptKeys = collectKeys(ptBR);
    const enKeys = collectKeys(enUS);
    expect(enKeys).toEqual(ptKeys);
    expect(collectKeys(itIT)).toEqual(ptKeys);

    const checkNonEmpty = (obj: Record<string, unknown>) => {
      for (const value of Object.values(obj)) {
        if (typeof value === "string") {
          expect(value.trim().length).toBeGreaterThan(0);
        } else if (value && typeof value === "object") {
          checkNonEmpty(value as Record<string, unknown>);
        }
      }
    };
    checkNonEmpty(ptBR);
    checkNonEmpty(enUS);
    checkNonEmpty(itIT);
  });

  it("resolves i18next _one and _other plurals in every language", async () => {
    await i18n.changeLanguage("pt-BR");
    expect(i18n.t("tasks.columns.count", { count: 1, formattedCount: "1" })).toBe("1 tarefa");
    expect(i18n.t("tasks.columns.count", { count: 3, formattedCount: "3" })).toBe("3 tarefas");

    await i18n.changeLanguage("en-US");
    expect(i18n.t("tasks.columns.count", { count: 1, formattedCount: "1" })).toBe("1 task");
    expect(i18n.t("tasks.columns.count", { count: 3, formattedCount: "3" })).toBe("3 tasks");

    await i18n.changeLanguage("it-IT");
    expect(i18n.t("tasks.trash.count", { count: 1, formattedCount: "1" })).toBe("1 elemento nel cestino");
    expect(i18n.t("tasks.trash.count", { count: 3, formattedCount: "3" })).toBe("3 elementi nel cestino");
  });

  it("formats numbers and due dates with Intl according to locale", () => {
    expect(formatNumber(1200, "pt-BR")).toContain("1.200");
    expect(formatNumber(1200, "en-US")).toContain("1,200");
    expect(formatNumber(12000, "it-IT")).toBe("12.000");

    const now = new Date();
    // A due date without a time is kept as 23:59 of its day, and shows no hour.
    const tomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 23, 59);
    expect(formatDueDate(tomorrow.toISOString(), "pt-BR")).toBe("amanhã");
    expect(formatDueDate(tomorrow.toISOString(), "en-US")).toBe("tomorrow");
    expect(formatDueDate(tomorrow.toISOString(), "it-IT")).toBe("domani");
    // Midnight is an hour someone chose.
    const midnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, 0);
    expect(formatDueDate(midnight.toISOString(), "pt-BR")).toMatch(/^amanhã .*00/);
    expect(formatDueDate(null, "en-US")).toBeNull();
  });
});
