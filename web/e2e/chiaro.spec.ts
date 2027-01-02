import { expect, test } from "@playwright/test";
import { criarConta, SENHA_PADRAO } from "./signup";

test("fluxo completo: idioma, cadastro, sidebar sanfona, criar, duplicar (2), filtrar, lixeira e restaurar", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  const uniqueEmail = `leo.${Date.now()}@chiaro.app`;

  await page.goto("/");

  // Portuguese even with the browser in English; the languages are behind the settings icon
  await expect(page.getByRole("button", { name: /Português|Portuguese/i })).toHaveCount(0);
  await page.getByRole("button", { name: "Configurações" }).click();
  await expect(page.getByRole("button", { name: /Português|Portuguese/i })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.locator("html")).toHaveAttribute("lang", "pt-BR");

  await criarConta(page, { name: "Léo Rossi", email: uniqueEmail });

  await expect(page.getByRole("button", { name: "Nova tarefa", exact: true })).toBeVisible();

  // Desktop sidebar accordion collapse & expand
  const desktopSidebar = page.getByTestId("desktop-sidebar");
  await expect(desktopSidebar).toHaveAttribute("data-collapsed", "false");
  await page.getByRole("button", { name: "Recolher menu lateral" }).first().click();
  await expect(desktopSidebar).toHaveAttribute("data-collapsed", "true");
  await page.getByRole("button", { name: "Expandir menu lateral" }).first().click();
  await expect(desktopSidebar).toHaveAttribute("data-collapsed", "false");

  // Create task in FAZENDO and drag it to FEITO like Trello
  await page.getByRole("button", { name: "Nova tarefa", exact: true }).click();
  await page.getByLabel("Título").fill("Escrever o README");
  await page.getByLabel("Coluna", { exact: true }).selectOption("doing");
  await page.getByRole("textbox", { name: "Tags" }).fill("docs");
  await page.getByRole("textbox", { name: "Tags" }).press("Enter");
  await page.getByRole("button", { name: "Criar tarefa" }).click();

  const doingColumn = page.getByTestId("column-doing");
  const doneColumn = page.getByTestId("column-done");
  const card = doingColumn.getByTestId("task-card").filter({ hasText: "Escrever o README" });
  await expect(card).toBeVisible();
  // The first visit teaches dragging, until the first drag.
  await expect(page.getByRole("tooltip")).toContainText("Arraste um card");

  const cardBox = await card.boundingBox();
  const doneBox = await doneColumn.boundingBox();
  expect(cardBox).not.toBeNull();
  expect(doneBox).not.toBeNull();
  if (cardBox && doneBox) {
    await page.mouse.move(cardBox.x + cardBox.width / 2, cardBox.y + cardBox.height / 2);
    await page.mouse.down();
    await page.mouse.move(doneBox.x + doneBox.width / 2, doneBox.y + 90, { steps: 12 });
    await page.mouse.up();
  }

  await expect(doneColumn.getByText("Escrever o README", { exact: true })).toBeVisible();
  await expect(page.getByRole("tooltip")).toHaveCount(0);

  // Search filter synced to URL
  await page.getByRole("searchbox", { name: "Buscar tarefas" }).fill("README");
  await expect(page).toHaveURL(/q=README/);
  await expect(doneColumn.getByText("Escrever o README", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Limpar" }).first().click();

  // Duplicate task with neutral (2) suffix
  await page.getByRole("button", { name: "Duplicar Escrever o README" }).click();
  await expect(page.getByText("Escrever o README (2)", { exact: true })).toBeVisible();

  // Soft delete and restore from trash via Sidebar
  await page.getByRole("button", { name: "Excluir Escrever o README (2)" }).click();
  await expect(page.getByText("movida para a lixeira")).toBeVisible();

  await page.getByTestId("desktop-sidebar").getByRole("button", { name: "Lixeira" }).click();
  await expect(page).toHaveURL(/view=trash/);
  await expect(page.getByText("Escrever o README (2)", { exact: true })).toBeVisible();

  await page.getByRole("button", { name: "Restaurar" }).click();
  await page.getByTestId("desktop-sidebar").getByRole("button", { name: "Quadro" }).click();
  await expect(page.getByText("Escrever o README (2)", { exact: true })).toBeVisible();

  // The board has no language picker: it lives in the menu, under settings
  await expect(page.getByRole("button", { name: /Inglês|English/i })).toHaveCount(0);
  await desktopSidebar.getByRole("button", { name: "Configurações" }).click();

  // Switch to EN live without reload using keyboard, then verify persistence across reload
  const enBtn = page.getByRole("button", { name: /Inglês|English/i });
  await enBtn.focus();
  await page.keyboard.press("Enter");
  await expect(page.locator("html")).toHaveAttribute("lang", "en-US");
  await page.getByRole("dialog", { name: "Settings" }).getByRole("button", { name: "Close" }).click();
  await expect(page.getByRole("button", { name: "New task", exact: true })).toBeVisible();
  // User-created task content remains untouched and stayed in DONE after reload
  await expect(doneColumn.getByText("Escrever o README", { exact: true })).toBeVisible();

  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("lang", "en-US");
  await expect(page.getByRole("button", { name: "New task", exact: true })).toBeVisible();
  await expect(
    page.getByTestId("column-done").getByText("Escrever o README", { exact: true }),
  ).toBeVisible();

  // Italian is offered in the same place and also survives a reload
  await desktopSidebar.getByRole("button", { name: "Settings" }).click();
  await page.getByRole("button", { name: "Italiano (Italia)" }).click();
  await expect(page.locator("html")).toHaveAttribute("lang", "it-IT");
  await page.reload();
  await expect(page.getByRole("button", { name: "Nuova attività", exact: true })).toBeVisible();
});

test("responsividade: Desktop grande, Notebook, iPad, S26 Ultra e iPhone sem overflow", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1920, height: 1080 });
  const uniqueEmail = `resp.${Date.now()}@chiaro.app`;

  await page.goto("/");
  await criarConta(page, { name: "Léo Rossi", email: uniqueEmail });

  await expect(page.getByRole("button", { name: "Nova tarefa", exact: true })).toBeVisible();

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

  // Mobile-specific interactions on iPhone (393x852)
  await page.setViewportSize({ width: 393, height: 852 });

  const tabBar = page.getByTestId("mobile-tab-bar");
  await expect(tabBar).toBeVisible();

  // Profile & settings live in the bottom tab bar on phones
  await tabBar.getByRole("button", { name: "Perfil" }).click();
  await page.getByRole("button", { name: /Idioma/ }).click();
  await expect(page.getByRole("button", { name: /English/ })).toBeVisible();
  await page.getByRole("dialog", { name: "Idioma" }).getByRole("button", { name: "Fechar" }).click();
  await tabBar.getByRole("button", { name: "Quadro" }).click();

  // Mobile column tabs
  const tablist = page.getByRole("tablist", { name: "Colunas do quadro" });
  await expect(tablist).toBeVisible();
  await page.getByRole("tab", { name: /FAZENDO/ }).click();
  await expect(page.getByRole("tab", { name: /FAZENDO/ })).toHaveAttribute("aria-selected", "true");

  // Open mobile search and filters sheet
  await page.getByRole("button", { name: "Buscar tarefas" }).click();
  await page.getByRole("button", { name: "Filtros" }).click();
  await expect(page.getByRole("switch", { name: "Somente atrasadas" })).toBeVisible();
  await page.getByRole("dialog", { name: "Filtros" }).getByRole("button", { name: "Fechar" }).click();

  // Open mobile bottom sheet modal via FAB
  await page.getByRole("button", { name: "Criar tarefa rápida" }).click();
  await expect(page.getByRole("dialog", { name: "Nova tarefa" })).toBeVisible();
});

