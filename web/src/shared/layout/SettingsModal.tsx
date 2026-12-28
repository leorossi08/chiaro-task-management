import { useTranslation } from "react-i18next";
import { LanguageToggle } from "../i18n/LanguageToggle";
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
    </Modal>
  );
}
