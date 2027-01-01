import { ReminderPicker } from "../../features/auth/ReminderPicker";
import { useTranslation } from "react-i18next";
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

export function SettingsModal({ open, onClose }: SettingsModalProps) {
  const { t } = useTranslation();

  return (
    <Modal open={open} title={t("navigation.settings")} onClose={onClose}>
      <h3 className="mb-2 text-sm font-medium text-fg">{t("language.title")}</h3>
      <LanguageToggle fullLabels />
      <h3 className="mt-5 mb-2 text-sm font-medium text-fg">{t("theme.background")}</h3>
      <TonePicker />
      <h3 className="mt-5 mb-2 text-sm font-medium text-fg">{t("theme.scene")}</h3>
      <ScenePicker />
      <h3 className="mt-5 mb-2 text-sm font-medium text-fg">{t("theme.fontSize")}</h3>
      <FontSizePicker />
      <h3 className="mt-5 mb-2 text-sm font-medium text-fg">{t("timePicker.format")}</h3>
      <TimeFormatPicker />
      <h3 className="mt-5 mb-2 text-sm font-medium text-fg">{t("tasks.reminder.title")}</h3>
      <ReminderPicker />
    </Modal>
  );
}