test("LGPD: aviso no cadastro, baixar dados e excluir a conta", async ({ page }) => {
  await page.setViewportSize({ width: 393, height: 852 });
  const uniqueEmail = `lgpd.${Date.now()}@chiaro.app`;

  await page.goto("/");
  await page.getByRole("tab", { name: "Criar conta" }).click();
  await expect(page.getByText("não coloque dados sensíveis")).toBeVisible();
  await page.getByRole("button", { name: "Aviso de privacidade", exact: true }).click();
  await expect(page.getByRole("dialog", { name: "Aviso de privacidade" })).toBeVisible();
  await page.getByRole("button", { name: "Fechar", exact: true }).click();

  await criarConta(page, { name: "Pessoa Teste", email: uniqueEmail });

  await page.getByTestId("mobile-tab-bar").getByRole("button", { name: "Perfil" }).click();
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Baixar meus dados" }).click();
  expect((await download).suggestedFilename()).toBe("chiaro-data.json");

  await page.getByRole("button", { name: "Excluir conta" }).click();
  await page.getByLabel("Senha", { exact: true }).fill(SENHA_PADRAO);
  await page.getByRole("button", { name: "Excluir definitivamente" }).click();
  await expect(page.getByRole("button", { name: "Entrar no quadro" })).toBeVisible();

  await page.getByLabel("E-mail").fill(uniqueEmail);
  await page.getByLabel("Senha", { exact: true }).fill(SENHA_PADRAO);
  await page.getByRole("button", { name: "Entrar no quadro" }).click();
  await expect(page.getByRole("alert")).toHaveText("E-mail ou senha inválidos.");
});

