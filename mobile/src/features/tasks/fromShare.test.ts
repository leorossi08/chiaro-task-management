import { expect, it } from "vitest";
import { taskFromShare } from "./fromShare";

it("uses a short text as the title, without repeating it in the details", () => {
  expect(taskFromShare("  Comprar pão \n")).toEqual({ title: "Comprar pão", description: "" });
});

it("takes the title from the first line with words and keeps everything in the details", () => {
  const text = "https://chiaro.app/a?b=1\n\nReceita de bolo https://x.io\nTrês ovos";
  expect(taskFromShare(text)).toEqual({ title: "Receita de bolo", description: text });
});

it("names a link alone after its site", () => {
  const link = "https://www.youtube.com/watch?v=abc";
  expect(taskFromShare(link)).toEqual({ title: "youtube.com", description: link });
});

it("respects the limits of the API", () => {
  const { title, description } = taskFromShare("a".repeat(12_000));
  expect(title).toHaveLength(160);
  expect(description).toHaveLength(10_000);
});
