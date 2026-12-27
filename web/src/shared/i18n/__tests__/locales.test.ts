import { describe, expect, it } from "vitest";
import { formatDueDate, formatNumber } from "../format";
import i18n from "../index";
import { enUS } from "../locales/en-US";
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

describe("locale parity and formatting", () => {
  it("keeps pt-BR and en-US with the exact same set of non-empty keys", () => {
    const ptKeys = collectKeys(ptBR);
    const enKeys = collectKeys(enUS);
    expect(enKeys).toEqual(ptKeys);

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
  });

  it("resolves i18next _one and _other plurals in both languages", async () => {
    await i18n.changeLanguage("pt-BR");
    expect(i18n.t("tasks.columns.count", { count: 1, formattedCount: "1" })).toBe("1 tarefa");
    expect(i18n.t("tasks.columns.count", { count: 3, formattedCount: "3" })).toBe("3 tarefas");

    await i18n.changeLanguage("en-US");
    expect(i18n.t("tasks.columns.count", { count: 1, formattedCount: "1" })).toBe("1 task");
    expect(i18n.t("tasks.columns.count", { count: 3, formattedCount: "3" })).toBe("3 tasks");
  });

  it("formats numbers and due dates with Intl according to locale", () => {
    expect(formatNumber(1200, "pt-BR")).toContain("1.200");
    expect(formatNumber(1200, "en-US")).toContain("1,200");

    const now = new Date();
    const tomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, 0, 0);
    expect(formatDueDate(tomorrow.toISOString(), "pt-BR")).toBe("amanhã");
    expect(formatDueDate(tomorrow.toISOString(), "en-US")).toBe("tomorrow");
    expect(formatDueDate(null, "en-US")).toBeNull();
  });
});
