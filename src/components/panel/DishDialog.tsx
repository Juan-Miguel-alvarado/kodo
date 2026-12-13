"use client";

import Image from "next/image";
import { useState } from "react";
import { AlertCircle, ImageIcon, Loader2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { formatCOP, parseCOP } from "@/lib/format";
import { uploadImage } from "@/lib/image";
import type { Category, Dish } from "@/lib/types";
import { Alert, AlertDescription } from "@/components/ui/alert";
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
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";

type Props = {
  restaurantId: string;
  categories: Category[];
  dish: Dish | null;
  defaultCategoryId: string;
  nextPosition: number;
  onClose: () => void;
  onSaved: (dish: Dish, message: string) => void;
  onDeleted: (id: string, message: string) => void;
};

export function DishDialog({ restaurantId, categories, dish, defaultCategoryId, nextPosition, onClose, onSaved, onDeleted }: Props) {
  const [name, setName] = useState(dish?.name ?? "");
  const [description, setDescription] = useState(dish?.description ?? "");
  const [price, setPrice] = useState(dish ? formatCOP(dish.price).slice(1) : "");
  const [categoryId, setCategoryId] = useState(dish?.category_id ?? defaultCategoryId);
  const [available, setAvailable] = useState(dish?.available ?? true);
  const [imageUrl, setImageUrl] = useState<string | null>(dish?.image_url ?? null);
  const [busy, setBusy] = useState<false | "foto" | "guardar" | "borrar">(false);
  const [error, setError] = useState<string | null>(null);

  async function onPhoto(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setBusy("foto");
    setError(null);
    try {
      setImageUrl(await uploadImage(createClient(), restaurantId, file));
    } catch {
      setError("No se pudo subir la foto. Usa una imagen JPG, PNG o WebP de menos de 5 MB.");
    }
    setBusy(false);
    e.target.value = "";
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    const value = parseCOP(price);
    if (!name.trim()) return setError("Escribe el nombre del plato.");
    if (value === null) return setError("Escribe el precio en pesos. Ej: 12.000");
    setBusy("guardar");
    setError(null);
    const supabase = createClient();
    const fields = {
      name: name.trim(),
      description: description.trim(),
      price: value,
      category_id: categoryId,
      available,
      image_url: imageUrl,
    };
    const query = dish
      ? supabase.from("dishes").update(fields).eq("id", dish.id).select().single()
      : supabase.from("dishes").insert({ ...fields, restaurant_id: restaurantId, position: nextPosition }).select().single();
    const { data, error: dbError } = await query;
    setBusy(false);
    if (dbError) return setError("No se pudo guardar. Revisa los datos e inténtalo otra vez.");
    onSaved(data as Dish, dish ? `“${fields.name}” actualizado.` : `“${fields.name}” agregado al menú.`);
  }

  async function remove() {
    if (!dish) return;
    setBusy("borrar");
    const { error: dbError } = await createClient().from("dishes").delete().eq("id", dish.id);
    setBusy(false);
    if (dbError) return setError("No se pudo borrar el plato.");
    onDeleted(dish.id, `“${dish.name}” borrado.`);
  }

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[94dvh] overflow-y-auto sm:max-w-lg">
        <form onSubmit={save} className="grid gap-5" noValidate>
          <DialogHeader>
            <DialogTitle>{dish ? "Editar plato" : "Nuevo plato"}</DialogTitle>
            <DialogDescription>Así lo verán tus clientes en el menú.</DialogDescription>
          </DialogHeader>

          <div className="grid gap-5 sm:grid-cols-[1fr_9rem]">
            <div className="grid gap-2">
              <Label htmlFor="plato-nombre">Nombre</Label>
              <Input id="plato-nombre" value={name} maxLength={80} onChange={(e) => setName(e.target.value)} placeholder="Ej: Bandeja paisa" />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="plato-precio">Precio</Label>
              <div className="flex items-center rounded-md border border-input shadow-xs focus-within:ring-[3px] focus-within:ring-ring/50">
                <span className="pl-3 text-sm text-muted-foreground" aria-hidden="true">$</span>
                <Input
                  id="plato-precio"
                  className="border-0 pl-1 shadow-none tabular-nums focus-visible:ring-0"
                  inputMode="numeric"
                  value={price}
                  onChange={(e) => {
                    const n = parseCOP(e.target.value);
                    setPrice(n === null ? "" : formatCOP(n).slice(1));
                  }}
                  placeholder="12.000"
                />
              </div>
            </div>
          </div>

          <div className="grid gap-2">
            <Label htmlFor="plato-descripcion">
              Descripción <span className="font-normal text-muted-foreground">(opcional)</span>
            </Label>
            <Textarea
              id="plato-descripcion"
              maxLength={300}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="¿Qué trae? Ej: con arroz, patacón y ensalada"
            />
          </div>

          <div className="grid gap-2">
            <Label htmlFor="plato-categoria">Categoría</Label>
            <Select value={categoryId} onValueChange={setCategoryId}>
              <SelectTrigger id="plato-categoria" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {categories.map((c) => (
                  <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <fieldset className="grid gap-2">
            <legend className="mb-2 text-sm font-medium">Foto <span className="font-normal text-muted-foreground">(opcional)</span></legend>
            <div className="flex flex-wrap items-center gap-3">
              {imageUrl ? (
                <Image src={imageUrl} alt="Foto actual del plato" width={64} height={64} className="size-16 rounded-md object-cover" />
              ) : (
                <span className="flex size-16 items-center justify-center rounded-md border border-dashed text-muted-foreground">
                  <ImageIcon className="size-5" aria-hidden="true" />
                  <span className="sr-only">Sin foto</span>
                </span>
              )}
              <Button asChild variant="outline" size="sm">
                <label className="cursor-pointer">
                  {busy === "foto" ? "Subiendo…" : imageUrl ? "Cambiar foto" : "Subir foto"}
                  <input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={onPhoto} disabled={!!busy} />
                </label>
              </Button>
              {imageUrl ? (
                <Button type="button" variant="ghost" size="sm" onClick={() => setImageUrl(null)}>Quitar foto</Button>
              ) : null}
            </div>
          </fieldset>

          <div className="flex items-center justify-between rounded-lg border p-3">
            <Label htmlFor="plato-disponible" className="grid gap-0.5">
              Disponible hoy
              <span className="text-xs font-normal text-muted-foreground">Si lo apagas, sale como “Agotado”.</span>
            </Label>
            <Switch id="plato-disponible" checked={available} onCheckedChange={setAvailable} />
          </div>

          {error ? (
            <Alert variant="destructive">
              <AlertCircle />
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          ) : null}

          <DialogFooter className="gap-2 sm:justify-between">
            {dish ? (
              <AlertDialog>
                <AlertDialogTrigger asChild>
                  <Button type="button" variant="ghost" className="text-destructive hover:text-destructive" disabled={!!busy}>
                    {busy === "borrar" ? "Borrando…" : "Borrar plato"}
                  </Button>
                </AlertDialogTrigger>
                <AlertDialogContent>
                  <AlertDialogHeader>
                    <AlertDialogTitle>¿Borrar “{dish.name}”?</AlertDialogTitle>
                    <AlertDialogDescription>Esto no se puede deshacer.</AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel>Cancelar</AlertDialogCancel>
                    <AlertDialogAction variant="destructive" onClick={remove}>Borrar</AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            ) : <span />}
            <div className="flex flex-col-reverse gap-2 sm:flex-row">
              <Button type="button" variant="outline" onClick={onClose}>Cancelar</Button>
              <Button type="submit" disabled={!!busy}>
                {busy === "guardar" ? <Loader2 className="animate-spin" aria-hidden="true" /> : null}
                {busy === "guardar" ? "Guardando…" : dish ? "Guardar cambios" : "Agregar plato"}
              </Button>
            </div>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
