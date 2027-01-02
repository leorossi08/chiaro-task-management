import { readFileSync } from "node:fs";
import { expect, type Page } from "@playwright/test";

/** Where the API writes what it would have sent: without BREVO_KEY and off Vercel, the e-mails. */
function apiLog(): string {
  const path = process.env.E2E_API_LOG;
  if (!path) throw new Error("E2E_API_LOG must name the file with the output of the API");
  return path;
}

/** The token of the last sign-up link the API wrote for this address. */
function signupToken(email: string): string | null {
  let token: string | null = null;
  for (const line of readFileSync(apiLog(), "utf8").split("\n")) {
    if (!line.startsWith("{")) continue;
    let entry: { to?: string; text?: string };
    try {
      entry = JSON.parse(line) as typeof entry;
    } catch {
      continue;
    }
    if (entry.to !== email.toLowerCase()) continue;
    token = /#confirm=([\w.-]+)/.exec(entry.text ?? "")?.[1] ?? token;
  }
  return token;
}

/** The password of the test accounts, unless a test needs its own. */
export const SENHA_PADRAO = "senha-forte-123";

/** Signs up through the screens, as a person would: the e-mail, then the link, name and password. */
export async function criarConta(
  page: Page,
  { password = SENHA_PADRAO, ...account }: { name: string; email: string; password?: string },
): Promise<void> {
  await page.getByRole("tab", { name: "Criar conta" }).click();
  await page.getByLabel("E-mail").fill(account.email);
  await page.getByRole("button", { name: "Enviar link" }).click();
  await expect(page.getByRole("status")).toContainText("Enviamos um link");

  let token: string | null = null;
  await expect.poll(() => (token = signupToken(account.email))).not.toBeNull();
  await page.goto(`/#confirm=${token}`);
  await expect(page.getByRole("heading", { name: "Terminar cadastro" })).toBeVisible();
  await page.getByLabel("Nome").fill(account.name);
  await page.getByLabel("Senha", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Criar conta" }).click();
}
