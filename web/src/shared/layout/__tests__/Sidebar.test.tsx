import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { I18nextProvider } from "react-i18next";
import { beforeEach, describe, expect, it } from "vitest";
import i18n, { changeAppLanguage } from "../../i18n";
import { Sidebar } from "../Sidebar";

function SidebarHarness() {
  const [collapsed, setCollapsed] = useState(false);
  return (
    <I18nextProvider i18n={i18n}>
      <Sidebar
        collapsed={collapsed}
        mobileOpen={false}
        activeView="board"
        overdueActive={false}
        selectedTag=""
        tags={["api", "docs"]}
        activeTasksCount={5}
        overdueTasksCount={1}
        userName="Léo Rossi"
        onToggleCollapsed={() => setCollapsed((prev) => !prev)}
        onExpandDesktop={() => setCollapsed(false)}
        onCloseMobile={() => undefined}
        onSelectBoard={() => undefined}
        onSelectOverdue={() => undefined}
        onSelectToday={() => undefined}
        onSelectCalendar={() => undefined}
        onSelectStats={() => undefined}
        onSelectTrash={() => undefined}
        onSelectTag={() => undefined}
        onOpenShortcuts={() => undefined}
        onOpenSettings={() => undefined}
        onOpenProfile={() => undefined}
      />
    </I18nextProvider>
  );
}

describe("Sidebar accordion", () => {
  beforeEach(async () => {
    await changeAppLanguage("pt-BR");
  });

  it("expands and collapses desktop sidebar and inner tags section", async () => {
    const user = userEvent.setup();
    render(<SidebarHarness />);

    const aside = screen.getByTestId("desktop-sidebar");
    expect(aside).toHaveAttribute("data-collapsed", "false");
    expect(screen.getByText("api")).toBeInTheDocument();

    // Collapse inner Tags accordion
    await user.click(screen.getByRole("button", { name: "Tags" }));
    expect(screen.queryByText("api")).not.toBeInTheDocument();

    // Re-open Tags accordion
    await user.click(screen.getByRole("button", { name: "Tags" }));
    expect(screen.getByText("api")).toBeInTheDocument();

    // Collapse entire desktop sidebar
    await user.click(screen.getByRole("button", { name: "Recolher menu lateral" }));
    expect(aside).toHaveAttribute("data-collapsed", "true");

    // Expand desktop sidebar again
    await user.click(screen.getByRole("button", { name: "Expandir menu lateral" }));
    expect(aside).toHaveAttribute("data-collapsed", "false");
  });
});
