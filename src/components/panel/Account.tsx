"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Loader2, LogOut } from "lucide-react";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
import { PageHeader } from "@/components/panel/PanelNav";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function Account({ email, restaurantName }: { email: string; restaurantName: string }) {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);

  async function changePassword(e: React.FormEvent) {
    e.preventDefault();
    if (password.length < 8) return toast.error("La contraseña debe tener al menos 8 caracteres.");
    if (password !== confirm) return toast.error("Las contraseñas no coinciden.");
    setBusy(true);
    const { error } = await createClient().auth.updateUser({ password });
    setBusy(false);
    if (error) return toast.error("No se pudo cambiar la contraseña. Inténtalo otra vez.");
    setPassword("");
    setConfirm("");
    toast.success("Contraseña cambiada.");
  }

  async function logout() {
    await createClient().auth.signOut();
    router.replace("/entrar");
    router.refresh();
  }

  return (
    <div className="max-w-2xl">
      <PageHeader title="Cuenta" description="Tu acceso al panel." />
      <div className="grid gap-6">
        <Card>
          <CardHeader>
            <CardTitle>Datos de acceso</CardTitle>
            <CardDescription>Dueño de {restaurantName}.</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-2">
            <Label htmlFor="c-email">Correo</Label>
            <Input id="c-email" value={email} readOnly disabled />
          </CardContent>
        </Card>

        <form onSubmit={changePassword}>
          <Card>
            <CardHeader>
              <CardTitle>Cambiar contraseña</CardTitle>
              <CardDescription>Mínimo 8 caracteres.</CardDescription>
            </CardHeader>
            <CardContent className="grid gap-5 sm:grid-cols-2">
              <div className="grid gap-2">
                <Label htmlFor="c-pass">Nueva contraseña</Label>
                <Input id="c-pass" type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="c-pass2">Repítela</Label>
                <Input id="c-pass2" type="password" autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} />
              </div>
            </CardContent>
            <CardFooter className="justify-end border-t">
              <Button type="submit" disabled={busy}>
                {busy ? <Loader2 className="animate-spin" aria-hidden="true" /> : null}
                Cambiar contraseña
              </Button>
            </CardFooter>
          </Card>
        </form>

        <Card>
          <CardHeader>
            <CardTitle>Cerrar sesión</CardTitle>
            <CardDescription>Sal del panel en este dispositivo.</CardDescription>
          </CardHeader>
          <CardFooter>
            <Button variant="outline" onClick={logout}>
              <LogOut aria-hidden="true" />
              Salir
            </Button>
          </CardFooter>
        </Card>
      </div>
    </div>
  );
}
