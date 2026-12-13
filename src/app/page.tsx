import type { Metadata } from "next";
import { AuthForm } from "@/components/auth/AuthForm";
import { AuthShell } from "@/components/auth/AuthShell";

export const metadata: Metadata = { title: { absolute: "Kodo — Entra a tu restaurante" } };

/** La página principal es directamente el inicio de sesión. */
export default function Home() {
  return (
    <AuthShell title="Entra a tu restaurante" intro="Con el correo y la contraseña que usaste al registrarte.">
      <AuthForm mode="entrar" />
    </AuthShell>
  );
}
