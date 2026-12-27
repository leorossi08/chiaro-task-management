import { expect, test } from "@playwright/test";

test("fluxo completo: cadastro, criar, editar, duplicar, filtrar, lixeira e restaurar", async ({
  page,
}) => {
  const uniqueEmail = `leo.${Date.now()}@chiaro.app`;

  await page.goto("/");
  await page.getByRole("button", { name: "Criar conta" }).click();
  await page.getByLabel("Nome").fill("Léo Rossi");
  await page.getByLabel("E-mail").fill(uniqueEmail);
  await page.getByLabel("Senha").fill("senha-forte-123");
  await page.getByRole("button", { name: "Criar conta" }).last().click();

  await expect(page.getByRole("button", { name: "Nova tarefa" })).toBeVisible();

  // Create task
  await page.getByRole("button", { name: "Nova tarefa" }).click();
  await page.getByLabel("Título").fill("Escrever o README");
  await page.getByLabel("Tags").fill("docs");
  await page.getByLabel("Tags").press("Enter");
  await page.getByRole("button", { name: "Criar tarefa" }).click();

  await expect(page.getByText("Escrever o README")).toBeVisible();

  // Search filter synced to URL
  await page.getByLabel("Buscar tarefas").fill("README");
  await expect(page).toHaveURL(/q=README/);
  await expect(page.getByText("Escrever o README")).toBeVisible();
  await page.getByRole("button", { name: "Limpar" }).click();

  // Duplicate task
  await page.getByRole("button", { name: "Duplicar Escrever o README" }).click();
  await expect(page.getByText("Escrever o README (cópia)")).toBeVisible();

  // Soft delete and restore from trash
  await page.getByRole("button", { name: "Excluir Escrever o README (cópia)" }).click();
  await expect(page.getByText("movida para a lixeira")).toBeVisible();

  await page.getByRole("button", { name: "Lixeira" }).click();
  await expect(page).toHaveURL(/view=trash/);
  await expect(page.getByText("Escrever o README (cópia)")).toBeVisible();

  await page.getByRole("button", { name: "Restaurar" }).click();
  await page.getByRole("button", { name: "Voltar ao quadro" }).click();
  await expect(page.getByText("Escrever o README (cópia)")).toBeVisible();
});
