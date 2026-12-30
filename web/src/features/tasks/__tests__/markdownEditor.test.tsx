import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { I18nextProvider } from "react-i18next";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import i18n from "../../../shared/i18n";
import { RawMarkdownEditor } from "../RawMarkdownEditor";

const onSubmit = vi.fn();

function Harness() {
  const [value, setValue] = useState("");
  return (
    <I18nextProvider i18n={i18n}>
      <form onSubmit={onSubmit}>
        <RawMarkdownEditor
          id="field"
          label="Texto"
          rows={3}
          placeholder=""
          value={value}
          onChange={setValue}
        />
      </form>
    </I18nextProvider>
  );
}

describe("raw markdown editor", () => {
  afterEach(cleanup);

  beforeEach(async () => {
    onSubmit.mockClear();
    await i18n.changeLanguage("pt-BR");
  });

  it("previews unsaved text and returns to the same draft, focused", async () => {
    const user = userEvent.setup();
    render(<Harness />);
    const field = screen.getByLabelText("Texto");
    await user.type(field, "## Plano");

    await user.click(screen.getByRole("button", { name: "Preview" }));
    expect(await screen.findByRole("heading", { name: "Plano" })).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Raw" }));
    expect(screen.queryByRole("heading", { name: "Plano" })).toBeNull();
    expect(field).toHaveValue("## Plano");
    expect(field).toHaveFocus();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("formats the selected text with a button, without sending the form", async () => {
    const user = userEvent.setup();
    render(<Harness />);
    const field = screen.getByLabelText<HTMLTextAreaElement>("Texto");
    await user.type(field, "pagar luz");
    field.setSelectionRange(6, 9);

    await user.click(screen.getByRole("button", { name: "Negrito" }));
    expect(field).toHaveValue("pagar **luz**");
    expect(field).toHaveFocus();
    expect(field.value.slice(field.selectionStart, field.selectionEnd)).toBe("luz");

    await user.keyboard("{Control>}b{/Control}");
    expect(field).toHaveValue("pagar luz");
    await user.click(screen.getByRole("button", { name: "Caixa de seleção" }));
    expect(field).toHaveValue("- [ ] pagar luz");
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("says so when there is nothing to preview", async () => {
    const user = userEvent.setup();
    render(<Harness />);
    await user.click(screen.getByRole("button", { name: "Preview" }));
    expect(screen.getByText("Nada para visualizar ainda.")).toBeInTheDocument();
  });
});
