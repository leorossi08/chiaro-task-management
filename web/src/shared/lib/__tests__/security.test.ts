import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { buildCalendarIcs } from "../calendarIcs";
import { linkAddress } from "../linkAddress";

const REPO_ROOT = path.resolve(__dirname, "../../../../..");

describe("security regressions", () => {
  it("blocks dangerous URL protocols in linkAddress", () => {
    for (const bad of [
      "javascript:alert(1)",
      "  JAVASCRIPT:alert(1) ",
      "data:text/html,<script>alert(1)</script>",
      "vbscript:msgbox(1)",
      "file:///etc/passwd",
      "",
      "   ",
    ]) {
      expect(linkAddress(bad)).toBeNull();
    }
    expect(linkAddress("https://chiaro.app")).toBe("https://chiaro.app");
    expect(linkAddress("http://example.com")).toBe("http://example.com");
    expect(linkAddress("mailto:leo@chiaro.app")).toBe("mailto:leo@chiaro.app");
    expect(linkAddress("example.com")).toBe("https://example.com");
  });

  it("prevents CRLF property injection in generated .ics files", () => {
    const ics = buildCalendarIcs({
      title: "Reunião\r\nATTENDEE:mailto:evil@example.com",
      description: "Nota\nBEGIN:VALARM\nACTION:PROCEDURE",
      dueAt: new Date(2027, 0, 10, 14, 0, 0).toISOString(),
      uid: "sec-1@chiaro.app",
    });

    const rawLines = ics.split("\r\n");
    expect(rawLines.some((line) => line.startsWith("ATTENDEE:"))).toBe(false);
    expect(rawLines.some((line) => line.startsWith("ACTION:PROCEDURE"))).toBe(false);
  });

  it("keeps strict CSP and defensive HTTP headers configured in vercel.json", () => {
    const configPath = path.join(REPO_ROOT, "vercel.json");
    const vercel = JSON.parse(fs.readFileSync(configPath, "utf-8")) as {
      headers?: Array<{ source: string; headers: Array<{ key: string; value: string }> }>;
    };
    const allHeaders = new Map(
      (vercel.headers ?? []).flatMap((rule) =>
        rule.headers.map((h) => [h.key.toLowerCase(), h.value] as const),
      ),
    );

    expect(allHeaders.get("x-frame-options")).toBe("DENY");
    expect(allHeaders.get("x-content-type-options")).toBe("nosniff");
    expect(allHeaders.get("strict-transport-security")).toContain("max-age=");
    expect(allHeaders.get("referrer-policy")).toBeTruthy();
    expect(allHeaders.get("permissions-policy")).toBeTruthy();

    const csp = allHeaders.get("content-security-policy") ?? "";
    expect(csp).toContain("script-src 'self'");
    expect(csp).not.toMatch(/script-src[^;]*'unsafe-inline'/);
    expect(csp).not.toMatch(/script-src[^;]*'unsafe-eval'/);
    expect(csp).toContain("object-src 'none'");
    expect(csp).toContain("frame-ancestors 'none'");
  });

  it("keeps web/index.html free of inline scripts so strict CSP never breaks", () => {
    const html = fs.readFileSync(path.join(REPO_ROOT, "web/index.html"), "utf-8");
    const scriptTags = html.match(/<script\b[^>]*>/gi) ?? [];
    expect(scriptTags.length).toBeGreaterThan(0);
    for (const tag of scriptTags) {
      expect(tag).toMatch(/\bsrc=/i);
    }
  });
});
