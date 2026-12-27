import { LogOut } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { ApiError } from "../../shared/lib/api";
import { Button } from "../../shared/ui/Button";
import { Input } from "../../shared/ui/Input";
import { Modal } from "../../shared/ui/Modal";
import { useAuth } from "./AuthContext";

interface ProfileModalProps {
  open: boolean;
  onClose: () => void;
  onUpdated: (message: string) => void;
}

export function ProfileModal({ open, onClose, onUpdated }: ProfileModalProps) {
  const { user, updateName, logout } = useAuth();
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
      onUpdated("Perfil atualizado.");
      onClose();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Erro ao atualizar perfil.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal open={open} title="Perfil" onClose={onClose}>
      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <Input
          id="profile-name"
          label="Nome"
          value={name}
          onChange={(e) => setName(e.target.value)}
          required
          minLength={2}
          maxLength={80}
        />

        <Input id="profile-email" label="E-mail" value={user.email} disabled />

        {error ? <p className="text-xs text-[#f87171]">{error}</p> : null}

        <div className="mt-2 flex items-center justify-between border-t border-[#262626] pt-4">
          <Button
            variant="danger"
            size="sm"
            onClick={() => {
              void logout();
              onClose();
            }}
          >
            <LogOut className="h-3.5 w-3.5" />
            Sair
          </Button>
          <div className="flex items-center gap-2">
            <Button variant="secondary" size="sm" onClick={onClose}>
              Cancelar
            </Button>
            <Button type="submit" variant="primary" size="sm" disabled={saving}>
              {saving ? "Salvando..." : "Salvar"}
            </Button>
          </div>
        </div>
      </form>
    </Modal>
  );
}