test("pomodoro: inicia, continua fechado e sobrevive ao recarregar", async ({ page }) => {
  await page.setViewportSize({ width: 393, height: 852 });
  // The floating button only animates when motion is allowed; tests need it still.
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await criarConta(page, { name: "Pessoa Foco", email: `pomo.${Date.now()}@chiaro.app` });

  const tabBar = page.getByTestId("mobile-tab-bar");
  await tabBar.getByRole("button", { name: "Pomodoro" }).click();
  await expect(page.getByRole("timer")).toHaveText("25:00");
  await page.getByRole("button", { name: "Iniciar", exact: true }).click();
  await expect(page.getByRole("timer")).toHaveText(/24:5\d/);
  await tabBar.getByRole("button", { name: "Quadro" }).click();

  await page.reload();
  await tabBar.getByRole("button", { name: "Pomodoro" }).click();
  await expect(page.getByRole("button", { name: "Pausar" })).toBeVisible();
  await page.getByRole("button", { name: "Pular etapa" }).click();
  await expect(page.getByRole("timer")).toHaveText("05:00");

  // The chosen minutes show right away on a stage not yet started, and are kept.
  await page.getByRole("button", { name: "Ajustar minutos" }).click();
  await page.getByLabel("Pausa curta", { exact: true }).fill("8");
  await expect(page.getByRole("timer")).toHaveText("08:00");
  await page.reload();
  await expect(page.getByRole("timer")).toHaveText("08:00");
});

test("tema: alterna entre claro e escuro e lembra a escolha", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "dark" });
  await page.goto("/");
  const html = page.locator("html");
  await expect(html).toHaveAttribute("data-theme", "dark");
  await page.getByRole("button", { name: "Usar tema claro" }).click();
  await expect(page.locator("body")).toHaveCSS("background-color", "rgb(255, 255, 255)");
  await page.reload();
  await expect(html).toHaveAttribute("data-theme", "light");
});

