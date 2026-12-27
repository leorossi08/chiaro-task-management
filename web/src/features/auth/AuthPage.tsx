import { useState, type FormEvent } from "react";
import { ApiError } from "../../shared/lib/api";
import { Button } from "../../shared/ui/Button";
import { Input } from "../../shared/ui/Input";
import { useAuth } from "./AuthContext";

export function AuthPage() {
  const { login, register } = useAuth();
  const [mode, setMode] = useState<"login" | "register">("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      if (mode === "login") {
        await login(email, password);
      } else {
        await register(name, email, password);
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Erro ao autenticar.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="flex min-h-[100dvh] flex-col items-center justify-center bg-black px-4 py-8 pt-safe pb-safe">
      <div className="w-full max-w-sm">
        <div className="mb-6 sm:mb-8">
          <h1 className="text-2xl font-semibold tracking-tight text-[#fafafa]">Chiaro</h1>
          <p className="mt-1.5 text-sm text-[#a1a1aa]">Tarefas claras, um passo de cada vez.</p>
        </div>

        <div className="rounded-[8px] border border-[#262626] bg-[#0a0a0a] p-5 sm:p-6">
          <div className="mb-5 sm:mb-6 flex gap-2 border-b border-[#262626] pb-4">
            <Button
              variant={mode === "login" ? "primary" : "secondary"}
              size="sm"
              className="flex-1"
              onClick={() => {
                setMode("login");
                setError(null);
              }}
            >
              Entrar
            </Button>
            <Button
              variant={mode === "register" ? "primary" : "secondary"}
              size="sm"
              className="flex-1"
              onClick={() => {
                setMode("register");
                setError(null);
              }}
            >
              Criar conta
            </Button>
          </div>

          <form onSubmit={handleSubmit} className="flex flex-col gap-4">
            {mode === "register" ? (
              <Input
                id="auth-name"
                label="Nome"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Seu nome"
                required
                minLength={2}
                maxLength={80}
                autoComplete="name"
              />
            ) : null}

            <Input
              id="auth-email"
              label="E-mail"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="voce@exemplo.com"
              required
              autoComplete="email"
            />

            <Input
              id="auth-password"
              label="Senha"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={mode === "register" ? "Mínimo 8 caracteres" : "Sua senha"}
              required
              minLength={mode === "register" ? 8 : 1}
              autoComplete={mode === "login" ? "current-password" : "new-password"}
            />

            {error ? (
              <p
                role="alert"
                className="rounded-[8px] border border-[#7f1d1d] bg-[#140707] px-3 py-2 text-xs text-[#f87171]"
              >
                {error}
              </p>
            ) : null}

            <Button type="submit" variant="primary" disabled={submitting} className="mt-1 w-full">
              {submitting
                ? "Aguarde..."
                : mode === "login"
                  ? "Entrar no quadro"
                  : "Criar conta"}
            </Button>
          </form>
        </div>
      </div>
    </div>
  );
}
