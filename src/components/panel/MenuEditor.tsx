"use client";

import Image from "next/image";
import { useState } from "react";
import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  TouchSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import { SortableContext, arrayMove, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { createClient } from "@/lib/supabase/client";
import { formatCOP } from "@/lib/format";
import type { Category, Dish } from "@/lib/types";
import { DishDialog } from "./DishDialog";
import { toast } from "sonner";
import { GripVertical, ImageIcon, MoreHorizontal, Pencil, Plus, Trash2 } from "lucide-react";
import { cn } from "@/lib/utils";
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
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";

type Props = { restaurantId: string; initialCategories: Category[]; initialDishes: Dish[] };

const DND_TEXT = {
  screenReaderInstructions: {
    draggable: "Para mover, presiona espacio, usa las flechas y presiona espacio otra vez para soltar.",
  },
};

export function MenuEditor({ restaurantId, initialCategories, initialDishes }: Props) {
  const supabase = createClient();
  const [categories, setCategories] = useState(initialCategories);
  const [dishes, setDishes] = useState(initialDishes);
  const [newCategory, setNewCategory] = useState("");
  const [editing, setEditing] = useState<Dish | { category_id: string } | null>(null);
  const [renaming, setRenaming] = useState<{ cat: Category; name: string } | null>(null);
  const [deleting, setDeleting] = useState<Category | null>(null);
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 200, tolerance: 8 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  function notify(kind: "ok" | "error", text: string) {
    if (kind === "ok") toast.success(text);
    else toast.error(text);
  }

  async function savePositions(table: "categories" | "dishes", ids: string[]) {
    const results = await Promise.all(ids.map((id, position) => supabase.from(table).update({ position }).eq("id", id)));
    if (results.some((r) => r.error)) notify("error", "No se pudo guardar el nuevo orden. Recarga la página.");
    else notify("ok", "Orden guardado.");
  }

  async function addCategory(e: React.FormEvent) {
    e.preventDefault();
    const name = newCategory.trim();
    if (!name) return;
    const { data, error } = await supabase
      .from("categories")
      .insert({ restaurant_id: restaurantId, name, position: categories.length })
      .select()
      .single();
    if (error) return notify("error", "No se pudo crear la categoría.");
    setCategories([...categories, data as Category]);
    setNewCategory("");
    notify("ok", `Categoría “${name}” creada.`);
  }

  async function renameCategory(cat: Category, raw: string) {
    const name = raw.trim();
    setRenaming(null);
    if (!name || name === cat.name) return;
    const { error } = await supabase.from("categories").update({ name }).eq("id", cat.id);
    if (error) return notify("error", "No se pudo cambiar el nombre.");
    setCategories(categories.map((c) => (c.id === cat.id ? { ...c, name } : c)));
    notify("ok", "Nombre cambiado.");
  }

  async function deleteCategory(cat: Category) {
    setDeleting(null);
    const { error } = await supabase.from("categories").delete().eq("id", cat.id);
    if (error) return notify("error", "No se pudo borrar la categoría.");
    setCategories(categories.filter((c) => c.id !== cat.id));
    setDishes(dishes.filter((d) => d.category_id !== cat.id));
    notify("ok", "Categoría borrada.");
  }

  async function toggleAvailable(dish: Dish) {
    const available = !dish.available;
    setDishes(dishes.map((d) => (d.id === dish.id ? { ...d, available } : d)));
    const { error } = await supabase.from("dishes").update({ available }).eq("id", dish.id);
    if (error) {
      setDishes(dishes);
      return notify("error", "No se pudo cambiar. Revisa tu conexión.");
    }
    notify("ok", `“${dish.name}” ahora está ${available ? "disponible" : "agotado"}.`);
  }

  function onCategoryDrag(e: DragEndEvent) {
    if (!e.over || e.active.id === e.over.id) return;
    const from = categories.findIndex((c) => c.id === e.active.id);
    const to = categories.findIndex((c) => c.id === e.over!.id);
    const next = arrayMove(categories, from, to).map((c, position) => ({ ...c, position }));
    setCategories(next);
    savePositions("categories", next.map((c) => c.id));
  }

  function onDishDrag(categoryId: string, e: DragEndEvent) {
    if (!e.over || e.active.id === e.over.id) return;
    const list = dishes.filter((d) => d.category_id === categoryId).sort((a, b) => a.position - b.position);
    const from = list.findIndex((d) => d.id === e.active.id);
    const to = list.findIndex((d) => d.id === e.over!.id);
    const moved = arrayMove(list, from, to).map((d, position) => ({ ...d, position }));
    setDishes([...dishes.filter((d) => d.category_id !== categoryId), ...moved]);
    savePositions("dishes", moved.map((d) => d.id));
  }

  const deletingCount = deleting ? dishes.filter((d) => d.category_id === deleting.id).length : 0;

  return (
    <div>
      <PageHeader title="Tu menú" description="Agrega platos, marca lo que se agotó y ordénalos arrastrando." />

      <DndContext id="categorias" sensors={sensors} collisionDetection={closestCenter} onDragEnd={onCategoryDrag} accessibility={DND_TEXT}>
        <SortableContext items={categories.map((c) => c.id)} strategy={verticalListSortingStrategy}>
          <div className="space-y-6">
            {categories.map((cat) => {
              const list = dishes.filter((d) => d.category_id === cat.id).sort((a, b) => a.position - b.position);
              return (
                <SortableCategory
                  key={cat.id}
                  category={cat}
                  count={list.length}
                  onAdd={() => setEditing({ category_id: cat.id })}
                  onRename={() => setRenaming({ cat, name: cat.name })}
                  onDelete={() => setDeleting(cat)}
                >
                  {list.length === 0 ? (
                    <p className="px-4 py-8 text-center text-sm text-muted-foreground">Todavía no hay platos en esta categoría.</p>
                  ) : (
                    <DndContext id={`platos-${cat.id}`} sensors={sensors} collisionDetection={closestCenter} onDragEnd={(e) => onDishDrag(cat.id, e)} accessibility={DND_TEXT}>
                      <SortableContext items={list.map((d) => d.id)} strategy={verticalListSortingStrategy}>
                        <ul className="divide-y">
                          {list.map((dish) => (
                            <SortableDish key={dish.id} dish={dish} onEdit={() => setEditing(dish)} onToggle={() => toggleAvailable(dish)} />
                          ))}
                        </ul>
                      </SortableContext>
                    </DndContext>
                  )}
                </SortableCategory>
              );
            })}
          </div>
        </SortableContext>
      </DndContext>

      <form onSubmit={addCategory} className="mt-6 flex flex-col gap-2 rounded-xl border border-dashed p-4 sm:flex-row sm:items-end">
        <div className="grid flex-1 gap-2">
          <Label htmlFor="nueva-categoria">Nueva categoría</Label>
          <Input
            id="nueva-categoria"
            placeholder="Ej: Bebidas, Postres, Almuerzos"
            value={newCategory}
            maxLength={60}
            onChange={(e) => setNewCategory(e.target.value)}
          />
        </div>
        <Button variant="secondary" type="submit">
          <Plus aria-hidden="true" />
          Crear categoría
        </Button>
      </form>

      <Dialog open={!!renaming} onOpenChange={(o) => !o && setRenaming(null)}>
        <DialogContent className="sm:max-w-sm">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (renaming) renameCategory(renaming.cat, renaming.name);
            }}
            className="grid gap-4"
          >
            <DialogHeader>
              <DialogTitle>Cambiar nombre</DialogTitle>
            </DialogHeader>
            <div className="grid gap-2">
              <Label htmlFor="renombrar">Nombre de la categoría</Label>
              <Input
                id="renombrar"
                value={renaming?.name ?? ""}
                maxLength={60}
                onChange={(e) => setRenaming((r) => (r ? { ...r, name: e.target.value } : r))}
              />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setRenaming(null)}>Cancelar</Button>
              <Button type="submit">Guardar</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!deleting} onOpenChange={(o) => !o && setDeleting(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>¿Borrar “{deleting?.name}”?</AlertDialogTitle>
            <AlertDialogDescription>
              {deletingCount ? `También se borrarán sus ${deletingCount} platos. ` : ""}Esto no se puede deshacer.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction variant="destructive" onClick={() => deleting && deleteCategory(deleting)}>
              Borrar
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {editing ? (
        <DishDialog
          restaurantId={restaurantId}
          categories={categories}
          dish={"id" in editing ? editing : null}
          defaultCategoryId={editing.category_id}
          nextPosition={dishes.filter((d) => d.category_id === editing.category_id).length}
          onClose={() => setEditing(null)}
          onSaved={(saved, text) => {
            setDishes((prev) => (prev.some((d) => d.id === saved.id) ? prev.map((d) => (d.id === saved.id ? saved : d)) : [...prev, saved]));
            setEditing(null);
            notify("ok", text);
          }}
          onDeleted={(id, text) => {
            setDishes((prev) => prev.filter((d) => d.id !== id));
            setEditing(null);
            notify("ok", text);
          }}
        />
      ) : null}
    </div>
  );
}

