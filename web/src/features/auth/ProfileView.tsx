import {
  Check,
  ChevronRight,
  Languages,
  LogOut,
  Palette,
  Pencil,
  X,
  type LucideIcon,
} from "lucide-react";
import { useCallback, useState, type FormEvent, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { getActiveLanguage, isSupportedLanguage } from "../../shared/i18n";
import { translateApiError } from "../../shared/i18n/errors";
import { LanguageFlag, LanguageToggle } from "../../shared/i18n/LanguageToggle";
import { setTheme, useScene, useTheme } from "../../shared/theme/theme";
import { FontSizePicker } from "../../shared/theme/FontSizePicker";
import { SceneIcon } from "../../shared/theme/SceneIcon";
import { ScenePicker } from "../../shared/theme/ScenePicker";
import { TimeFormatPicker } from "../../shared/theme/TimeFormatPicker";
import { TonePicker } from "../../shared/theme/TonePicker";
import { Button } from "../../shared/ui/Button";
import { Input } from "../../shared/ui/Input";
import { Modal } from "../../shared/ui/Modal";
import { AccountData } from "./AccountData";
import { useAuth } from "./AuthContext";
import { ReminderPicker } from "./ReminderPicker";
import { TwoFactorSection } from "./TwoFactorSection";

const LANGUAGE_KEYS = { "pt-BR": "ptBR", "en-US": "enUS", "it-IT": "itIT" } as const;

function PickerRow(props: {
  icon: LucideIcon;
  label: string;
  detail: string;
  /** A small drawing of the current choice, before its name. */
  mark: ReactNode;
  onClick: () => void;
}) {
  const { icon: Icon, label, detail, mark, onClick } = props;
  return (
    <button
      type="button"
      onClick={onClick}
      aria-haspopup="dialog"
      className="flex min-h-13 w-full cursor-pointer touch-manipulation items-center gap-3 rounded-[8px] border border-line bg-surface px-3 py-2 text-left"
    >
      <Icon className="h-5 w-5 shrink-0 text-muted" />
      <span className="flex-1 text-sm text-fg">{label}</span>
      <span className="flex items-center gap-1.5 text-right font-mono text-xs text-muted">
        {mark}
        {detail}
      </span>
      <ChevronRight className="h-4 w-4 shrink-0 text-subtle" />
    </button>
  );
}

interface ProfileViewProps {
  onUpdated: (message: string) => void;
}

/** Full-screen Profile & Settings view for mobile web, matching the Chiaro mobile app. */
export function ProfileView({ onUpdated }: ProfileViewProps) {
  const { user, updateName, logout } = useAuth();
  const { t, i18n } = useTranslation();
  const { theme, tone } = useTheme();
  const scene = useScene();
  const language = isSupportedLanguage(i18n.language) ? i18n.language : getActiveLanguage();
  const [picking, setPicking] = useState<"appearance" | "language" | null>(null);
  const closePicker = useCallback(() => setPicking(null), []);
  const [editingName, setEditingName] = useState(false);
  const [name, setName] = useState(user?.name ?? "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!user) return null;

  async function handleSaveName(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setSaving(true);
    try {
      await updateName(name);
      onUpdated(t("auth.profile.updatedToast"));
      setEditingName(false);
    } catch (err) {
      setError(translateApiError(err, t));
    } finally {
      setSaving(false);
    }
  }

  return (
    <section
      aria-label={t("auth.profile.title")}
      className="flex flex-1 flex-col gap-6 pb-6"
    >
      {/* Identity */}
      <div className="flex flex-col gap-2">
        {editingName ? (
          <form onSubmit={handleSaveName} className="flex flex-col gap-2">
            <div className="flex items-end gap-2">
              <div className="min-w-0 flex-1">
                <Input
                  id="mobile-profile-name"
                  label={t("auth.fields.name")}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                  minLength={2}
                  maxLength={80}
                  autoFocus
                />
              </div>
              <Button
                type="submit"
                variant="primary"
                disabled={saving}
                aria-label={t("common.save")}
                className="h-11 w-11 shrink-0 !px-0"
              >
                <Check className="h-4 w-4" />
              </Button>
              <Button
                type="button"
                variant="secondary"
                onClick={() => {
                  setName(user.name);
                  setError(null);
                  setEditingName(false);
                }}
                aria-label={t("common.cancel")}
                className="h-11 w-11 shrink-0 !px-0"
              >
                <X className="h-4 w-4" />
              </Button>
            </div>
            {error ? <p className="text-xs text-danger">{error}</p> : null}
          </form>
        ) : (
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <h2 className="truncate text-xl font-semibold text-fg">{user.name}</h2>
              <p className="truncate text-sm text-muted">{user.email}</p>
            </div>
            <button
              type="button"
              onClick={() => {
                setName(user.name);
                setEditingName(true);
              }}
              aria-label={t("auth.fields.name")}
              className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-[8px] border border-line text-muted hover:text-fg cursor-pointer touch-manipulation"
            >
              <Pencil className="h-4 w-4" />
            </button>
          </div>
        )}
      </div>

      {/* Look and language: one line each, the options open on tap */}
      <div className="flex flex-col gap-2">
        <PickerRow
          icon={Palette}
          label={t("theme.appearance")}
          detail={
            scene === "none"
              ? t(`theme.tones.${tone}`)
              : `${t(`theme.tones.${tone}`)} · ${t(`theme.scenes.${scene}`)}`
          }
          mark={<SceneIcon scene={scene} />}
          onClick={() => setPicking("appearance")}
        />
        <PickerRow
          icon={Languages}
          label={t("language.title")}
          detail={t(`language.${LANGUAGE_KEYS[language]}.label`)}
          mark={<LanguageFlag language={language} />}
          onClick={() => setPicking("language")}
        />
      </div>

      <Modal
        open={picking === "appearance"}
        title={t("theme.appearance")}
        onClose={closePicker}
      >
        <h3 className="mb-2 text-sm font-medium text-fg">{t("theme.title")}</h3>
        <div
          role="group"
          aria-label={t("theme.title")}
          className="grid grid-cols-2 gap-1 rounded-[8px] border border-line bg-surface p-1"
        >
          {(["light", "dark"] as const).map((value) => (
            <button
              key={value}
              type="button"
              aria-pressed={theme === value}
              onClick={() => setTheme(value)}
              className={`h-10 rounded-[6px] text-sm font-medium transition-colors cursor-pointer touch-manipulation ${
                theme === value ? "bg-fg text-bg" : "text-muted hover:text-fg"
              }`}
            >
              {t(`theme.${value}`)}
            </button>
          ))}
        </div>
        <h3 className="mt-5 mb-2 text-sm font-medium text-fg">{t("theme.background")}</h3>
        <TonePicker />
        <h3 className="mt-5 mb-2 text-sm font-medium text-fg">{t("theme.scene")}</h3>
        <ScenePicker />
      </Modal>
      <Modal open={picking === "language"} title={t("language.title")} onClose={closePicker}>
        <LanguageToggle fullLabels />
      </Modal>

      {/* Font size */}
      <div className="flex flex-col gap-2">
        <span className="font-mono text-xs uppercase tracking-wider text-muted">
          {t("theme.fontSize")}
        </span>
        <FontSizePicker />
      </div>

      {/* Time format */}
      <div className="flex flex-col gap-2">
        <span className="font-mono text-xs uppercase tracking-wider text-muted">
          {t("timePicker.format")}
        </span>
        <TimeFormatPicker />
      </div>

      {/* Reminders */}
      <div className="flex flex-col gap-2">
        <span className="font-mono text-xs uppercase tracking-wider text-muted">
          {t("tasks.reminder.title")}
        </span>
        <ReminderPicker />
      </div>

      <TwoFactorSection />

      {/* Account Data (Export, Privacy, Delete) */}
      <AccountData />

      {/* Logout */}
      <div className="border-t border-line pt-4">
        <Button
          variant="danger"
          className="w-full"
          onClick={() => void logout()}
        >
          <LogOut className="h-4 w-4" />
          {t("auth.profile.logout")}
        </Button>
      </div>

      <p className="font-mono text-xs text-subtle">
        {t("app.brand")} · {t("app.version")}
      </p>
    </section>
  );
}
