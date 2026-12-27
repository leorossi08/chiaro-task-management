import { useTranslation } from "react-i18next";
import { Modal } from "../../shared/ui/Modal";

interface ShortcutsModalProps {
  open: boolean;
  onClose: () => void;
}

const SHORTCUTS = [
  { key: "N", labelKey: "tasks.shortcuts.newTask" },
  { key: "/", labelKey: "tasks.shortcuts.focusSearch" },
  { key: "[", labelKey: "tasks.shortcuts.toggleSidebar" },
  { key: "?", labelKey: "tasks.shortcuts.toggleHelp" },
  { key: "Esc", labelKey: "tasks.shortcuts.closeModal" },
] as const;

export function ShortcutsModal({ open, onClose }: ShortcutsModalProps) {
  const { t } = useTranslation();

  return (
    <Modal open={open} title={t("tasks.shortcuts.title")} onClose={onClose}>
      <ul className="flex flex-col divide-y divide-line">
        {SHORTCUTS.map((item) => (
          <li key={item.key} className="flex items-center justify-between py-3 text-sm">
            <span className="text-muted">{t(item.labelKey)}</span>
            <kbd className="rounded-[6px] border border-line bg-bg px-2 py-0.5 font-mono text-xs text-fg">
              {item.key}
            </kbd>
          </li>
        ))}
      </ul>
    </Modal>
  );
}
