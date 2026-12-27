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
      <ul className="flex flex-col divide-y divide-[#262626]">
        {SHORTCUTS.map((item) => (
          <li key={item.key} className="flex items-center justify-between py-3 text-sm">
            <span className="text-[#a1a1aa]">{t(item.labelKey)}</span>
            <kbd className="rounded-[6px] border border-[#262626] bg-black px-2 py-0.5 font-mono text-xs text-[#fafafa]">
              {item.key}
            </kbd>
          </li>
        ))}
      </ul>
    </Modal>
  );
}