function SortableCategory({
  category,
  count,
  onAdd,
  onRename,
  onDelete,
  children,
}: {
  category: Category;
  count: number;
  onAdd: () => void;
  onRename: () => void;
  onDelete: () => void;
  children: React.ReactNode;
}) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({ id: category.id });
  return (
    <Card
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={cn("gap-0 overflow-hidden py-0", isDragging && "relative z-10 shadow-lg")}
      aria-label={`Categoría ${category.name}`}
      role="region"
    >
      <div className="flex items-center gap-2 border-b bg-muted/40 px-3 py-2">
        <Button
          ref={setActivatorNodeRef}
          {...attributes}
          {...listeners}
          variant="ghost"
          size="icon-sm"
          className="cursor-grab touch-none text-muted-foreground active:cursor-grabbing"
          aria-label={`Mover la categoría ${category.name}`}
        >
          <GripVertical aria-hidden="true" />
        </Button>
        <h2 className="mr-auto font-medium">
          {category.name} <span className="ml-1 text-sm font-normal text-muted-foreground tabular-nums">{count}</span>
        </h2>
        <Button variant="outline" size="sm" onClick={onAdd}>
          <Plus aria-hidden="true" />
          Plato
        </Button>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon-sm" aria-label={`Opciones de ${category.name}`}>
              <MoreHorizontal aria-hidden="true" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem onSelect={onRename}>
              <Pencil /> Cambiar nombre
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem variant="destructive" onSelect={onDelete}>
              <Trash2 /> Borrar categoría
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
      {children}
    </Card>
  );
}

