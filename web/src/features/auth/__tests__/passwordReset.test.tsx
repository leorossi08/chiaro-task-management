import { cleanup, render } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, test, vi } from "vitest";
import "../../../shared/i18n";
import * as authApi from "../api";
import { ResetPasswordPage } from "../ResetPasswordPage";
import { clearResetToken, readResetToken } from "../resetLink";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

test("reads the token of the link and removes it from the address", () => {
  window.location.hash = "#reset=abc_123-X";
  expect(readResetToken()).toBe("abc_123-X");
  clearResetToken();
  expect(window.location.hash).toBe("");
  expect(readResetToken()).toBeNull();
});

test("sends the token with the new password", async () => {
  const send = vi.spyOn(authApi, "resetPassword").mockResolvedValue();
  const done = vi.fn();
  const user = userEvent.setup();
  render(<ResetPasswordPage token="abc" onDone={done} />);

  await user.type(document.querySelector("#reset-password")!, "senha-nova-22{Enter}");

  expect(send).toHaveBeenCalledWith({ token: "abc", password: "senha-nova-22" });
  expect(done).toHaveBeenCalledWith(true);
});
