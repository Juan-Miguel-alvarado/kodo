import type { Metadata } from "next";
import { requireRestaurant } from "@/lib/panel";
import { Metrics, type MetricsData } from "@/components/panel/Metrics";

export const metadata: Metadata = { title: "Métricas" };

const TZ = "America/Bogota";
const dayKey = new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" });
const hourOf = new Intl.DateTimeFormat("en-US", { timeZone: TZ, hour: "numeric", hourCycle: "h23" });
const dayLabel = new Intl.DateTimeFormat("es-CO", { timeZone: TZ, day: "numeric", month: "short" });

type Row = { total: number; created_at: string; table_number: number; order_items: { name: string; quantity: number; unit_price: number }[] };

export default async function Page() {
  return <Metrics data={await loadMetrics()} />;
}

/** Calcula las métricas en el servidor (fuera del componente: usa la hora actual). */
async function loadMetrics(): Promise<MetricsData> {
  const { supabase, restaurant } = await requireRestaurant();
  const since = new Date(Date.now() - 1000 * 60 * 60 * 24 * 30);
  const { data } = await supabase
    .from("orders")
    .select("total, created_at, table_number, order_items(name, quantity, unit_price)")
    .eq("restaurant_id", restaurant.id)
    .gte("created_at", since.toISOString())
    .order("created_at")
    .limit(5000);
  const orders = (data ?? []) as Row[];

  // Ventas por día (últimos 30 días, también los días sin ventas).
  const days = new Map<string, { label: string; ventas: number; pedidos: number }>();
  for (let i = 29; i >= 0; i--) {
    const d = new Date(Date.now() - i * 86_400_000);
    days.set(dayKey.format(d), { label: dayLabel.format(d), ventas: 0, pedidos: 0 });
  }
  const hours = Array.from({ length: 24 }, (_, h) => ({ hora: `${h}h`, pedidos: 0 }));
  const dishes = new Map<string, { name: string; cantidad: number; ventas: number }>();

  for (const o of orders) {
    const d = days.get(dayKey.format(new Date(o.created_at)));
    if (d) {
      d.ventas += o.total;
      d.pedidos += 1;
    }
    hours[Number(hourOf.format(new Date(o.created_at))) % 24].pedidos += 1;
    for (const it of o.order_items) {
      const cur = dishes.get(it.name) ?? { name: it.name, cantidad: 0, ventas: 0 };
      cur.cantidad += it.quantity;
      cur.ventas += it.quantity * it.unit_price;
      dishes.set(it.name, cur);
    }
  }

  const series = [...days.values()];
  const today = series.at(-1)!;
  const yesterday = series.at(-2)!;
  const week = series.slice(-7).reduce((s, d) => s + d.ventas, 0);
  const prevWeek = series.slice(-14, -7).reduce((s, d) => s + d.ventas, 0);
  const total = orders.reduce((s, o) => s + o.total, 0);

  return {
    today: { ventas: today.ventas, pedidos: today.pedidos, ventasAyer: yesterday.ventas },
    week: { ventas: week, prev: prevWeek },
    month: { ventas: total, pedidos: orders.length, ticket: orders.length ? Math.round(total / orders.length) : 0 },
    series,
    hours: hours.slice(6, 23),
    top: [...dishes.values()].sort((a, b) => b.cantidad - a.cantidad).slice(0, 5),
  };
}