function SortableDish({ dish, onEdit, onToggle }: { dish: Dish; onEdit: () => void; onToggle: () => void }) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({ id: dish.id });
  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={cn("flex items-center gap-3 bg-card px-3 py-3", isDragging && "relative z-10 shadow-lg")}
    >
      <Button
        ref={setActivatorNodeRef}
        {...attributes}
        {...listeners}
        variant="ghost"
        size="icon-sm"
        className="cursor-grab touch-none text-muted-foreground active:cursor-grabbing"
        aria-label={`Mover ${dish.name}`}
      >
        <GripVertical aria-hidden="true" />
      </Button>
      {dish.image_url ? (
        <Image src={dish.image_url} alt="" width={44} height={44} className={cn("size-11 shrink-0 rounded-md object-cover", !dish.available && "grayscale")} />
      ) : (
        <span className="flex size-11 shrink-0 items-center justify-center rounded-md border border-dashed text-muted-foreground">
          <ImageIcon className="size-4" aria-hidden="true" />
        </span>
      )}
      <button onClick={onEdit} className="min-w-0 flex-1 rounded-md text-left outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50">
        <p className="truncate text-sm font-medium">{dish.name}</p>
        <p className="text-sm text-muted-foreground tabular-nums">
          {formatCOP(dish.price)}
          {!dish.available ? <Badge variant="outline" className="ml-2">Agotado</Badge> : null}
        </p>
      </button>
      <label className="flex items-center gap-2 text-xs text-muted-foreground">
        <span className="hidden sm:inline">Disponible</span>
        <Switch checked={dish.available} onCheckedChange={onToggle} aria-label={`${dish.name} disponible`} />
      </label>
      <Button variant="ghost" size="icon-sm" onClick={onEdit} aria-label={`Editar ${dish.name}`}>
        <Pencil aria-hidden="true" />
      </Button>
    </li>
  );
}
