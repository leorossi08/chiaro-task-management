import { useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import { translateApiError } from "../../shared/i18n/errors";
import { Button } from "../../shared/ui/Button";
import { Input } from "../../shared/ui/Input";
import { exportData } from "./api";
import { useAuth } from "./AuthContext";
import { PrivacyModal } from "./PrivacyModal";

export function AccountData() {
  const { deleteAccount } = useAuth();
  const { t } = useTranslation();
  const [privacyOpen, setPrivacyOpen] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function run(action: () => Promise<void>) {
    setError(null);
    setBusy(true);
    try {
      await action();
    } catch (err) {
      setError(translateApiError(err, t));
    } finally {
      setBusy(false);
    }
  }

  async function download() {
    const blob = new Blob([JSON.stringify(await exportData(), null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "chiaro-data.json";
    link.click();
    URL.revokeObjectURL(url);
  }

  function handleDelete(event: FormEvent) {
    event.preventDefault();
    void run(() => deleteAccount(password));
  }

  return (
    <div className="mt-4 flex flex-col gap-3 border-t border-[#262626] pt-4">
      <p className="font-mono text-xs uppercase tracking-wider text-[#a1a1aa]">
        {t("privacy.yourData")}
      </p>
      <div className="flex flex-wrap gap-2">
        <Button size="sm" disabled={busy} onClick={() => void run(download)}>
          {t("privacy.export")}
        </Button>
        <Button size="sm" variant="ghost" onClick={() => setPrivacyOpen(true)}>
          {t("privacy.title")}
        </Button>
        <Button size="sm" variant="danger" onClick={() => setConfirming((value) => !value)}>
          {t("privacy.deleteAccount")}
        </Button>
      </div>

      {confirming ? (
        <form onSubmit={handleDelete} className="flex flex-col gap-3">
          <p className="text-xs text-[#f87171]">{t("privacy.deleteWarning")}</p>
          <Input
            id="delete-password"
            label={t("auth.fields.password")}
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            autoComplete="current-password"
          />
          <Button type="submit" size="sm" variant="danger" disabled={busy}>
            {t("privacy.deleteConfirm")}
          </Button>
        </form>
      ) : null}

      {error ? (
        <p role="alert" className="text-xs text-[#f87171]">
          {error}
        </p>
      ) : null}
      <PrivacyModal open={privacyOpen} onClose={() => setPrivacyOpen(false)} />
    </div>
  );
}
