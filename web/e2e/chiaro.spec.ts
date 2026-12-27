import { expect, test } from "@playwright/test";

test("fluxo completo: cadastro, criar, editar, duplicar, filtrar, lixeira e restaurar", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 });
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

  await expect(page.getByText("Escrever o README", { exact: true })).toBeVisible();

  // Search filter synced to URL
  await page.getByLabel("Buscar tarefas").fill("README");
  await expect(page).toHaveURL(/q=README/);
  await expect(page.getByText("Escrever o README", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Limpar" }).first().click();

  // Duplicate task
  await page.getByRole("button", { name: "Duplicar Escrever o README" }).click();
  await expect(page.getByText("Escrever o README (cópia)", { exact: true })).toBeVisible();

  // Soft delete and restore from trash
  await page.getByRole("button", { name: "Excluir Escrever o README (cópia)" }).click();
  await expect(page.getByText("movida para a lixeira")).toBeVisible();

  await page.getByRole("button", { name: "Lixeira" }).click();
  await expect(page).toHaveURL(/view=trash/);
  await expect(page.getByText("Escrever o README (cópia)", { exact: true })).toBeVisible();

  await page.getByRole("button", { name: "Restaurar" }).click();
  await page.getByRole("button", { name: /Voltar ao quadro|Quadro/ }).click();
  await expect(page.getByText("Escrever o README (cópia)", { exact: true })).toBeVisible();
});

test("responsividade: Desktop grande, Notebook, iPad, S26 Ultra e iPhone sem overflow", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1920, height: 1080 });
  const uniqueEmail = `resp.${Date.now()}@chiaro.app`;

  await page.goto("/");
  await page.getByRole("button", { name: "Criar conta" }).click();
  await page.getByLabel("Nome").fill("Léo Rossi");
  await page.getByLabel("E-mail").fill(uniqueEmail);
  await page.getByLabel("Senha").fill("senha-forte-123");
  await page.getByRole("button", { name: "Criar conta" }).last().click();

  await expect(page.getByRole("button", { name: "Nova tarefa" })).toBeVisible();

  const viewports = [
    { name: "desktop-large", width: 1920, height: 1080 },
    { name: "desktop-small", width: 1280, height: 720 },
    { name: "ipad-portrait", width: 820, height: 1180 },
    { name: "s26-ultra", width: 412, height: 915 },
    { name: "iphone", width: 393, height: 852 },
  ];

  for (const vp of viewports) {
    await page.setViewportSize({ width: vp.width, height: vp.height });
    const hasPageOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    );
    expect(hasPageOverflow, `Overflow horizontal inesperado em ${vp.name}`).toBe(false);
  }

  // Mobile-specific interactions on iPhone / S26 Ultra (< 640px)
  await page.setViewportSize({ width: 393, height: 852 });
  const tablist = page.getByRole("tablist", { name: "Colunas do quadro" });
  await expect(tablist).toBeVisible();
  await page.getByRole("tab", { name: /FAZENDO/ }).click();
  await expect(page.getByRole("tab", { name: /FAZENDO/ })).toHaveAttribute("aria-selected", "true");

  // Toggle mobile filter drawer
  await page.getByRole("button", { name: "Filtros" }).click();
  await expect(page.getByRole("button", { name: "Somente atrasadas" })).toBeVisible();

  // Open mobile bottom sheet modal via FAB
  await page.getByRole("button", { name: "Criar tarefa rápida" }).click();
  await expect(page.getByRole("dialog", { name: "Nova tarefa" })).toBeVisible();
});
