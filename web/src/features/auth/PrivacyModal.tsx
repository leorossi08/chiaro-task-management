import { useTranslation } from "react-i18next";
import { Modal } from "../../shared/ui/Modal";
import { PrivacySections } from "./PrivacySections";

export function PrivacyModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { t } = useTranslation();

  return (
    <Modal open={open} title={t("privacy.title")} onClose={onClose}>
      <PrivacySections />
    </Modal>
  );
}
