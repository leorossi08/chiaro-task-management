import { createHmac } from "node:crypto";
import { expect, test } from "@playwright/test";

/** What an authenticator app shows (RFC 6238), `ahead` steps of 30 seconds from now. */
function appCode(secret: string, ahead = 0): string {
  const bits = [...secret]
    .map((ch) => "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567".indexOf(ch).toString(2).padStart(5, "0"))
    .join("");
  const key = Buffer.from(bits.match(/.{8}/g)!.map((byte) => parseInt(byte, 2)));
  const step = Buffer.alloc(8);
  step.writeBigUInt64BE(BigInt(Math.floor(Date.now() / 30_000) + ahead));
  const hash = createHmac("sha1", key).update(step).digest();
  const number = hash.readUInt32BE(hash[19]! & 15) & 0x7fffffff;
  return String(number % 1_000_000).padStart(6, "0");
}

test("verificação em duas etapas: ativar, entrar com código, confiar no navegador e excluir a conta", async ({
  page,
}) => {
  const email = `duas.${Date.now()}@chiaro.app`;
  const password = `senha-${Date.now()}`;
  const board = page.getByRole("button", { name: "Nova tarefa", exact: true });

  async function signIn() {
    await page.getByLabel("E-mail").fill(email);
    await page.getByLabel("Senha", { exact: true }).fill(password);
    await page.getByRole("button", { name: "Entrar no quadro" }).click();
  }
  async function signOut() {
    await page.getByRole("button", { name: "Abrir perfil" }).first().click();
    await page.getByRole("button", { name: "Sair" }).click();
  }

  await page.goto("/");
  await page.getByRole("tab", { name: "Criar conta" }).click();
  await page.getByLabel("Nome").fill("Duas Etapas");
  await page.getByLabel("E-mail").fill(email);
  await page.getByLabel("Senha", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Criar conta" }).click();
  await expect(board).toBeVisible();

  // Turn it on
  await page.getByRole("button", { name: "Abrir perfil" }).first().click();
  await page.getByRole("button", { name: "Ativar", exact: true }).click();
  await page.getByLabel("Senha", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Continuar" }).click();
  await expect(page.getByRole("img", { name: "Leia esta imagem" })).toBeVisible();
  const secret = (await page.getByRole("dialog").locator("code").innerText()).replaceAll(" ", "");
  await page.getByLabel("Código do app").fill(appCode(secret));
  await page.getByRole("button", { name: "Ativar", exact: true }).click();
  const codes = page.getByRole("dialog").getByRole("listitem");
  await expect(codes).toHaveCount(10);
  const recovery = await codes.first().innerText();
  await page.getByRole("button", { name: "Já guardei" }).click();
  await expect(page.getByText("Códigos de recuperação restantes: 10.")).toBeVisible();
  await page.keyboard.press("Escape");

  // On a phone the profile is another screen, and it must be there too
  await page.setViewportSize({ width: 393, height: 852 });
  await page.getByTestId("mobile-tab-bar").getByRole("button", { name: "Perfil" }).click();
  await expect(page.getByText("Códigos de recuperação restantes: 10.")).toBeVisible();
  await page.getByRole("button", { name: "Gerar novos códigos" }).click();
  await page.getByRole("button", { name: "Usar um código de recuperação" }).click();
  await expect(page.getByLabel("Código de recuperação")).toBeVisible();
  await page.getByTestId("mobile-tab-bar").getByRole("button", { name: "Quadro" }).click();
  await page.setViewportSize({ width: 1280, height: 720 });

  // The password alone is not enough, and a wrong code can be tried again
  await signOut();
  await signIn();
  await page.getByLabel("Código do app").fill(appCode(secret, 40));
  await page.getByRole("button", { name: "Confirmar" }).click();
  await expect(page.getByRole("alert")).toContainText("Código errado");
  await page.getByLabel("Código do app").fill(appCode(secret, 1));
  await page.getByLabel("Confiar neste navegador por 30 dias").check();
  await page.getByRole("button", { name: "Confirmar" }).click();
  await expect(board).toBeVisible();

  // A trusted browser goes straight in
  await signOut();
  await signIn();
  await expect(board).toBeVisible();

  // Deleting the account asks for a code even here
  await page.getByRole("button", { name: "Abrir perfil" }).first().click();
  await expect(page.getByText("Navegadores de confiança")).toBeVisible();
  await page.getByRole("button", { name: "Remover" }).click();
  await expect(page.getByText("Navegadores de confiança")).toHaveCount(0);
  await page.getByRole("button", { name: "Excluir conta" }).click();
  await page.getByLabel("Senha", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Excluir definitivamente" }).click();
  await expect(page.getByRole("alert")).toContainText("Digite também o código");
  await page.getByRole("button", { name: "Usar um código de recuperação" }).click();
  await page.getByLabel("Código de recuperação").fill(recovery.toLowerCase());
  await page.getByRole("button", { name: "Excluir definitivamente" }).click();
  await expect(page.getByRole("button", { name: "Entrar no quadro" })).toBeVisible();
});
