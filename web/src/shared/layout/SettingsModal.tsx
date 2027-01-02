import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { useAuth } from "../../features/auth/AuthContext";
import { ReminderPicker } from "../../features/auth/ReminderPicker";
import { LanguageToggle } from "../i18n/LanguageToggle";
import { FontSizePicker } from "../theme/FontSizePicker";
import { ScenePicker } from "../theme/ScenePicker";
import { TimeFormatPicker } from "../theme/TimeFormatPicker";
import { TonePicker } from "../theme/TonePicker";
import { Modal } from "../ui/Modal";

interface SettingsModalProps {
  open: boolean;
  onClose: () => void;
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="border-t border-line py-4 first:border-t-0 first:pt-0 last:pb-0">
      <h3 className="mb-2 text-sm font-medium text-fg">{title}</h3>
      {children}
    </section>
  );
}

export function SettingsModal({ open, onClose }: SettingsModalProps) {
  const { t } = useTranslation();
  const { user } = useAuth();

  return (
    <Modal open={open} title={t("navigation.settings")} onClose={onClose}>
      <Section title={t("language.title")}>
        <LanguageToggle fullLabels />
      </Section>
      <Section title={t("theme.title")}>
        <TonePicker />
      </Section>
      <Section title={t("theme.scene")}>
        <ScenePicker />
      </Section>
      <Section title={t("theme.fontSize")}>
        <FontSizePicker />
      </Section>
      <Section title={t("timePicker.format")}>
        <TimeFormatPicker />
      </Section>
      {/* Reminders belong to the account. Without one, the title would stand alone. */}
      {user !== null ? (
        <Section title={t("tasks.reminder.title")}>
          <ReminderPicker />
        </Section>
      ) : null}
    </Modal>
  );
}
