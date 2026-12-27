import { Modal } from "../../shared/ui/Modal";

interface ShortcutsModalProps {
  open: boolean;
  onClose: () => void;
}

const SHORTCUTS = [
  { key: "N", description: "Criar nova tarefa" },
  { key: "/", description: "Focar na busca" },
  { key: "?", description: "Abrir ou fechar esta ajuda" },
  { key: "Esc", description: "Fechar janela aberta" },
];

export function ShortcutsModal({ open, onClose }: ShortcutsModalProps) {
  return (
    <Modal open={open} title="Atalhos de teclado" onClose={onClose}>
      <ul className="flex flex-col divide-y divide-[#262626]">
        {SHORTCUTS.map((item) => (
          <li key={item.key} className="flex items-center justify-between py-3 text-sm">
            <span className="text-[#a1a1aa]">{item.description}</span>
            <kbd className="rounded-[6px] border border-[#262626] bg-black px-2 py-0.5 font-mono text-xs text-[#fafafa]">
              {item.key}
            </kbd>
          </li>
        ))}
      </ul>
    </Modal>
  );
}
