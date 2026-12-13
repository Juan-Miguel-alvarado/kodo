"use client";

import Image from "next/image";
import { useState } from "react";
import { ArrowDown, ArrowUp, ImageIcon, Loader2, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
import { uploadImage } from "@/lib/image";
import type { Banner } from "@/lib/types";
import { PageHeader } from "@/components/panel/PanelNav";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";

export function BannersEditor({ restaurantId, initial }: { restaurantId: string; initial: Banner[] }) {
  const supabase = createClient();
  const [banners, setBanners] = useState(initial);
  const [adding, setAdding] = useState(false);

  async function toggle(b: Banner) {
    const active = !b.active;
    setBanners((list) => list.map((x) => (x.id === b.id ? { ...x, active } : x)));
    const { error } = await supabase.from("banners").update({ active }).eq("id", b.id);
    if (error) {
      setBanners((list) => list.map((x) => (x.id === b.id ? { ...x, active: b.active } : x)));
      return toast.error("No se pudo cambiar. Revisa tu conexión.");
    }
    toast.success(active ? "Banner visible en el menú." : "Banner oculto.");
  }

  async function remove(b: Banner) {
    const { error } = await supabase.from("banners").delete().eq("id", b.id);
    if (error) return toast.error("No se pudo borrar el banner.");
    setBanners((list) => list.filter((x) => x.id !== b.id));
    toast.success("Banner borrado.");
  }

  async function move(index: number, delta: number) {
    const next = [...banners];
    const [item] = next.splice(index, 1);
    next.splice(index + delta, 0, item);
    const ordered = next.map((b, position) => ({ ...b, position }));
    setBanners(ordered);
    const results = await Promise.all(ordered.map((b) => supabase.from("banners").update({ position: b.position }).eq("id", b.id)));
    if (results.some((r) => r.error)) toast.error("No se pudo guardar el orden.");
  }

  return (
    <div>
      <PageHeader title="Banners" description="Fotos grandes arriba de tu menú para promociones y novedades.">
        <Button onClick={() => setAdding(true)}>
          <Plus aria-hidden="true" />
          Nuevo banner
        </Button>
      </PageHeader>

      {banners.length === 0 ? (
        <div className="rounded-xl border border-dashed p-10 text-center">
          <ImageIcon className="mx-auto size-8 text-muted-foreground" aria-hidden="true" />
          <p className="mt-3 font-medium">Aún no tienes banners</p>
          <p className="mt-1 text-sm text-muted-foreground">Úsalos para anunciar promociones, combos o platos nuevos.</p>
        </div>
      ) : (
        <ul className="grid gap-4 md:grid-cols-2">
          {banners.map((b, i) => (
            <li key={b.id}>
              <Card className="gap-0 overflow-hidden py-0">
                <div className="relative aspect-[2/1] bg-muted">
                  <Image src={b.image_url} alt="" fill sizes="(max-width: 768px) 100vw, 50vw" className={b.active ? "object-cover" : "object-cover opacity-40 grayscale"} />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/70 to-transparent" aria-hidden="true" />
                  <div className="absolute inset-x-4 bottom-3 text-white">
                    <p className="font-semibold">{b.title || "Sin título"}</p>
                    {b.subtitle ? <p className="text-sm text-white/80">{b.subtitle}</p> : null}
                  </div>
                  {!b.active ? <Badge variant="secondary" className="absolute top-3 left-3">Oculto</Badge> : null}
                </div>
                <CardContent className="flex items-center gap-2 px-3 py-2">
                  <label className="mr-auto flex items-center gap-2 text-sm">
                    <Switch checked={b.active} onCheckedChange={() => toggle(b)} aria-label={`Mostrar ${b.title || "banner"}`} />
                    Visible
                  </label>
                  <Button variant="ghost" size="icon-sm" disabled={i === 0} onClick={() => move(i, -1)} aria-label="Subir">
                    <ArrowUp aria-hidden="true" />
                  </Button>
                  <Button variant="ghost" size="icon-sm" disabled={i === banners.length - 1} onClick={() => move(i, 1)} aria-label="Bajar">
                    <ArrowDown aria-hidden="true" />
                  </Button>
                  <AlertDialog>
                    <AlertDialogTrigger asChild>
                      <Button variant="ghost" size="icon-sm" aria-label={`Borrar ${b.title || "banner"}`}>
                        <Trash2 aria-hidden="true" />
                      </Button>
                    </AlertDialogTrigger>
                    <AlertDialogContent>
                      <AlertDialogHeader>
                        <AlertDialogTitle>¿Borrar este banner?</AlertDialogTitle>
                        <AlertDialogDescription>Dejará de verse en tu menú. Esto no se puede deshacer.</AlertDialogDescription>
                      </AlertDialogHeader>
                      <AlertDialogFooter>
                        <AlertDialogCancel>Cancelar</AlertDialogCancel>
                        <AlertDialogAction variant="destructive" onClick={() => remove(b)}>Borrar</AlertDialogAction>
                      </AlertDialogFooter>
                    </AlertDialogContent>
                  </AlertDialog>
                </CardContent>
              </Card>
            </li>
          ))}
        </ul>
      )}

      <NewBanner
        open={adding}
        restaurantId={restaurantId}
        position={banners.length}
        onClose={() => setAdding(false)}
        onCreated={(b) => {
          setBanners((list) => [...list, b]);
          setAdding(false);
          toast.success("Banner agregado.");
        }}
      />
    </div>
  );
}

function NewBanner({
  open,
  restaurantId,
  position,
  onClose,
  onCreated,
}: {
  open: boolean;
  restaurantId: string;
  position: number;
  onClose: () => void;
  onCreated: (b: Banner) => void;
}) {
  const [image, setImage] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [subtitle, setSubtitle] = useState("");
  const [busy, setBusy] = useState<false | "foto" | "guardar">(false);

  async function onPhoto(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setBusy("foto");
    try {
      setImage(await uploadImage(createClient(), restaurantId, file, 1600));
    } catch {
      toast.error("No se pudo subir la foto. Usa JPG, PNG o WebP de menos de 5 MB.");
    }
    setBusy(false);
    e.target.value = "";
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!image) return toast.error("Sube una foto para el banner.");
    setBusy("guardar");
    const { data, error } = await createClient()
      .from("banners")
      .insert({ restaurant_id: restaurantId, image_url: image, title: title.trim(), subtitle: subtitle.trim(), position })
      .select()
      .single();
    setBusy(false);
    if (error) return toast.error("No se pudo guardar el banner.");
    setImage(null);
    setTitle("");
    setSubtitle("");
    onCreated(data as Banner);
  }

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-lg">
        <form onSubmit={save} className="grid gap-5">
          <DialogHeader>
            <DialogTitle>Nuevo banner</DialogTitle>
            <DialogDescription>Una foto horizontal se ve mejor (por ejemplo 1200 × 600).</DialogDescription>
          </DialogHeader>
          <label className="relative flex aspect-[2/1] cursor-pointer items-center justify-center overflow-hidden rounded-lg border border-dashed bg-muted/40 text-sm text-muted-foreground hover:bg-muted">
            {image ? (
              <Image src={image} alt="Vista previa del banner" fill sizes="512px" className="object-cover" />
            ) : busy === "foto" ? (
              <Loader2 className="animate-spin" aria-hidden="true" />
            ) : (
              <span className="flex flex-col items-center gap-2">
                <ImageIcon className="size-6" aria-hidden="true" />
                Subir foto
              </span>
            )}
            <input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={onPhoto} disabled={!!busy} />
          </label>
          <div className="grid gap-2">
            <Label htmlFor="b-titulo">Título</Label>
            <Input id="b-titulo" value={title} maxLength={60} onChange={(e) => setTitle(e.target.value)} placeholder="Ej: Martes 2x1" />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="b-sub">Texto corto <span className="font-normal text-muted-foreground">(opcional)</span></Label>
            <Input id="b-sub" value={subtitle} maxLength={120} onChange={(e) => setSubtitle(e.target.value)} placeholder="Ej: En todas las arepas de queso" />
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>Cancelar</Button>
            <Button type="submit" disabled={!!busy}>
              {busy === "guardar" ? <Loader2 className="animate-spin" aria-hidden="true" /> : null}
              Agregar banner
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
