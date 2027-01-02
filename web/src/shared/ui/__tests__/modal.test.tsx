import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import "../../i18n";
import { Modal } from "../Modal";

describe("Modal mobile viewport lifecycle", () => {
  const scrollToSpy = vi.fn();

  beforeEach(() => {
    scrollToSpy.mockReset();
    vi.stubGlobal("scrollTo", scrollToSpy);
    Object.defineProperty(window, "scrollY", { value: 0, writable: true, configurable: true });
    document.documentElement.style.overflow = "";
    document.body.style.overflow = "";
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it("locks background scroll while open, blurs focused inputs on close, and restores scroll", () => {
    Object.defineProperty(window, "scrollY", { value: 120, writable: true, configurable: true });

    const { rerender } = render(
      <Modal open title="Edit card" onClose={() => {}}>
        <input aria-label="Title" autoFocus />
      </Modal>,
    );

    expect(document.documentElement.style.overflow).toBe("hidden");
    expect(document.body.style.overflow).toBe("hidden");

    const input = screen.getByLabelText("Title");
    input.focus();
    expect(document.activeElement).toBe(input);
    const blurSpy = vi.spyOn(input, "blur");

    rerender(
      <Modal open={false} title="Edit card" onClose={() => {}}>
        <input aria-label="Title" autoFocus />
      </Modal>,
    );

    expect(blurSpy).toHaveBeenCalledTimes(1);
    expect(document.documentElement.style.overflow).toBe("");
    expect(document.body.style.overflow).toBe("");
    expect(scrollToSpy).toHaveBeenCalledWith(0, 120);
  });

  it("keeps scroll locked across back-to-back modals and restores when the last one closes", () => {
    const { rerender } = render(
      <>
        <Modal open title="Projects" onClose={() => {}}>
          <p>List</p>
        </Modal>
        <Modal open={false} title="Edit project" onClose={() => {}}>
          <input aria-label="Project name" />
        </Modal>
      </>,
    );

    expect(document.body.style.overflow).toBe("hidden");

    // Simulate closing the project list sheet and opening the edit project modal in one render.
    rerender(
      <>
        <Modal open={false} title="Projects" onClose={() => {}}>
          <p>List</p>
        </Modal>
        <Modal open title="Edit project" onClose={() => {}}>
          <input aria-label="Project name" />
        </Modal>
      </>,
    );

    expect(document.documentElement.style.overflow).toBe("hidden");
    expect(document.body.style.overflow).toBe("hidden");

    rerender(
      <>
        <Modal open={false} title="Projects" onClose={() => {}}>
          <p>List</p>
        </Modal>
        <Modal open={false} title="Edit project" onClose={() => {}}>
          <input aria-label="Project name" />
        </Modal>
      </>,
    );

    expect(document.documentElement.style.overflow).toBe("");
    expect(document.body.style.overflow).toBe("");
  });

  it("re-syncs scroll position when visualViewport resizes after keyboard dismissal", () => {
    const listeners = new Map<string, Set<EventListener>>();
    const mockViewport = {
      addEventListener: vi.fn((type: string, fn: EventListener) => {
        if (!listeners.has(type)) listeners.set(type, new Set());
        listeners.get(type)!.add(fn);
      }),
      removeEventListener: vi.fn((type: string, fn: EventListener) => {
        listeners.get(type)?.delete(fn);
      }),
    };
    Object.defineProperty(window, "visualViewport", {
      value: mockViewport,
      configurable: true,
    });
    Object.defineProperty(window, "scrollY", { value: 48, writable: true, configurable: true });

    const { rerender } = render(
      <Modal open title="Edit card" onClose={() => {}}>
        <input aria-label="Title" />
      </Modal>,
    );

    rerender(
      <Modal open={false} title="Edit card" onClose={() => {}}>
        <input aria-label="Title" />
      </Modal>,
    );

    scrollToSpy.mockClear();
    for (const listener of listeners.get("resize") ?? []) {
      listener(new Event("resize"));
    }
    expect(scrollToSpy).toHaveBeenCalledWith(0, 48);

    // User touch cancels further forced scroll restoration.
    window.dispatchEvent(new Event("touchstart"));
    expect(mockViewport.removeEventListener).toHaveBeenCalled();

    Object.defineProperty(window, "visualViewport", {
      value: undefined,
      configurable: true,
    });
  });
});
