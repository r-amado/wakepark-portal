"use client";

import { FormEvent, useEffect, useState } from "react";

export function LoginForm() {
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [step, setStep] = useState<"email" | "code">("email");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [mailConfigured, setMailConfigured] = useState(true);
  const [bootstrapOpen, setBootstrapOpen] = useState(false);
  const [bootstrapKey, setBootstrapKey] = useState("");

  useEffect(() => {
    fetch("/api/auth/status")
      .then((response) => response.json())
      .then((data: { mailConfigured?: boolean }) => setMailConfigured(Boolean(data.mailConfigured)))
      .catch(() => undefined);
  }, []);

  async function requestCode(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const response = await fetch("/api/auth/request-otp", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const data = (await response.json()) as { error?: string; message?: string; mailConfigured?: boolean };
      if (!response.ok) {
        setError(data.error || "Não foi possível pedir o código.");
        return;
      }
      setMailConfigured(data.mailConfigured !== false);
      setMessage(data.message || "Se o endereço estiver autorizado, receberá um código.");
      setStep("code");
    } catch {
      setError("Não foi possível contactar o servidor.");
    } finally {
      setBusy(false);
    }
  }

  async function verify(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/auth/verify-otp", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email, code }),
      });
      const data = (await response.json()) as { error?: string };
      if (!response.ok) {
        setError(data.error || "Código inválido ou expirado.");
        return;
      }
      window.location.href = "/";
    } catch {
      setError("Não foi possível validar o código.");
    } finally {
      setBusy(false);
    }
  }

  async function bootstrap(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/auth/bootstrap", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email, bootstrapKey }),
      });
      const data = (await response.json()) as { error?: string };
      if (!response.ok) {
        setError(data.error || "Não foi possível validar o acesso de administração.");
        return;
      }
      window.location.href = "/administracao";
    } catch {
      setError("Não foi possível concluir o arranque.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="login-wrap">
      <section className="login-card">
        <p className="eyebrow">Arquivo reservado</p>
        <h1>Wake Park de Setúbal</h1>
        <p className="lede">
          Linha temporal e arquivo documental, 2016–2026. O acesso é exclusivo a endereços autorizados
          da Mir Veika, Lda. e da Câmara Municipal de Setúbal.
        </p>

        {step === "email" ? (
          <form onSubmit={requestCode}>
            <div className="field">
              <label htmlFor="email">Endereço de correio eletrónico autorizado</label>
              <input
                id="email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                required
              />
            </div>
            <button className="btn" type="submit" disabled={busy}>
              {busy ? "A preparar…" : "Pedir código de acesso"}
            </button>
          </form>
        ) : (
          <form onSubmit={verify}>
            <div className="field">
              <label htmlFor="code">Código de 6 dígitos</label>
              <input
                id="code"
                inputMode="numeric"
                autoComplete="one-time-code"
                pattern="\d{6}"
                maxLength={6}
                value={code}
                onChange={(event) => setCode(event.target.value.replace(/\D/g, "").slice(0, 6))}
                required
              />
            </div>
            <div className="row">
              <button className="btn" type="submit" disabled={busy}>
                {busy ? "A validar…" : "Entrar"}
              </button>
              <button className="btn secondary" type="button" onClick={() => setStep("email")}>
                Usar outro endereço
              </button>
            </div>
          </form>
        )}

        {message ? <p className="note">{message}</p> : null}
        {error ? <p className="error">{error}</p> : null}

        {!mailConfigured ? (
          <p className="small" style={{ marginTop: 16 }}>
            O envio automático de códigos ainda não está ativo. Um administrador pode emitir um código
            de utilização única no painel de administração.
          </p>
        ) : null}

        {!mailConfigured ? (
          <p style={{ marginTop: 14 }}>
            <button className="linkish" type="button" onClick={() => setBootstrapOpen((value) => !value)}>
              Acesso de administração
            </button>
          </p>
        ) : null}

        {bootstrapOpen && !mailConfigured ? (
          <form onSubmit={bootstrap} style={{ marginTop: 12 }}>
            <div className="field">
              <label htmlFor="boot-email">Endereço de administrador</label>
              <input
                id="boot-email"
                type="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                required
              />
            </div>
            <div className="field">
              <label htmlFor="boot-key">Chave de arranque</label>
              <input
                id="boot-key"
                type="password"
                autoComplete="off"
                value={bootstrapKey}
                onChange={(event) => setBootstrapKey(event.target.value)}
                required
              />
            </div>
            <button className="btn secondary" type="submit" disabled={busy}>
              Entrar como administrador
            </button>
          </form>
        ) : null}
      </section>
    </main>
  );
}
