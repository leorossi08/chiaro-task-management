import "@testing-library/jest-dom/vitest";

// jsdom has no layout, and its ranges lack the two measuring methods. The editor asks for them
// when it scrolls to the cursor, one frame after it takes the focus, so a test that ran long
// enough for that frame failed.
if (typeof Range !== "undefined") {
  Range.prototype.getClientRects ??= () => [] as unknown as DOMRectList;
  Range.prototype.getBoundingClientRect ??= () => new DOMRect();
}

// jsdom does not implement window.scrollTo and logs an error whenever it is called.
if (typeof window !== "undefined") {
  window.scrollTo = () => {};
}
