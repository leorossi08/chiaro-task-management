import { cleanup, render } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, test, vi } from "vitest";
import "../../../shared/i18n";
import * as authApi from "../api";
import { ResetPasswordPage } from "../ResetPasswordPage";
import { clearEmailLink, readEmailLink } from "../resetLink";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

test("reads the token of the link and removes it from the address", () => {
  window.location.hash = "#reset=abc_123-X";
  expect(readEmailLink()).toEqual({ kind: "reset", token: "abc_123-X" });
  clearEmailLink();
  expect(window.location.hash).toBe("");
  expect(readEmailLink()).toBeNull();
});

test("reads the link that finishes signing up, with the dots of its token", () => {
  window.location.hash = "#confirm=eyJ.abc_1.X-2"; // gitleaks:allow (made-up token)
  const token = "eyJ.abc_1.X-2"; // gitleaks:allow (made-up token)
  expect(readEmailLink()).toEqual({ kind: "confirm", token });
  clearEmailLink();
});

test("the sign-up link asks for the name and the password", async () => {
  const signup = vi.fn(() => Promise.resolve());
  const reset = vi.spyOn(authApi, "resetPassword");
  const done = vi.fn();
  const user = userEvent.setup();
  render(<ResetPasswordPage token="abc" signup={signup} onDone={done} />);

  await user.type(document.querySelector("#confirm-name")!, "Ana");
  await user.type(document.querySelector("#reset-password")!, "senha-nova-22{Enter}");

  expect(signup).toHaveBeenCalledWith("Ana", "senha-nova-22");
  expect(reset).not.toHaveBeenCalled();
  expect(done).toHaveBeenCalledWith(true);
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
