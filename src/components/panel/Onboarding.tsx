"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { AlertCircle, Loader2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { slugDraft, slugify } from "@/lib/format";
import { LogoMark } from "@/components/brand/Logo";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function Onboarding({ email }: { email: string }) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [slugTouched, setSlugTouched] = useState(false);
  const [tables, setTables] = useState("10");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const finalSlug = slugTouched ? slug : slugify(name);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const n = Number(tables);
    if (name.trim().length < 2) return setError("Escribe el nombre del restaurante.");
    const cleanSlug = slugify(finalSlug);
    if (cleanSlug.length < 3) return setError("La dirección web debe tener al menos 3 letras.");
    if (!Number.isInteger(n) || n < 1 || n > 200) return setError("El número de mesas debe estar entre 1 y 200.");
    setBusy(true);
    const supabase = createClient();
    const { data: userData } = await supabase.auth.getUser();
    const { data: created, error } = await supabase
      .from("restaurants")
      .insert({ owner_id: userData.user?.id, name: name.trim(), slug: cleanSlug, tables_count: n })
      .select("id")
      .single();
    if (error) {
      setBusy(false);
      return setError(error.code === "23505" ? "Esa dirección web ya está en uso. Prueba con otra." : "No pudimos crear el restaurante. Inténtalo otra vez.");
    }
    // Una categoría inicial para empezar más rápido.
    await supabase.from("categories").insert({ restaurant_id: created.id, name: "Platos", position: 0 });
    router.replace("/panel/menu");
    router.refresh();
  }

  return (
    <form onSubmit={submit} noValidate>
      <Card>
        <CardHeader>
          <LogoMark className="mb-2 size-7" />
          <CardTitle className="text-xl">Cuéntanos de tu restaurante</CardTitle>
          <CardDescription>{email} · Luego agregas tus platos e imprimes los códigos QR.</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-5">
          <div className="grid gap-2">
            <Label htmlFor="nombre">Nombre del restaurante</Label>
            <Input id="nombre" value={name} onChange={(e) => setName(e.target.value)} placeholder="Ej: Donde Mari" maxLength={80} />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="slug">Dirección de tu menú</Label>
            <div className="flex items-center rounded-md border border-input shadow-xs focus-within:ring-[3px] focus-within:ring-ring/50">
              <span className="pl-3 text-sm text-muted-foreground">/r/</span>
              <Input
                id="slug"
                className="border-0 pl-1 shadow-none focus-visible:ring-0"
                value={finalSlug}
                onChange={(e) => {
                  setSlugTouched(true);
                  setSlug(slugDraft(e.target.value));
                }}
                aria-describedby="slug-ayuda"
              />
            </div>
            <p id="slug-ayuda" className="text-xs text-muted-foreground">Solo letras, números y guiones. Se llena solo con el nombre.</p>
          </div>
          <div className="grid gap-2">
            <Label htmlFor="mesas">¿Cuántas mesas tienes?</Label>
            <Input id="mesas" className="max-w-28" inputMode="numeric" value={tables} onChange={(e) => setTables(e.target.value.replace(/\D/g, "").slice(0, 3))} />
          </div>
          {error ? (
            <Alert variant="destructive">
              <AlertCircle />
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          ) : null}
        </CardContent>
        <CardFooter>
          <Button className="w-full" disabled={busy}>
            {busy ? <Loader2 className="animate-spin" aria-hidden="true" /> : null}
            {busy ? "Creando…" : "Crear mi restaurante"}
          </Button>
        </CardFooter>
      </Card>
    </form>
  );
}