test("projetos, cores e detalhes em markdown", async ({ page }) => {
  await page.goto("/");
  await criarConta(page, { name: "Pessoa Projeto", email: `proj.${Date.now()}@chiaro.app` });

  const picker = page.getByLabel("Projeto", { exact: true });
  await expect(picker).toContainText("Meu quadro");

  await page.getByRole("button", { name: "Novo projeto" }).click();
  await page.getByLabel("Nome do projeto").fill("Site novo");
  await page.getByRole("button", { name: "Criar projeto" }).click();
  await expect(picker.locator("option:checked")).toHaveText("Site novo");

  await page.getByRole("button", { name: "Nova tarefa", exact: true }).click();
  await page.getByLabel("Título").fill("Planejar o site");
  await page.getByRole("button", { name: "Criar tarefa" }).click();
  const card = page.getByTestId("task-card").filter({ hasText: "Planejar o site" });

  const border = () => card.evaluate((el) => getComputedStyle(el).borderTopColor);
  const before = await border();
  await page.getByRole("button", { name: "Cor de A fazer" }).click();
  await page.getByRole("button", { name: "A fazer: #f97316" }).click();
  await expect(page.getByRole("button", { name: "A fazer: #f97316" })).toHaveCount(0);
  await expect.poll(border).not.toBe(before);

  await page.getByRole("button", { name: "Detalhes de Planejar o site" }).click();
  // Formatted while typing: "## " becomes a heading and the button makes the checklist.
  const editor = page.getByRole("textbox", { name: "Detalhes", exact: true });
  await editor.click();
  await page.keyboard.type("## Objetivo");
  await page.keyboard.press("Enter");
  await page.getByRole("button", { name: "Caixa de seleção" }).click();
  await page.keyboard.type("pronto");
  await page.keyboard.press("Enter");
  await page.keyboard.type("falta");
  await expect(editor.getByRole("heading", { name: "Objetivo" })).toBeVisible();
  await editor.getByRole("checkbox").first().check();
  await page.getByRole("button", { name: "Salvar" }).click();
  const preview = page.getByTestId("details-preview");
  await expect(preview.getByRole("heading", { name: "Objetivo" })).toBeVisible();
  await expect(preview.getByRole("checkbox", { name: "pronto" })).toBeChecked();
  // Ticking in the open task saves at once.
  await preview.getByRole("checkbox", { name: "falta" }).check();
  await page.getByRole("button", { name: "Fechar" }).click();

  // Each project has its own board, and the choice survives a reload.
  await picker.selectOption({ label: "Meu quadro" });
  await expect(card).toHaveCount(0);
  await picker.selectOption({ label: "Site novo" });
  await page.reload();
  await expect(card).toBeVisible();
  await page.getByRole("button", { name: "Cor de A fazer" }).click();
  await expect(page.getByRole("button", { name: "A fazer: #f97316" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await page.keyboard.press("Escape");

  // With a filter on, a card dragged to another column goes to its real end.
  async function create(title: string, column: "doing" | "done") {
    await page.getByRole("button", { name: "Nova tarefa", exact: true }).click();
    await page.getByLabel("Título").fill(title);
    await page.getByLabel("Coluna", { exact: true }).selectOption(column);
    await page.getByRole("button", { name: "Criar tarefa" }).click();
    await expect(page.getByTestId(`column-${column}`).getByText(title, { exact: true })).toBeVisible();
  }
  await create("Alfa relatório", "done");
  await create("Beta", "done");
  await create("Gama relatório", "doing");

  // The filter hides Beta: on screen, Alfa looks like the whole column.
  await page.getByRole("searchbox", { name: "Buscar tarefas" }).fill("relatório");
  const doneColumn = page.getByTestId("column-done");
  await expect(doneColumn.getByTestId("task-card")).toHaveCount(1);

  const gama = page.getByTestId("column-doing").getByTestId("task-card").first();
  const alfa = doneColumn.getByTestId("task-card").first();
  const gamaBox = await gama.boundingBox();
  const alfaBox = await alfa.boundingBox();
  expect(gamaBox && alfaBox).toBeTruthy();
  if (gamaBox && alfaBox) {
    const moved = page.waitForResponse((res) => res.url().includes("/move") && res.ok());
    await page.mouse.move(gamaBox.x + gamaBox.width / 2, gamaBox.y + gamaBox.height / 2);
    await page.mouse.down();
    await page.mouse.move(alfaBox.x + alfaBox.width / 2, alfaBox.y + 4, { steps: 12 });
    await page.mouse.up();
    await moved;
  }

  await page.getByRole("button", { name: "Limpar" }).first().click();
  await page.reload();
  await expect(doneColumn.getByTestId("task-card")).toHaveText([/Alfa/, /Beta/, /Gama/]);
});

test("desempenho: conta o foco terminado e a tarefa concluída", async ({ page }) => {
  await page.clock.install();
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await criarConta(page, { name: "Pessoa Dados", email: `stats.${Date.now()}@chiaro.app` });

  await page.getByTestId("desktop-sidebar").getByRole("button", { name: "Desempenho" }).click();
  await expect(page).toHaveURL(/view=stats/);
  const report = page.getByRole("region", { name: "Desempenho" });
  await expect(report.getByText("Nada concluído neste período.")).toBeVisible();

  // The first send fails, as if offline; the focus must survive the reload.
  await page.route("**/focus-sessions/*", (route) => route.abort());
  await page.getByRole("button", { name: "Abrir pomodoro" }).click();
  await page.getByRole("button", { name: "Iniciar", exact: true }).click();
  const attempt = page.waitForRequest("**/focus-sessions/*");
  await page.clock.fastForward("25:01");
  await attempt;
  await expect(page.getByText("Focos concluídos: 1")).toBeVisible();
  await page.unroute("**/focus-sessions/*");
  await page.reload();
  await expect(report.getByText("1 foco", { exact: true })).toBeVisible();

  await page.getByRole("button", { name: "Nova tarefa", exact: true }).click();
  await page.getByLabel("Título").fill("Tarefa pronta");
  await page.getByLabel("Coluna", { exact: true }).selectOption("done");
  await page.getByRole("button", { name: "Criar tarefa" }).click();
  await expect(report.getByRole("group", { name: "Tarefas concluídas por dia. 1 tarefa" })).toBeVisible();

  await report.getByRole("group", { name: /Foco por dia/ }).press("End");
  await expect(report.getByRole("status").first()).toContainText("25min");

  await page.setViewportSize({ width: 360, height: 780 });
  for (const period of ["30 dias", "12 semanas"]) {
    await report.getByRole("button", { name: period }).click();
    await expect(report.getByText("1 foco", { exact: true })).toBeVisible();
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    );
    expect(overflow).toBeLessThanOrEqual(0);
  }
});

test("calendário: modelo de projeto, prazo no título, arrastar para outro dia e tela Hoje", async ({
  page,
}) => {
  // A Wednesday in the middle of the month, so that the days around it are on the screen.
  await page.clock.setFixedTime(new Date("2026-12-16T09:00:00"));
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  await criarConta(page, { name: "Pessoa Agenda", email: `cal.${process.hrtime.bigint()}@chiaro.app` });

  await page.getByRole("button", { name: "Novo projeto" }).click();
  await page.getByRole("radio", { name: /Viagem/ }).check();
  await expect(page.getByLabel("Nome do projeto")).toHaveValue("Viagem");
  await page.getByRole("button", { name: "Criar projeto" }).click();
  const cards = page.getByTestId("column-todo").getByTestId("task-card");
  await expect(cards).toHaveCount(8);
  await expect(cards.first()).toContainText("Definir destino e datas");

  await page.getByRole("button", { name: "Nova tarefa", exact: true }).click();
  await page.getByLabel("Título").fill("Pagar luz sexta 10h");
  await expect(page.getByRole("dialog").getByRole("status")).toContainText("10:00");
  await page.getByRole("button", { name: "Criar tarefa" }).click();
  await expect(page.getByText("Pagar luz", { exact: true })).toBeVisible();

  const sidebar = page.getByTestId("desktop-sidebar");
  await sidebar.getByRole("button", { name: "Calendário" }).click();
  await expect(page).toHaveURL(/view=calendar/);
  const chipOn = (day: string) => page.getByTestId(`day-${day}`).getByTestId("calendar-chip");
  await expect(chipOn("2026-12-18")).toHaveText("Pagar luz");

  // Dragged to another day, it keeps the hour; undoing brings it back.
  const drag = async (from: string, to: string) => {
    const chip = (await chipOn(from).boundingBox())!;
    const target = (await page.getByTestId(`day-${to}`).boundingBox())!;
    await page.mouse.move(chip.x + 20, chip.y + chip.height / 2);
    await page.mouse.down();
    await page.mouse.move(target.x + target.width / 2, target.y + target.height / 2, { steps: 10 });
    const saved = page.waitForResponse((res) => res.request().method() === "PATCH");
    await page.mouse.up();
    expect((await saved).ok()).toBe(true);
  };
  await drag("2026-12-18", "2026-12-16");
  await expect(chipOn("2026-12-16")).toHaveText("Pagar luz");
  await page.getByRole("button", { name: "Desfazer" }).click();
  await expect(chipOn("2026-12-18")).toHaveText("Pagar luz");
  await drag("2026-12-18", "2026-12-16");
  await expect(page.getByRole("region", { name: "Dia escolhido" })).toContainText("10:00");

  // In a repetition only this time moves: the next one goes back to the rule.
  await page.getByRole("button", { name: "Nova tarefa", exact: true }).click();
  await page.getByLabel("Título").fill("Aluguel");
  await page.getByLabel("Data do prazo").fill("2026-12-08");
  await page.getByLabel("Repetir").selectOption("monthly");
  await page.getByRole("button", { name: "Criar tarefa" }).click();
  await expect(chipOn("2026-12-08")).toHaveText("Aluguel");
  await drag("2026-12-08", "2026-12-11");
  await page.getByRole("button", { name: /11 de dezembro/ }).click();
  const rent = page.getByTestId("task-card").filter({ hasText: "Aluguel" });
  await expect(rent).toContainText("todo dia 8");
  await chipOn("2026-12-11").click();
  await page.getByLabel("Coluna", { exact: true }).selectOption("done");
  await page.getByRole("button", { name: "Salvar alterações" }).click();
  await page.getByRole("button", { name: "Próximo mês" }).click();
  await expect(chipOn("2027-01-08")).toHaveText("Aluguel");
  await page.getByRole("button", { name: "Mês anterior" }).click();

  // A new task starts on the chosen day.
  await page.getByRole("button", { name: /15 de dezembro/ }).click();
  await page.getByRole("button", { name: "Nova tarefa", exact: true }).click();
  await expect(page.getByLabel("Data do prazo")).toHaveValue("2026-12-15");
  await page.getByLabel("Título").fill("Levar o lixo");
  await page.getByRole("button", { name: "Criar tarefa" }).click();
  await expect(chipOn("2026-12-15")).toHaveText("Levar o lixo");

  await sidebar.getByRole("button", { name: "Hoje" }).click();
  await expect(page.getByRole("region", { name: "Atrasadas" })).toContainText("Levar o lixo");
  const today = page.getByRole("region", { name: "Hoje" }).last();
  await expect(today).toContainText("Pagar luz");
  await page.getByRole("button", { name: "Concluir Levar o lixo" }).click();
  await expect(page.getByRole("region", { name: "Atrasadas" })).toHaveCount(0);

  await page.setViewportSize({ width: 360, height: 780 });
  for (const view of ["today", "calendar"]) {
    await page.goto(`/?view=${view}`);
    await expect(page.getByTestId("task-card").first()).toBeVisible();
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    );
    expect(overflow).toBeLessThanOrEqual(0);
  }
});

test("privacidade e exclusão de conta abrem sem login, em um endereço próprio", async ({ page }) => {
  await page.goto("/privacidade/");
  await expect(page).toHaveTitle("Política de privacidade do Chiaro");
  await expect(page.getByText("chiaro-tasks@protonmail.com").first()).toBeVisible();
  await page.getByRole("link", { name: "Como excluir sua conta" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Excluir sua conta do Chiaro");

  await page.goto("/excluir-conta/?lang=en-US");
  await expect(page).toHaveTitle("Delete your Chiaro account");
  await page.getByRole("link", { name: "Open Chiaro", exact: true }).last().click();
  await expect(page.getByRole("button", { name: "Configurações" })).toBeVisible();
});
