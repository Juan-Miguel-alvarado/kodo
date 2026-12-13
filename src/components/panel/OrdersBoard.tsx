"use client";

import { useReducedMotionSafe } from "@/lib/reduced-motion";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { motion } from "motion/react";
import { formatCOP } from "@/lib/format";
import { clock, timeAgo } from "@/lib/time";
import type { Order, OrderStatus } from "@/lib/types";
import { AlertCircle, Bell, BellOff, NotebookPen, Check, ChefHat, Clock, Inbox, MessageSquareText, UtensilsCrossed } from "lucide-react";
import { cn } from "@/lib/utils";
import { PageHeader } from "@/components/panel/PanelNav";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Toggle } from "@/components/ui/toggle";

type Props = {
  restaurantId: string;
  slug: string;
  initialOrders: Order[];
};

const NEXT: Record<OrderStatus, { status: OrderStatus; label: string } | null> = {
  nuevo: { status: "en_preparacion", label: "Empezar a preparar" },
  en_preparacion: { status: "entregado", label: "Listo, entregado" },
  entregado: null,
};

const TABS: { status: OrderStatus; label: string; icon: typeof Inbox; empty: string }[] = [
  { status: "nuevo", label: "Nuevos", icon: Inbox, empty: "No hay pedidos nuevos. Te avisamos cuando llegue uno." },
  { status: "en_preparacion", label: "Preparando", icon: ChefHat, empty: "No estás preparando nada ahora." },
  { status: "entregado", label: "Entregados", icon: Check, empty: "Todavía no has entregado pedidos hoy." },
];

/** Minutos que un pedido nuevo puede esperar antes de marcarse como "lleva rato". */
const LATE_MIN = 10;

function beep() {
  try {
    const ctx = new AudioContext();
    [0, 0.25].forEach((t) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.frequency.value = 880;
      gain.gain.setValueAtTime(0.25, ctx.currentTime + t);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + t + 0.2);
      osc.connect(gain).connect(ctx.destination);
      osc.start(ctx.currentTime + t);
      osc.stop(ctx.currentTime + t + 0.2);
    });
  } catch {
    /* sin sonido */
  }
}

