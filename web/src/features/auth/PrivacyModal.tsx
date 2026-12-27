import { useTranslation } from "react-i18next";
import { Modal } from "../../shared/ui/Modal";

export const PRIVACY_CONTACT_EMAIL = "rossidouradoleonardo@gmail.com";

const SECTIONS = ["who", "data", "why", "where", "retention", "rights"] as const;

export function PrivacyModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { t } = useTranslation();

  return (
    <Modal open={open} title={t("privacy.title")} onClose={onClose}>
      <div className="flex flex-col gap-4 text-sm text-[#a1a1aa]">
        {SECTIONS.map((section) => (
          <section key={section}>
            <h3 className="mb-1 font-semibold text-[#fafafa]">
              {t(`privacy.sections.${section}.title`)}
            </h3>
            <p>{t(`privacy.sections.${section}.body`, { email: PRIVACY_CONTACT_EMAIL })}</p>
          </section>
        ))}
        <p className="font-mono text-xs">{t("privacy.updatedAt")}</p>
      </div>
    </Modal>
  );
}
