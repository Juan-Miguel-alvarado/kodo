"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ImageIcon, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
import { accessibleBrand } from "@/lib/color";
import { slugDraft, slugify } from "@/lib/format";
import { uploadImage } from "@/lib/image";
import type { Restaurant } from "@/lib/types";
import { PageHeader } from "@/components/panel/PanelNav";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

/** "300 123 4567" → "573001234567". Acepta números con o sin 57. */
export function normalizeWhatsapp(text: string): string {
  const digits = text.replace(/\D/g, "");
  if (digits.length === 10 && digits.startsWith("3")) return `57${digits}`;
  return digits.slice(0, 15);
}

export function RestaurantForm({ restaurant }: { restaurant: Restaurant }) {
  const router = useRouter();
  const [form, setForm] = useState({
    name: restaurant.name,
    slug: restaurant.slug,
    schedule: restaurant.schedule,
    whatsapp: restaurant.whatsapp,
    primary_color: restaurant.primary_color,
    tables_count: String(restaurant.tables_count),
    logo_url: restaurant.logo_url,
  });
  const [busy, setBusy] = useState<false | "logo" | "guardar">(false);
  const set = (key: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) => setForm({ ...form, [key]: e.target.value });
  const shown = accessibleBrand(form.primary_color);

  async function onLogo(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setBusy("logo");
    try {
      const url = await uploadImage(createClient(), restaurant.id, file, 400);
      setForm((f) => ({ ...f, logo_url: url }));
    } catch {
      toast.error("No se pudo subir el logo. Usa JPG, PNG o WebP de menos de 5 MB.");
    }
    setBusy(false);
    e.target.value = "";
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    const tables = Number(form.tables_count);
    const slug = slugify(form.slug);
    if (form.name.trim().length < 2) return toast.error("Escribe el nombre del restaurante.");
    if (slug.length < 3) return toast.error("La dirección web debe tener al menos 3 letras.");
    if (!Number.isInteger(tables) || tables < 1 || tables > 200) return toast.error("El número de mesas debe estar entre 1 y 200.");
    setBusy("guardar");
    const { error } = await createClient()
      .from("restaurants")
      .update({
        name: form.name.trim(),
        slug,
        schedule: form.schedule.trim(),
        whatsapp: normalizeWhatsapp(form.whatsapp),
        primary_color: form.primary_color,
        tables_count: tables,
        logo_url: form.logo_url,
      })
      .eq("id", restaurant.id);
    setBusy(false);
    if (error) return toast.error(error.code === "23505" ? "Esa dirección web ya está en uso. Prueba con otra." : "No se pudo guardar. Revisa los datos.");
    setForm((f) => ({ ...f, slug, whatsapp: normalizeWhatsapp(f.whatsapp) }));
    toast.success("Cambios guardados.");
    router.refresh();
  }

  return (
    <form onSubmit={save} className="max-w-2xl" noValidate>
      <PageHeader title="Mi restaurante" description="Estos datos los ven tus clientes en el menú." />

      <div className="grid gap-6">
        <Card>
          <CardHeader>
            <CardTitle>Datos generales</CardTitle>
            <CardDescription>Nombre, dirección web y mesas.</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-5">
            <div className="grid gap-2">
              <Label htmlFor="r-nombre">Nombre</Label>
              <Input id="r-nombre" value={form.name} maxLength={80} onChange={set("name")} />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="r-slug">Dirección de tu menú</Label>
              <div className="flex items-center rounded-md border border-input shadow-xs focus-within:ring-[3px] focus-within:ring-ring/50">
                <span className="pl-3 text-sm text-muted-foreground">/r/</span>
                <Input
                  id="r-slug"
                  className="border-0 pl-1 shadow-none focus-visible:ring-0"
                  value={form.slug}
                  onChange={(e) => setForm({ ...form, slug: slugDraft(e.target.value) })}
                  aria-describedby="r-slug-ayuda"
                />
              </div>
              <p id="r-slug-ayuda" className="text-xs text-muted-foreground">Ojo: si la cambias, los QR que ya imprimiste dejan de funcionar.</p>
            </div>
            <div className="grid gap-5 sm:grid-cols-2">
              <div className="grid gap-2">
                <Label htmlFor="r-mesas">Número de mesas</Label>
                <Input id="r-mesas" inputMode="numeric" value={form.tables_count} onChange={(e) => setForm({ ...form, tables_count: e.target.value.replace(/\D/g, "").slice(0, 3) })} />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="r-whatsapp">WhatsApp <span className="font-normal text-muted-foreground">(opcional)</span></Label>
                <Input id="r-whatsapp" inputMode="tel" value={form.whatsapp} onChange={set("whatsapp")} placeholder="300 123 4567" aria-describedby="r-wa-ayuda" />
              </div>
            </div>
            <p id="r-wa-ayuda" className="-mt-3 text-xs text-muted-foreground">Si pones WhatsApp, tus clientes verán el botón “Pedir por WhatsApp”.</p>
            <div className="grid gap-2">
              <Label htmlFor="r-horario">Horario</Label>
              <Input id="r-horario" value={form.schedule} maxLength={120} onChange={set("schedule")} placeholder="Ej: Lunes a sábado, 11 a. m. a 4 p. m." />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Apariencia del menú</CardTitle>
            <CardDescription>Tu logo y tu color. Solo se ven en el menú de tus clientes.</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-6">
            <fieldset className="grid gap-2">
              <legend className="mb-2 text-sm font-medium">Logo <span className="font-normal text-muted-foreground">(opcional)</span></legend>
              <div className="flex flex-wrap items-center gap-4">
                {form.logo_url ? (
                  <Image src={form.logo_url} alt="Logo actual" width={64} height={64} className="size-16 rounded-lg border object-cover" />
                ) : (
                  <span className="flex size-16 items-center justify-center rounded-lg border border-dashed text-muted-foreground">
                    <ImageIcon className="size-5" aria-hidden="true" />
                    <span className="sr-only">Sin logo</span>
                  </span>
                )}
                <Button asChild variant="outline" size="sm">
                  <label className="cursor-pointer">
                    {busy === "logo" ? "Subiendo…" : form.logo_url ? "Cambiar logo" : "Subir logo"}
                    <input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={onLogo} disabled={!!busy} />
                  </label>
                </Button>
                {form.logo_url ? (
                  <Button type="button" variant="ghost" size="sm" onClick={() => setForm({ ...form, logo_url: null })}>Quitar logo</Button>
                ) : null}
              </div>
            </fieldset>
            <div className="grid gap-2">
              <Label htmlFor="r-color">Color de tu marca</Label>
              <div className="flex flex-wrap items-center gap-3">
                <input id="r-color" type="color" className="h-10 w-14 cursor-pointer rounded-md border bg-background p-1" value={form.primary_color} onChange={set("primary_color")} />
                <span className="inline-flex h-10 items-center rounded-md px-4 text-sm font-medium text-white" style={{ background: shown }}>
                  Así se ven tus botones
                </span>
              </div>
              {shown.toLowerCase() !== form.primary_color.toLowerCase() ? (
                <p className="text-xs text-muted-foreground">Oscurecimos un poco tu color para que el texto se lea bien.</p>
              ) : null}
            </div>
          </CardContent>
          <CardFooter className="justify-end border-t">
            <Button type="submit" disabled={!!busy}>
              {busy === "guardar" ? <Loader2 className="animate-spin" aria-hidden="true" /> : null}
              {busy === "guardar" ? "Guardando…" : "Guardar cambios"}
            </Button>
          </CardFooter>
        </Card>
      </div>
    </form>
  );
}