export function OrdersBoard({ restaurantId, slug, initialOrders }: Props) {
  const [orders, setOrders] = useState(initialOrders);
  const [live, setLive] = useState<"conectando" | "en-vivo" | "sin-conexion">("conectando");
  const [sound, setSound] = useState(false);
  const [fresh, setFresh] = useState<Set<string>>(new Set());
  const [now, setNow] = useState(() => Date.now());
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState<OrderStatus>("nuevo");
  const soundRef = useRef(sound);
  useEffect(() => {
    soundRef.current = sound;
  }, [sound]);

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 15_000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    const supabase = createClient();
    let active = true;
    async function loadOne(id: string) {
      const { data } = await supabase
        .from("orders")
        .select("*, order_items(id, name, unit_price, quantity, dishes(image_url))")
        .eq("id", id)
        .single();
      return data as Order | null;
    }
    const channel = supabase
      .channel(`pedidos-${restaurantId}`)
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "orders", filter: `restaurant_id=eq.${restaurantId}` },
        async (payload) => {
          const order = await loadOne((payload.new as Order).id);
          if (!order) return;
          setOrders((prev) => (prev.some((o) => o.id === order.id) ? prev : [order, ...prev]));
          setFresh((prev) => new Set(prev).add(order.id));
          if (soundRef.current) beep();
        },
      )
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "orders", filter: `restaurant_id=eq.${restaurantId}` },
        (payload) => {
          const updated = payload.new as Order;
          setOrders((prev) => prev.map((o) => (o.id === updated.id ? { ...o, status: updated.status } : o)));
        },
      )
      .subscribe((status) => {
        if (!active) return;
        if (status === "SUBSCRIBED") setLive("en-vivo");
        else if (status === "CHANNEL_ERROR" || status === "TIMED_OUT" || status === "CLOSED") setLive("sin-conexion");
      });
    return () => {
      active = false;
      supabase.removeChannel(channel);
    };
  }, [restaurantId]);

  const newCount = orders.filter((o) => o.status === "nuevo").length;
  useEffect(() => {
    document.title = newCount ? `(${newCount}) Pedidos · Kodo` : "Pedidos · Kodo";
  }, [newCount]);

  async function advance(group: Order[]) {
    const next = NEXT[group[0].status];
    if (!next) return;
    setError(null);
    const ids = new Set(group.map((o) => o.id));
    const previous = orders;
    setOrders(orders.map((o) => (ids.has(o.id) ? { ...o, status: next.status } : o)));
    setFresh((prev) => new Set([...prev].filter((id) => !ids.has(id))));
    const { error: dbError } = await createClient().from("orders").update({ status: next.status }).in("id", [...ids]);
    if (dbError) {
      setOrders(previous);
      setError("No se pudo cambiar el estado. Revisa tu conexión.");
    }
  }

  const soundToggle = (
    <Toggle
      variant="outline"
      pressed={sound}
      onPressedChange={(on) => {
        setSound(on);
        if (on) beep();
      }}
    >
      {sound ? <Bell aria-hidden="true" /> : <BellOff aria-hidden="true" />}
      {sound ? "Sonido activado" : "Activar sonido"}
    </Toggle>
  );

  return (
    <div>
      <PageHeader title="Pedidos de hoy">
        <div className="flex flex-wrap gap-2">
          <Button asChild variant="outline">
            <Link href="/panel/meseros"><NotebookPen aria-hidden="true" /> Meseros</Link>
          </Button>
          {soundToggle}
        </div>
      </PageHeader>

      <p className="-mt-6 mb-8 flex items-center gap-2 text-sm text-muted-foreground" role="status">
        <span className="relative flex size-2" aria-hidden="true">
          {live === "en-vivo" ? <span className="absolute inline-flex size-full animate-ping rounded-full bg-foreground opacity-40" /> : null}
          <span className={cn("relative inline-flex size-2 rounded-full", live === "sin-conexion" ? "bg-destructive" : live === "en-vivo" ? "bg-foreground" : "bg-muted-foreground")} />
        </span>
        {live === "en-vivo" ? "En vivo: los pedidos nuevos aparecen solos." : live === "conectando" ? "Conectando…" : "Sin conexión. Recarga la página."}
      </p>

      {error ? (
        <Alert variant="destructive" className="mb-6">
          <AlertCircle />
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      ) : null}

      {orders.length === 0 ? (
        <div className="mb-8 rounded-xl border border-dashed p-10 text-center">
          <Inbox className="mx-auto size-8 text-muted-foreground" aria-hidden="true" />
          <p className="mt-3 font-medium">Aún no hay pedidos</p>
          <p className="mx-auto mt-1 max-w-sm text-sm text-muted-foreground">
            Aparecerán aquí al instante. Puedes probar abriendo{" "}
            <Link href={`/r/${slug}?mesa=1`} target="_blank" className="font-medium text-foreground underline underline-offset-4">tu menú como la mesa 1</Link>.
          </p>
        </div>
      ) : null}

      <Tabs value={tab} onValueChange={(v) => setTab(v as OrderStatus)}>
        <TabsList className="h-auto w-full justify-start gap-1 p-1 sm:w-auto">
          {TABS.map(({ status, label, icon: Icon }) => {
            const n = orders.filter((o) => o.status === status).length;
            return (
              <TabsTrigger key={status} value={status} className="h-10 flex-1 gap-2 px-4 sm:flex-none">
                <Icon aria-hidden="true" />
                {label}
                <span
                  className={cn(
                    "rounded-full px-2 text-xs tabular-nums",
                    status === "nuevo" && n > 0 ? "bg-primary text-primary-foreground" : "bg-muted-foreground/15",
                  )}
                >
                  {n}
                </span>
              </TabsTrigger>
            );
          })}
        </TabsList>

        {TABS.map((t) => {
          const list = orders.filter((o) => o.status === t.status);
          const groups = groupByTable(list, t.status);
          return (
            <TabsContent key={t.status} value={t.status} className="mt-6">
              {groups.length === 0 ? (
                <p className="rounded-xl border border-dashed p-10 text-center text-sm text-muted-foreground">{t.empty}</p>
              ) : (
                <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                  {groups.map((group) => (
                    <li key={group[0].id}>
                      <MaybeAnimate on={group.some((o) => fresh.has(o.id))}>
                        <TableCard orders={group} now={now} fresh={fresh} onAdvance={() => advance(group)} />
                      </MaybeAnimate>
                    </li>
                  ))}
                </ul>
              )}
            </TabsContent>
          );
        })}
      </Tabs>
    </div>
  );
}

/**
 * Junta los pedidos activos de una misma mesa en un grupo (del más viejo al más nuevo).
 * Los grupos que más esperan van primero. Los entregados no se juntan: pueden ser otros clientes.
 */
function groupByTable(list: Order[], status: OrderStatus): Order[][] {
  if (status === "entregado") return list.slice(0, 30).map((o) => [o]);
  const byTable = new Map<number, Order[]>();
  for (const o of [...list].sort((a, b) => a.created_at.localeCompare(b.created_at))) {
    byTable.set(o.table_number, [...(byTable.get(o.table_number) ?? []), o]);
  }
  return [...byTable.values()].sort((a, b) => a[0].created_at.localeCompare(b[0].created_at));
}

/** "3 min", "1 h 5 min". */
function waitText(minutes: number) {
  if (minutes < 1) return "Ahora";
  if (minutes < 60) return `${minutes} min`;
  return `${Math.floor(minutes / 60)} h ${minutes % 60} min`;
}

