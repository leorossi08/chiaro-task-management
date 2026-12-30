import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { I18nextProvider } from "react-i18next";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import i18n from "../../../shared/i18n";
import { MarkdownEditor } from "../MarkdownEditor";
import { tidyMarkdown } from "../markdownFidelity";

const onChange = vi.fn();

function Harness({ initial = "" }: { initial?: string }) {
  const [value, setValue] = useState(initial);
  return (
    <I18nextProvider i18n={i18n}>
      <MarkdownEditor
        id="field"
        label="Texto"
        rows={3}
        placeholder=""
        value={value}
        onChange={(next) => {
          onChange(next);
          setValue(next);
        }}
      />
    </I18nextProvider>
  );
}

const editor = () => screen.findByRole("textbox", { name: "Texto" });

describe("visual editor", () => {
  afterEach(cleanup);

  beforeEach(async () => {
    onChange.mockClear();
    await i18n.changeLanguage("pt-BR");
  });

  it("shows the text formatted, without its signs, and does not rewrite it", async () => {
    render(<Harness initial={"## Plano\n* **um**\n* R&D e main_file"} />);
    const field = await editor();
    expect(field.querySelector("h2")?.textContent).toBe("Plano");
    expect(field.querySelector("strong")?.textContent).toBe("um");
    expect(field.textContent).not.toMatch(/[#*]/);
    expect(onChange).not.toHaveBeenCalled();
  });

  it("saves a ticked box as Markdown", async () => {
    const user = userEvent.setup();
    render(<Harness initial={"- [ ] pagar R&D\n- [x] main_file"} />);
    await editor();
    await user.click(screen.getAllByRole("checkbox")[0]!);
    expect(onChange).toHaveBeenLastCalledWith("- [x] pagar R&D\n- [x] main_file");
  });

  it("turns a line into a checklist with its button", async () => {
    const user = userEvent.setup();
    render(<Harness initial="pagar luz" />);
    await editor();
    await user.click(screen.getByRole("button", { name: "Caixa de seleção" }));
    expect(onChange).toHaveBeenLastCalledWith("- [ ] pagar luz");
    // The editor scrolls to the cursor one frame after the focus: that has to work here too.
    await new Promise((done) => requestAnimationFrame(done));
  });

  it.each(["![foto](https://x.test/a.png)", "<div>oi</div>", "texto[^1]\n\n[^1]: nota"])(
    "keeps %j as Markdown instead of losing it",
    async (initial) => {
      render(<Harness initial={initial} />);
      await waitFor(() => expect(screen.getByRole("button", { name: "Raw" })).toBeInTheDocument());
      expect(screen.getByLabelText("Texto")).toHaveValue(initial);
      expect(onChange).not.toHaveBeenCalled();
    },
  );

  it("writes signs the way a person would, only when the meaning stays", () => {
    expect(tidyMarkdown("R&amp;D &lt; main\\_file \\[a\\] [https://x.test](https://x.test)")).toBe(
      "R&D < main_file [a] https://x.test",
    );
    expect(tidyMarkdown("&lt;b&gt;oi&lt;/b&gt; \\_x\\_")).toBe("&lt;b>oi&lt;/b> \\_x_");
    expect(tidyMarkdown("- [ ] um\n- [ ] \n\n")).toBe("- [ ] um");
  });
});
