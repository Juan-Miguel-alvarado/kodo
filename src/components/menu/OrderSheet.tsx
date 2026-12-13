"use client";

import { useEffect, useState } from "react";
import { AlertCircle, Loader2, Minus, Plus } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { formatCOP } from "@/lib/format";
import { orderTotal, whatsappLink } from "@/lib/whatsapp";
import type { CartLine, Restaurant } from "@/lib/types";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Drawer, DrawerContent, DrawerDescription, DrawerFooter, DrawerHeader, DrawerTitle } from "@/components/ui/drawer";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { Textarea } from "@/components/ui/textarea";

type Props = {
  open: boolean;
  restaurant: Restaurant;
  cart: CartLine[];
  initialTable: number | null;
  onClose: () => void;
  onChange: (dishId: string, delta: number) => void;
  onSent: (table: number | null, total: number) => void;
};

export function OrderSheet({ open, restaurant, cart, initialTable, onClose, onChange, onSent }: Props) {
  const [tableText, setTableText] = useState(initialTable ? String(initialTable) : "");
  const [note, setNote] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open && cart.length === 0) onClose();
  }, [open, cart.length, onClose]);

  const total = orderTotal(cart);
  const table = /^\d{1,3}$/.test(tableText) ? Number(tableText) : null;
  const tableValid = table !== null && table >= 1 && table <= restaurant.tables_count;

  async function send() {
    if (!tableValid) {
      setError(`Escribe el número de tu mesa (de 1 a ${restaurant.tables_count}).`);
      return;
    }
    setSending(true);
    setError(null);
    const supabase = createClient();
    const { data, error: rpcError } = await supabase.rpc("place_order", {
      p_slug: restaurant.slug,
      p_table: table,
      p_items: cart.map((l) => ({ dish_id: l.dishId, quantity: l.quantity })),
      p_note: note.trim(),
    });
    setSending(false);
    if (rpcError) {
      // P0001 = mensajes propios de place_order (en español y pensados para el cliente).
      setError(
        rpcError.code === "P0001"
          ? `${rpcError.message}.`
          : "No pudimos enviar el pedido. Revisa tu conexión e inténtalo otra vez.",
      );
      return;
    }
    onSent(table, (data as { total?: number } | null)?.total ?? total);
  }

  return (
    <Drawer open={open} onOpenChange={(o) => !o && onClose()}>
      <DrawerContent className="menu-cliente mx-auto max-h-[92dvh] max-w-xl">
        <div className="overflow-y-auto">
          <DrawerHeader className="text-left">
            <DrawerTitle className="text-xl">Tu pedido</DrawerTitle>
            <DrawerDescription>{initialTable ? `Mesa ${initialTable}` : "Revisa y envía a la cocina."}</DrawerDescription>
          </DrawerHeader>

          <div className="px-4">
            <ul className="divide-y">
              {cart.map((line) => (
                <li key={line.dishId} className="flex items-center justify-between gap-3 py-3">
                  <div className="min-w-0">
                    <p className="font-medium">{line.name}</p>
                    <p className="text-sm text-muted-foreground tabular-nums">{formatCOP(line.price * line.quantity)}</p>
                  </div>
                  <div className="flex shrink-0 items-center gap-1 rounded-md border p-1" role="group" aria-label={`Cantidad de ${line.name}`}>
                    <Button variant="ghost" size="icon-sm" onClick={() => onChange(line.dishId, -1)} aria-label={`Quitar uno de ${line.name}`}>
                      <Minus aria-hidden="true" />
                    </Button>
                    <span className="min-w-6 text-center font-semibold tabular-nums">{line.quantity}</span>
                    <Button variant="ghost" size="icon-sm" onClick={() => onChange(line.dishId, 1)} aria-label={`Agregar otro ${line.name}`}>
                      <Plus aria-hidden="true" />
                    </Button>
                  </div>
                </li>
              ))}
            </ul>

            <Separator />
            <div className="flex items-center justify-between py-4 text-lg font-semibold tabular-nums">
              <span>Total</span>
              <span>{formatCOP(total)}</span>
            </div>

            <div className="grid gap-4">
              {initialTable ? null : (
                <div className="grid gap-2">
                  <Label htmlFor="mesa">¿En qué mesa estás?</Label>
                  <Input
                    id="mesa"
                    className="max-w-32"
                    inputMode="numeric"
                    pattern="[0-9]*"
                    value={tableText}
                    onChange={(e) => setTableText(e.target.value.replace(/\D/g, "").slice(0, 3))}
                    placeholder="Ej: 4"
                    aria-describedby="mesa-ayuda"
                  />
                  <p id="mesa-ayuda" className="text-sm text-muted-foreground">El número está en el código QR o en la mesa.</p>
                </div>
              )}
              <div className="grid gap-2">
                <Label htmlFor="nota">
                  ¿Algo que debamos saber? <span className="font-normal text-muted-foreground">(opcional)</span>
                </Label>
                <Textarea id="nota" maxLength={300} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Ej: sin cebolla, bien frío" />
              </div>
              {error ? (
                <Alert variant="destructive">
                  <AlertCircle />
                  <AlertDescription>{error}</AlertDescription>
                </Alert>
              ) : null}
            </div>
          </div>

          <DrawerFooter>
            <Button size="lg" className="h-12 bg-brand text-base text-white hover:bg-brand/90" onClick={send} disabled={sending}>
              {sending ? <Loader2 className="animate-spin" aria-hidden="true" /> : null}
              {sending ? "Enviando…" : "Enviar pedido a la cocina"}
            </Button>
            {restaurant.whatsapp ? (
              <Button asChild size="lg" variant="outline" className="h-12 text-base">
                <a href={whatsappLink(restaurant.whatsapp, restaurant.name, table, cart, note.trim())} target="_blank" rel="noopener noreferrer">
                  Pedir por WhatsApp
                </a>
              </Button>
            ) : null}
            <Button variant="ghost" onClick={onClose}>Seguir viendo el menú</Button>
          </DrawerFooter>
        </div>
      </DrawerContent>
    </Drawer>
  );
}
