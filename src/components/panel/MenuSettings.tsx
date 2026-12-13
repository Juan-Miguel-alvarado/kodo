"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
import type { Restaurant } from "@/lib/types";
import { PageHeader } from "@/components/panel/PanelNav";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";

export function MenuSettings({ restaurant }: { restaurant: Restaurant }) {
  const router = useRouter();
  const [accepting, setAccepting] = useState(restaurant.accepting_orders);
  const [form, setForm] = useState({
    announcement: restaurant.announcement,
    description: restaurant.description,
    address: restaurant.address,
  });
  const [busy, setBusy] = useState(false);

  async function toggleAccepting(on: boolean) {
    setAccepting(on);
    const { error } = await createClient().from("restaurants").update({ accepting_orders: on }).eq("id", restaurant.id);
    if (error) {
      setAccepting(!on);
      return toast.error("No se pudo cambiar. Revisa tu conexión.");
    }
    toast.success(on ? "Ya estás recibiendo pedidos." : "Pedidos pausados. Tus clientes solo pueden ver el menú.");
    router.refresh();
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    const { error } = await createClient()
      .from("restaurants")
      .update({
        announcement: form.announcement.trim(),
        description: form.description.trim(),
        address: form.address.trim(),
      })
      .eq("id", restaurant.id);
    setBusy(false);
    if (error) return toast.error("No se pudo guardar.");
    toast.success("Ajustes guardados.");
    router.refresh();
  }

  return (
    <div className="max-w-2xl">
      <PageHeader title="Ajustes del menú" description="Lo que ven y pueden hacer tus clientes en el menú." />

      <div className="grid gap-6">
        <Card>
          <CardHeader>
            <CardTitle>Pedidos</CardTitle>
            <CardDescription>Si los pausas, el menú se sigue viendo pero no se pueden enviar pedidos.</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="flex items-center justify-between gap-4 rounded-lg border p-4">
              <Label htmlFor="aceptar" className="grid gap-1">
                Recibir pedidos desde el menú
                <span className="text-xs font-normal text-muted-foreground">
                  {accepting ? "Activo: los pedidos te llegan al instante." : "Pausado: útil cuando cierras o hay mucha gente."}
                </span>
              </Label>
              <Switch id="aceptar" checked={accepting} onCheckedChange={toggleAccepting} />
            </div>
          </CardContent>
        </Card>

        <form onSubmit={save}>
          <Card>
            <CardHeader>
              <CardTitle>Información del menú</CardTitle>
              <CardDescription>Aparece arriba de tus platos.</CardDescription>
            </CardHeader>
            <CardContent className="grid gap-5">
              <div className="grid gap-2">
                <Label htmlFor="aviso">Aviso <span className="font-normal text-muted-foreground">(opcional)</span></Label>
                <Input
                  id="aviso"
                  value={form.announcement}
                  maxLength={160}
                  onChange={(e) => setForm({ ...form, announcement: e.target.value })}
                  placeholder="Ej: Hoy no hay jugo de mango"
                  aria-describedby="aviso-ayuda"
                />
                <p id="aviso-ayuda" className="text-xs text-muted-foreground">Una franja corta y visible. Déjalo vacío para quitarla.</p>
              </div>
              <div className="grid gap-2">
                <Label htmlFor="descripcion">Descripción</Label>
                <Textarea
                  id="descripcion"
                  value={form.description}
                  maxLength={300}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  placeholder="Ej: Arepas hechas a mano desde 2019."
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="direccion">Dirección</Label>
                <Input
                  id="direccion"
                  value={form.address}
                  maxLength={160}
                  onChange={(e) => setForm({ ...form, address: e.target.value })}
                  placeholder="Ej: Calle 10 # 5-23, Centro"
                />
              </div>
            </CardContent>
            <CardFooter className="justify-end border-t">
              <Button type="submit" disabled={busy}>
                {busy ? <Loader2 className="animate-spin" aria-hidden="true" /> : null}
                Guardar ajustes
              </Button>
            </CardFooter>
          </Card>
        </form>
      </div>
    </div>
  );
}