function ItemRow({ item }: { item: NonNullable<Order["order_items"]>[number] }) {
  return (
    <li className="flex items-center gap-3 py-1.5">
      <span className="flex h-7 min-w-7 shrink-0 items-center justify-center rounded-md border px-1 text-sm font-semibold tabular-nums">
        {item.quantity}
      </span>
      {item.dishes?.image_url ? (
        <Image src={item.dishes.image_url} alt="" width={32} height={32} className="size-8 shrink-0 rounded object-cover" />
      ) : (
        <span className="flex size-8 shrink-0 items-center justify-center rounded bg-muted text-muted-foreground">
          <UtensilsCrossed className="size-3.5" aria-hidden="true" />
        </span>
      )}
      <span className="min-w-0 flex-1 text-base leading-snug">{item.name}</span>
    </li>
  );
}

function TableCard({ orders, now, fresh, onAdvance }: { orders: Order[]; now: number; fresh: Set<string>; onAdvance: () => void }) {
  const first = orders[0];
  const status = first.status;
  const next = NEXT[status];
  const minutes = Math.max(0, Math.floor((now - new Date(first.created_at).getTime()) / 60000));
  const active = status !== "entregado";
  const late = active && minutes >= LATE_MIN;
  const total = orders.reduce((n, o) => n + o.total, 0);
  const many = orders.length > 1;
  const anyFresh = orders.some((o) => fresh.has(o.id));

  return (
    <Card className={cn("gap-0 py-0", anyFresh && "ring-2 ring-foreground", late && "border-destructive/60", !active && "opacity-75")}>
      {/* Mesa a la izquierda; espera grande a la derecha */}
      <div className="flex items-start justify-between gap-3 px-4 pt-4 pb-3">
        <div className="min-w-0">
          <p className="flex items-center gap-2 text-base font-semibold">
            Mesa {first.table_number}
            {anyFresh ? <Badge className="h-5 px-1.5 text-[11px]">Nuevo</Badge> : null}
          </p>
          <p className="text-xs text-muted-foreground">
            Pidió {clock(first.created_at)}
            {many ? ` · ${orders.length} pedidos` : ""}
          </p>
        </div>
        {active ? (
          <div className={cn("text-right", late ? "text-destructive" : "")}>
            <p className="flex items-center justify-end gap-1 text-2xl leading-none font-semibold whitespace-nowrap tabular-nums">
              <Clock className="size-4" aria-hidden="true" />
              {waitText(minutes)}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">{late ? "esperando, ¡apúrate!" : "esperando"}</p>
          </div>
        ) : (
          <p className="text-xs text-muted-foreground">{timeAgo(first.created_at, now)}</p>
        )}
      </div>

      {/* Platos, separados por pedido si la mesa pidió varias veces */}
      <div className="border-t px-4 py-2">
        {orders.map((order, i) => (
          <section key={order.id} aria-label={many ? `Pedido ${i + 1} de la mesa ${order.table_number}` : undefined} className={i > 0 ? "mt-2 border-t border-dashed pt-2" : ""}>
            {many ? (
              <p className="flex items-center justify-between pb-0.5 text-xs text-muted-foreground">
                <span className="font-medium text-foreground">
                  Pedido {i + 1}
                  {fresh.has(order.id) ? " · nuevo" : ""}
                </span>
                <span className="tabular-nums">{clock(order.created_at)} · {timeAgo(order.created_at, now)}</span>
              </p>
            ) : null}
            <ul>
              {(order.order_items ?? []).map((item) => (
                <ItemRow key={item.id} item={item} />
              ))}
            </ul>
            {order.note ? (
              <p className="mt-1 mb-1 flex gap-2 rounded-md bg-muted px-2.5 py-2 text-sm">
                <MessageSquareText className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                <span>{order.note}</span>
              </p>
            ) : null}
          </section>
        ))}
      </div>

      {/* Total y acción en una línea */}
      <div className="mt-auto flex flex-wrap items-center gap-3 border-t px-4 py-3">
        <p className="text-sm">
          <span className="text-muted-foreground">Total </span>
          <span className="font-semibold tabular-nums">{formatCOP(total)}</span>
        </p>
        {next ? (
          <Button variant={status === "nuevo" ? "default" : "outline"} className="ml-auto" onClick={onAdvance}>
            {status === "nuevo" ? <ChefHat aria-hidden="true" /> : <Check aria-hidden="true" />}
            {next.label}
            {many ? ` (${orders.length})` : ""}
          </Button>
        ) : null}
      </div>
    </Card>
  );
}

/** Solo los pedidos que acaban de llegar entran con animación. El envoltorio es siempre
 * el mismo para no perder el foco del botón al cambiar de estado. */
function MaybeAnimate({ on, children }: { on: boolean; children: React.ReactNode }) {
  const reduce = useReducedMotionSafe();
  return (
    <motion.div
      initial={on && !reduce ? { scale: 0.9, opacity: 0 } : false}
      animate={{ scale: 1, opacity: 1 }}
      transition={{ type: "spring", stiffness: 350, damping: 40 }}
    >
      {children}
    </motion.div>
  );
}
