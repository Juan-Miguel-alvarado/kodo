"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { AlertCircle, Loader2, MailCheck } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

function translate(message: string): string {
  if (/invalid login credentials/i.test(message)) return "El correo o la contraseña no coinciden.";
  if (/already registered/i.test(message)) return "Ya existe una cuenta con ese correo. Entra con tu contraseña.";
  if (/password should be at least/i.test(message)) return "La contraseña debe tener al menos 8 caracteres.";
  if (/email not confirmed/i.test(message)) return "Primero confirma tu correo con el enlace que te enviamos.";
  if (/rate limit/i.test(message)) return "Hiciste muchos intentos. Espera unos minutos y vuelve a intentar.";
  if (/invalid/i.test(message) && /email/i.test(message)) return "Revisa que el correo esté bien escrito.";
  return "Algo salió mal. Inténtalo otra vez.";
}

export function AuthForm({ mode }: { mode: "entrar" | "registro" }) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [checkEmail, setCheckEmail] = useState(false);
  const isSignup = mode === "registro";

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (isSignup && password.length < 8) {
      setError("La contraseña debe tener al menos 8 caracteres.");
      return;
    }
    setBusy(true);
    const supabase = createClient();
    if (isSignup) {
      const { data, error } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: { emailRedirectTo: `${window.location.origin}/panel` },
      });
      setBusy(false);
      if (error) return setError(translate(error.message));
      if (!data.session) return setCheckEmail(true);
    } else {
      const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
      setBusy(false);
      if (error) return setError(translate(error.message));
    }
    router.replace("/panel");
    router.refresh();
  }

  if (checkEmail) {
    return (
      <div className="space-y-4 text-center" role="status">
        <MailCheck className="mx-auto size-8" aria-hidden="true" />
        <h2 className="text-lg font-semibold">Revisa tu correo</h2>
        <p className="text-sm text-muted-foreground">
          Te enviamos un enlace a <strong className="text-foreground">{email}</strong>. Ábrelo para activar tu cuenta y luego vuelve a entrar.
        </p>
        <Button asChild className="w-full">
          <Link href="/entrar">Ya lo confirmé, quiero entrar</Link>
        </Button>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="grid gap-4" noValidate>
      <div className="grid gap-2">
        <Label htmlFor="email">Correo electrónico</Label>
        <Input id="email" type="email" placeholder="tu@correo.com" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
      </div>
      <div className="grid gap-2">
        <Label htmlFor="password">Contraseña</Label>
        <Input
          id="password"
          type="password"
          autoComplete={isSignup ? "new-password" : "current-password"}
          required
          minLength={isSignup ? 8 : undefined}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          aria-describedby={isSignup ? "password-ayuda" : undefined}
        />
        {isSignup ? <p id="password-ayuda" className="text-xs text-muted-foreground">Mínimo 8 caracteres.</p> : null}
      </div>
      {error ? (
        <Alert variant="destructive">
          <AlertCircle />
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      ) : null}
      <Button type="submit" className="w-full" disabled={busy}>
        {busy ? <Loader2 className="animate-spin" aria-hidden="true" /> : null}
        {busy ? "Un momento…" : isSignup ? "Crear mi cuenta" : "Entrar"}
      </Button>
      <p className="text-center text-sm text-muted-foreground">
        {isSignup ? (
          <>¿Ya tienes cuenta? <Link href="/entrar" className="font-medium text-foreground underline underline-offset-4">Entra aquí</Link></>
        ) : (
          <>¿Primera vez? <Link href="/registro" className="font-medium text-foreground underline underline-offset-4">Registra tu restaurante</Link></>
        )}
      </p>
    </form>
  );
}
