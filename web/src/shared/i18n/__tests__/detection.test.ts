import { describe, expect, it } from "vitest";
import {
  STORAGE_KEY,
  persistLanguage,
  readSavedLanguage,
  resolveInitialLanguage,
} from "../index";

function createMemoryStorage(initial: Record<string, string> = {}) {
  const store = new Map<string, string>(Object.entries(initial));
  return {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => {
      store.set(key, value);
    },
  };
}

describe("language detection", () => {
  it("prioritizes a valid saved language in localStorage over browser languages", () => {
    const storage = createMemoryStorage({ [STORAGE_KEY]: "pt-BR" });
    expect(
      resolveInitialLanguage({
        storage,
        navigatorLanguages: ["en-US"],
        navigatorLanguage: "en-US",
      }),
    ).toBe("pt-BR");
  });

  it("ignores invalid saved values and falls back to browser languages", () => {
    const storage = createMemoryStorage({ [STORAGE_KEY]: "fr-FR" });
    expect(
      resolveInitialLanguage({
        storage,
        navigatorLanguages: ["pt-PT", "en-US"],
      }),
    ).toBe("pt-BR");
  });

  it("maps pt* to pt-BR, it* to it-IT and any other browser language to en-US", () => {
    const empty = createMemoryStorage();
    expect(resolveInitialLanguage({ storage: empty, navigatorLanguages: ["pt"] })).toBe("pt-BR");
    expect(resolveInitialLanguage({ storage: empty, navigatorLanguages: ["pt-BR"] })).toBe("pt-BR");
    expect(resolveInitialLanguage({ storage: empty, navigatorLanguages: ["it"] })).toBe("it-IT");
    expect(resolveInitialLanguage({ storage: empty, navigatorLanguages: ["it-CH"] })).toBe("it-IT");
    expect(resolveInitialLanguage({ storage: empty, navigatorLanguages: ["es-ES"] })).toBe("en-US");
    expect(resolveInitialLanguage({ storage: empty, navigatorLanguages: ["en-GB"] })).toBe("en-US");
  });

  it("falls back to en-US when storage and navigator languages are empty", () => {
    expect(
      resolveInitialLanguage({
        storage: createMemoryStorage(),
        navigatorLanguages: [],
        navigatorLanguage: "",
      }),
    ).toBe("en-US");
  });

  it("handles throwing localStorage reads and writes safely", () => {
    const throwingStorage = {
      getItem: () => {
        throw new Error("SecurityError");
      },
      setItem: () => {
        throw new Error("QuotaExceededError");
      },
    };
    expect(readSavedLanguage(throwingStorage)).toBeNull();
    expect(() => persistLanguage("pt-BR", throwingStorage)).not.toThrow();
    expect(
      resolveInitialLanguage({
        storage: throwingStorage,
        navigatorLanguages: ["pt-BR"],
      }),
    ).toBe("pt-BR");
  });
});
