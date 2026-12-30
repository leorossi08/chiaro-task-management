import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { I18nextProvider } from "react-i18next";
import { afterEach, describe, expect, it, vi } from "vitest";
import i18n from "../../../shared/i18n";
import { checklistProgress, toggleChecklistItem } from "../../../shared/lib/checklist";
import Markdown from "../Markdown";
import { DetailsModal } from "../DetailsModal";
import type { Task } from "../types";

const TEXT = "- [ ] um\n  - [x] dois\n> 1. [ ] três\n\n```\n- [ ] código\n```\n- [ ]";

describe("checklist", () => {
  afterEach(cleanup);

  it("counts the boxes outside of code", () => {
    expect(checklistProgress(TEXT)).toEqual({ done: 1, total: 3 });
    expect(checklistProgress("sem lista")).toEqual({ done: 0, total: 0 });
  });

  it("ticks the box that was clicked", async () => {
    const onToggle = vi.fn();
    render(<Markdown source={TEXT} onToggle={onToggle} />);
    await userEvent.click(screen.getByRole("checkbox", { name: /três/ }));
    const next = toggleChecklistItem(TEXT, onToggle.mock.calls[0]![0] as number);
    expect(next).toBe(TEXT.replace("[ ] três", "[x] três"));
  });

  it("saves each tick quietly and undoes it when saving fails", async () => {
    await i18n.changeLanguage("pt-BR");
    const user = userEvent.setup();
    const onSave = vi.fn().mockResolvedValueOnce(undefined).mockRejectedValueOnce(new Error("x"));
    const task = { id: "1", title: "T", description: "- [ ] um\n- [ ] dois" } as Task;
    render(
      <I18nextProvider i18n={i18n}>
        <DetailsModal task={task} onClose={() => {}} onSave={onSave} />
      </I18nextProvider>,
    );
    const [first, second] = await screen.findAllByRole("checkbox");
    await user.click(first!);
    expect(onSave).toHaveBeenLastCalledWith("1", "- [x] um\n- [ ] dois", true);
    await user.click(second!);
    await vi.waitFor(() => expect(screen.getAllByRole("checkbox")[1]).not.toBeChecked());
    expect(screen.getAllByRole("checkbox")[0]).toBeChecked();
  });
});
