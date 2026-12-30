import { Lock, LogOut } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import { translateApiError } from "../../shared/i18n/errors";
import { Button } from "../../shared/ui/Button";
import { Input } from "../../shared/ui/Input";
import { Modal } from "../../shared/ui/Modal";
import { AccountData } from "./AccountData";
import { useAuth } from "./AuthContext";
import { TwoFactorSection } from "./TwoFactorSection";

interface ProfileModalProps {
  open: boolean;
  onClose: () => void;
  onUpdated: (message: string) => void;
}

export function ProfileModal({ open, onClose, onUpdated }: ProfileModalProps) {
  const { user, updateName, logout } = useAuth();
  const { t } = useTranslation();
  const [name, setName] = useState(user?.name ?? "");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open && user) {
      setName(user.name);
      setError(null);
    }
  }, [open, user]);

  if (!user) return null;

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setSaving(true);
    try {
      await updateName(name);
      onUpdated(t("auth.profile.updatedToast"));
      onClose();
    } catch (err) {
      setError(translateApiError(err, t));
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal open={open} title={t("auth.profile.title")} onClose={onClose}>
      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <Input
          id="profile-name"
          label={t("auth.fields.name")}
          value={name}
          onChange={(e) => setName(e.target.value)}
          required
          minLength={2}
          maxLength={80}
        />

        <div className="flex flex-col gap-1.5">
          <Input
            id="profile-email"
            label={t("auth.fields.email")}
            value={user.email}
            disabled
            className="cursor-not-allowed border-dashed !text-subtle"
          />
          <p className="flex items-center gap-1.5 text-xs text-subtle">
            <Lock className="h-3 w-3" />
            {t("auth.profile.emailLocked")}
          </p>
        </div>

        {error ? <p className="text-xs text-danger">{error}</p> : null}

        <div className="mt-2 flex items-center justify-end gap-2 border-t border-line pt-4">
          <Button variant="secondary" size="sm" onClick={onClose}>
            {t("common.cancel")}
          </Button>
          <Button type="submit" variant="primary" size="sm" disabled={saving}>
            {saving ? t("common.saving") : t("common.save")}
          </Button>
        </div>
      </form>
      <TwoFactorSection />
      <AccountData />
      <div className="mt-4 border-t border-line pt-4">
        <Button
          variant="danger"
          size="sm"
          className="w-full"
          onClick={() => {
            void logout();
            onClose();
          }}
        >
          <LogOut className="h-3.5 w-3.5" />
          {t("auth.profile.logout")}
        </Button>
      </div>
    </Modal>
  );
}
