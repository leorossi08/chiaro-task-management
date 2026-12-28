import { expect, test } from "vitest";
import { forgetAccount } from "../localData";

test("forgets the deleted account and keeps everything else", () => {
  const gone = ["chiaro.pomodoro", "chiaro.project", "chiaro.focus.ana"];
  const kept = ["chiaro.theme", "chiaro.focus.bia"];
  for (const key of [...gone, ...kept]) window.localStorage.setItem(key, "x");

  forgetAccount("ana");

  for (const key of gone) expect(window.localStorage.getItem(key)).toBeNull();
  for (const key of kept) expect(window.localStorage.getItem(key)).toBe("x");
});
