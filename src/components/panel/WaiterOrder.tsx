"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, Check, CheckCircle2, Clock, Loader2, Minus, Plus, Search, Send, ShoppingBag, UtensilsCrossed } from "lucide-react";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
import { formatCOP, normalize } from "@/lib/format";
import { clock, timeAgo } from "@/lib/time";
import type { Category, Dish, Order, Restaurant } from "@/lib/types";
import { cn } from "@/lib/utils";
import { LogoMark } from "@/components/brand/Logo";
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
import { Drawer, DrawerContent, DrawerHeader, DrawerTitle } from "@/components/ui/drawer";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

type Props = { code: string; restaurant: Restaurant; categories: Category[]; dishes: Dish[]; openOrders: Order[] };

const minutesSince = (iso: string, now: number) => Math.max(0, Math.floor((now - new Date(iso).getTime()) / 60000));
const LATE_MIN = 10;

/**
 * Pantalla del mesero: elige la mesa, toca los platos y envía el pedido.
 * No tiene salida al panel: el botón "atrás" solo vuelve a las mesas.
 */
export function WaiterOrder({ code, restaurant, categories, dishes, openOrders }: Props) {
  const router = useRouter();
  const [table, setTable] = useState<number | null>(null);
  const [cart, setCart] = useState<Record<string, number>>({});
  const [note, setNote] = useState("");
  const [query, setQuery] = useState("");
  const [cat, setCat] = useState<string>("todas");
  const [sending, setSending] = useState(false);
  const [reviewing, setReviewing] = useState(false);
  const [confirmLeave, setConfirmLeave] = useState(false);
  const [sent, setSent] = useState<{ table: number; total: number } | null>(null);
  const [delivered, setDelivered] = useState<Set<string>>(new Set());
  const [now, setNow] = useState(() => Date.now());
  const cartCount = useRef(0);
  const tableRef = useRef<number | null>(null);

  const lines = dishes.filter((d) => cart[d.id]).map((d) => ({ dish: d, qty: cart[d.id] }));
  const count = lines.reduce((n, l) => n + l.qty, 0);
  const total = lines.reduce((n, l) => n + l.qty * l.dish.price, 0);
  useEffect(() => {
    cartCount.current = count;
    tableRef.current = table;
  }, [count, table]);

  const open = openOrders.filter((o) => !delivered.has(o.id));
  const ordersOf = (t: number) => open.filter((o) => o.table_number === t);

  // Reloj y datos frescos (otras mesas pueden pedir por QR mientras tanto).
  useEffect(() => {
    const tick = setInterval(() => setNow(Date.now()), 30_000);
    const refresh = setInterval(() => router.refresh(), 20_000);
    return () => {
      clearInterval(tick);
      clearInterval(refresh);
    };
  }, [router]);

  // El botón "atrás" del navegador no sale de esta pantalla: vuelve a las mesas.
  useEffect(() => {
    history.pushState({ ...history.state, mesero: true }, "", location.href);
    function onPop() {
      history.pushState({ ...history.state, mesero: true }, "", location.href);
      if (tableRef.current && cartCount.current > 0) setConfirmLeave(true);
      else setTable(null);
    }
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  // La confirmación de "enviado" se cierra sola.
  useEffect(() => {
    if (!sent) return;
    const t = setTimeout(() => setSent(null), 2500);
    return () => clearTimeout(t);
  }, [sent]);

  const q = normalize(query);
  const visible = useMemo(
    () =>
      dishes.filter(
        (d) => (cat === "todas" || d.category_id === cat) && (!q || normalize(`${d.name} ${d.description}`).includes(q)),
      ),
    [dishes, cat, q],
  );

  function change(id: string, delta: number) {
    setCart((c) => {
      const qty = Math.min(50, (c[id] ?? 0) + delta);
      const next = { ...c };
      if (qty <= 0) delete next[id];
      else next[id] = qty;
      return next;
    });
  }

  function reset() {
    setCart({});
    setNote("");
    setQuery("");
    setCat("todas");
    setTable(null);
    setReviewing(false);
    setConfirmLeave(false);
  }

  async function send() {
    if (!table || count === 0) return;
    setSending(true);
    const { error } = await createClient().rpc("place_order", {
      p_slug: restaurant.slug,
      p_table: table,
      p_items: lines.map((l) => ({ dish_id: l.dish.id, quantity: l.qty })),
      p_note: note.trim(),
    });
    setSending(false);
    if (error) {
      toast.error(error.code === "P0001" ? `${error.message}.` : "No se pudo enviar. Revisa la conexión.");
      return;
    }
    setSent({ table, total });
    reset();
    router.refresh();
  }

  async function markDelivered(order: Order) {
    setDelivered((s) => new Set(s).add(order.id));
    const { error } = await createClient().rpc("waiter_mark_delivered", { p_code: code, p_order: order.id });
    if (error) {
      setDelivered((s) => {
        const n = new Set(s);
        n.delete(order.id);
        return n;
      });
      return toast.error("No se pudo marcar. Revisa la conexión.");
    }
    toast.success(`Pedido de la mesa ${order.table_number} entregado.`);
    router.refresh();
  }

  // Confirmación grande después de enviar --------------------------------------
  if (sent) {
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center gap-4 bg-primary p-6 text-center text-primary-foreground" role="status">
        <CheckCircle2 className="size-10" aria-hidden="true" />
        <p className="text-2xl font-semibold tracking-tight">Enviado a la cocina</p>
        <p className="text-sm opacity-80">
          Mesa {sent.table} · {formatCOP(sent.total)}
        </p>
        <Button variant="secondary" className="mt-2" onClick={() => setSent(null)}>
          Tomar otro pedido
        </Button>
      </div>
    );
  }

  // Paso 1: elegir la mesa ---------------------------------------------------
  if (!table) {
    const busy = new Set(open.map((o) => o.table_number)).size;
    return (
      <div className="min-h-dvh bg-muted/40">
        <Header
          title="Tomar pedido"
          subtitle={`${restaurant.name} · ${busy} ${busy === 1 ? "mesa ocupada" : "mesas ocupadas"}`}
          right={<p className="text-sm font-medium tabular-nums">{clock(new Date(now).toISOString())}</p>}
        />
        <main className="mx-auto max-w-6xl px-5 py-8 lg:px-8">
          {!restaurant.accepting_orders ? (
            <p className="mb-4 rounded-lg border border-destructive/40 bg-background p-3 text-sm text-destructive">
              Los pedidos están pausados. Pídele al encargado que los active para poder enviar a la cocina.
            </p>
          ) : null}
          <h1 className="mb-4 text-2xl font-semibold tracking-tight">¿Para qué mesa?</h1>
          <ul className="grid grid-cols-3 gap-3 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-8">
            {Array.from({ length: restaurant.tables_count }, (_, i) => i + 1).map((t) => {
              const list = ordersOf(t);
              const oldest = list[0];
              const mins = oldest ? minutesSince(oldest.created_at, now) : 0;
              const late = oldest && mins >= LATE_MIN;
              const preparing = list.length > 0 && list.every((o) => o.status === "en_preparacion");
              return (
                <li key={t}>
                  <button
                    onClick={() => {
                      setTable(t);
                      window.scrollTo(0, 0);
                    }}
                    className={cn(
                      "flex h-24 w-full flex-col justify-between rounded-xl border bg-background p-2.5 text-left shadow-xs transition outline-none hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring/50 active:scale-[0.98]",
                      oldest && "border-foreground",
                      late && "border-destructive",
                    )}
                  >
                    <span className="flex items-baseline justify-between">
                      <span className="text-xs text-muted-foreground">Mesa</span>
                      {oldest ? (
                        <span className={cn("flex items-center gap-1 text-xs font-medium tabular-nums", late && "text-destructive")}>
                          <Clock className="size-3" aria-hidden="true" />
                          {mins} min
                        </span>
                      ) : null}
                    </span>
                    <span className="text-2xl leading-none font-semibold tabular-nums">{t}</span>
                    <span className={cn("text-xs", oldest ? "font-medium" : "text-muted-foreground")}>
                      {!oldest ? "Libre" : preparing ? "Preparando" : list.length > 1 ? `${list.length} pedidos` : "Pedido nuevo"}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </main>
      </div>
    );
  }

  // Paso 2: platos -------------------------------------------------------------
  const already = ordersOf(table);

  const cartPanel = (
    <div className="flex h-full flex-col">
      <div className="flex-1 overflow-y-auto">
        {already.length ? (
          <section aria-label="Lo que ya pidió esta mesa" className="border-b bg-muted/50 px-4 py-3">
            <p className="mb-2 text-xs font-medium tracking-wide text-muted-foreground uppercase">Ya pidió</p>
            <ul className="space-y-3">
              {already.map((o) => (
                <li key={o.id} className="rounded-lg border bg-background p-3">
                  <p className="mb-1.5 flex items-center justify-between gap-2 text-xs text-muted-foreground">
                    <span>
                      {clock(o.created_at)} · {timeAgo(o.created_at, now)}
                    </span>
                    <Badge variant={o.status === "nuevo" ? "default" : "secondary"}>
                      {o.status === "nuevo" ? "Nuevo" : "Preparando"}
                    </Badge>
                  </p>
                  <ul className="text-sm">
                    {(o.order_items ?? []).map((it) => (
                      <li key={it.id}>
                        <span className="font-semibold tabular-nums">{it.quantity}×</span> {it.name}
                      </li>
                    ))}
                  </ul>
                  <Button variant="outline" size="sm" className="mt-2 w-full" onClick={() => markDelivered(o)}>
                    <Check aria-hidden="true" /> Ya lo entregué
                  </Button>
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        <p className="px-4 pt-3 text-xs font-medium tracking-wide text-muted-foreground uppercase">Pedido nuevo</p>
        {lines.length === 0 ? (
          <p className="flex flex-col items-center gap-2 p-6 text-center text-sm text-muted-foreground">
            <ShoppingBag className="size-6" aria-hidden="true" />
            Toca un plato para agregarlo.
          </p>
        ) : (
          <ul className="divide-y px-4">
            {lines.map(({ dish, qty }) => (
              <li key={dish.id} className="flex items-center gap-2 py-2.5">
                <span className="min-w-0 flex-1">
                  <span className="block text-sm leading-snug">{dish.name}</span>
                  <span className="text-xs text-muted-foreground tabular-nums">{formatCOP(dish.price * qty)}</span>
                </span>
                <Button variant="outline" size="icon-sm" onClick={() => change(dish.id, -1)} aria-label={`Quitar uno de ${dish.name}`}>
                  <Minus aria-hidden="true" />
                </Button>
                <span className="w-6 text-center text-sm font-semibold tabular-nums">{qty}</span>
                <Button variant="outline" size="icon-sm" onClick={() => change(dish.id, 1)} aria-label={`Agregar otro ${dish.name}`}>
                  <Plus aria-hidden="true" />
                </Button>
              </li>
            ))}
          </ul>
        )}
      </div>
      <div className="space-y-3 border-t p-4">
        <div className="grid gap-1.5">
          <Label htmlFor="m-nota">Nota para la cocina</Label>
          <Textarea id="m-nota" rows={2} maxLength={300} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Ej: sin cebolla" />
        </div>
        <p className="flex justify-between font-semibold tabular-nums">
          <span>Total</span>
          <span>{formatCOP(total)}</span>
        </p>
        <Button className="w-full" disabled={!count || sending} onClick={send}>
          {sending ? <Loader2 className="animate-spin" aria-hidden="true" /> : <Send aria-hidden="true" />}
          Enviar a cocina · Mesa {table}
        </Button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-dvh flex-col bg-muted/40">
      <Header
        title={`Mesa ${table}`}
        subtitle={count ? `${count} ${count === 1 ? "plato" : "platos"} · ${formatCOP(total)}` : already.length ? `${already.length} pedido(s) en curso` : "Mesa libre"}
        left={
          <Button variant="outline" size="sm" onClick={() => (count ? setConfirmLeave(true) : reset())}>
            <ArrowLeft aria-hidden="true" />
            Mesas
          </Button>
        }
      />
      <div className="flex flex-1 lg:grid lg:grid-cols-[1fr_340px]">
        <main className="min-w-0 flex-1 p-5 pb-24 lg:p-8 lg:pb-8">
          <div className="relative mb-3">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
            <Input
              type="search"
              aria-label="Buscar un plato"
              placeholder="Buscar un plato"
              className="bg-background pl-9"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
          <div className="-mx-4 mb-4 overflow-x-auto px-4 [scrollbar-width:none]">
            <div className="flex gap-2" role="group" aria-label="Categorías">
              {[{ id: "todas", name: "Todo" }, ...categories].map((c) => (
                <Button
                  key={c.id}
                  variant={cat === c.id ? "default" : "outline"}
                  size="sm" className="shrink-0 rounded-full"
                  aria-pressed={cat === c.id}
                  onClick={() => setCat(c.id)}
                >
                  {c.name}
                </Button>
              ))}
            </div>
          </div>
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
            {visible.map((d) => {
              const qty = cart[d.id] ?? 0;
              return (
                <li key={d.id}>
                  <div
                    className={cn(
                      "relative flex h-full flex-col overflow-hidden rounded-xl border bg-background shadow-xs",
                      qty > 0 && "border-foreground ring-1 ring-foreground",
                      !d.available && "opacity-50",
                    )}
                  >
                    <button
                      disabled={!d.available}
                      onClick={() => change(d.id, 1)}
                      className="flex flex-1 flex-col text-left outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 active:bg-accent disabled:cursor-not-allowed"
                      aria-label={`Agregar ${d.name}`}
                    >
                      <span className="relative block aspect-[4/3] bg-muted">
                        {d.image_url ? (
                          <Image src={d.image_url} alt="" fill sizes="200px" className={cn("object-cover", !d.available && "grayscale")} />
                        ) : (
                          <span className="flex size-full items-center justify-center text-muted-foreground">
                            <UtensilsCrossed className="size-5" aria-hidden="true" />
                          </span>
                        )}
                        {qty > 0 ? (
                          <span className="absolute top-2 right-2 flex size-7 items-center justify-center rounded-full bg-primary text-sm font-semibold text-primary-foreground tabular-nums">
                            {qty}
                          </span>
                        ) : null}
                      </span>
                      <span className="block p-2.5">
                        <span className="block text-sm leading-snug font-medium">{d.name}</span>
                        <span className="text-sm text-muted-foreground tabular-nums">
                          {d.available ? formatCOP(d.price) : "Agotado"}
                        </span>
                      </span>
                    </button>
                    {qty > 0 ? (
                      <Button
                        variant="secondary"
                        size="sm"
                        className="m-2 mt-0 h-8"
                        onClick={() => change(d.id, -1)}
                        aria-label={`Quitar uno de ${d.name}`}
                      >
                        <Minus aria-hidden="true" /> Quitar uno
                      </Button>
                    ) : null}
                  </div>
                </li>
              );
            })}
          </ul>
          {visible.length === 0 ? <p className="py-10 text-center text-muted-foreground">No hay platos con ese nombre.</p> : null}
        </main>

        {/* Pedido: a la derecha en tablet/PC; abajo en el celular */}
        <aside className="sticky top-14 hidden h-[calc(100dvh-3.5rem)] border-l bg-background lg:block" aria-label="Pedido de la mesa">
          {cartPanel}
        </aside>
      </div>

      <div className="fixed inset-x-0 bottom-0 z-20 border-t bg-background p-3 lg:hidden">
        <Button className="w-full justify-between" onClick={() => setReviewing(true)}>
          <span className="flex items-center gap-2">
            <ShoppingBag aria-hidden="true" />
            {count ? "Ver pedido" : already.length ? "Ver lo que ya pidió" : "Ver pedido"}
            {count ? <Badge variant="secondary" className="tabular-nums">{count}</Badge> : null}
          </span>
          <span className="tabular-nums">{formatCOP(total)}</span>
        </Button>
      </div>
      <Drawer open={reviewing} onOpenChange={setReviewing}>
        <DrawerContent className="max-h-[90dvh]">
          <DrawerHeader className="text-left">
            <DrawerTitle>Mesa {table}</DrawerTitle>
          </DrawerHeader>
          {cartPanel}
        </DrawerContent>
      </Drawer>

      <AlertDialog open={confirmLeave} onOpenChange={setConfirmLeave}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>¿Volver a las mesas?</AlertDialogTitle>
            <AlertDialogDescription>
              Tienes {count} {count === 1 ? "plato" : "platos"} sin enviar para la mesa {table}. Si vuelves, se borran.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Seguir con la mesa {table}</AlertDialogCancel>
            <AlertDialogAction variant="destructive" onClick={reset}>Borrar y volver</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function Header({ title, subtitle, left, right }: { title: string; subtitle: string; left?: React.ReactNode; right?: React.ReactNode }) {
  return (
    <header className="sticky top-0 z-10 flex h-14 items-center gap-3 border-b bg-background px-4">
      {left ?? (
        <span className="flex size-8 items-center justify-center rounded-md bg-primary text-primary-foreground">
          <LogoMark className="size-4" title="Kodo" />
        </span>
      )}
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm leading-tight font-semibold">{title}</p>
        <p className="truncate text-xs text-muted-foreground">{subtitle}</p>
      </div>
      {right}
    </header>
  );
}
