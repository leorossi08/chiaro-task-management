import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import Markdown from "../Markdown";
import { plainText } from "../plainText";

describe("task details markdown", () => {
  it("renders markdown but never raw HTML, images or script links", () => {
    const { container } = render(
      <Markdown
        source={
          "# Plano\n\n<script>alert(1)</script>\n\n![foto](https://x.test/a.png) ![xss](javascript:alert(1)) ![data](data:text/html,<script>alert(1)</script>) [mau](javascript:alert(1))"
        }
      />,
    );
    expect(screen.getByRole("heading", { name: "Plano" })).toBeTruthy();
    expect(container.querySelector("script, img")).toBeNull();
    expect(container.innerHTML).not.toContain("javascript:");
    expect(container.innerHTML).not.toContain("data:text/html");
  });

  it("strips the symbols from the card preview", () => {
    expect(plainText("## Título\n- [x] **feito** em `main_file`")).toBe("Título feito em main_file");
  });
});
