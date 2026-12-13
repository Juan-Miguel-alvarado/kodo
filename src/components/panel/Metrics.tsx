"use client";

import { Area, AreaChart, Bar, BarChart, CartesianGrid, XAxis } from "recharts";
import { TrendingDown, TrendingUp } from "lucide-react";
import { formatCOP } from "@/lib/format";
import { PageHeader } from "@/components/panel/PanelNav";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from "@/components/ui/chart";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

export type MetricsData = {
  today: { ventas: number; pedidos: number; ventasAyer: number };
  week: { ventas: number; prev: number };
  month: { ventas: number; pedidos: number; ticket: number };
  series: { label: string; ventas: number; pedidos: number }[];
  hours: { hora: string; pedidos: number }[];
  top: { name: string; cantidad: number; ventas: number }[];
};

const salesConfig = { ventas: { label: "Ventas", color: "var(--chart-1)" } } satisfies ChartConfig;
const ordersConfig = { pedidos: { label: "Pedidos", color: "var(--chart-1)" } } satisfies ChartConfig;

function Change({ now, before }: { now: number; before: number }) {
  if (!before) return null;
  const pct = Math.round(((now - before) / before) * 100);
  const Icon = pct >= 0 ? TrendingUp : TrendingDown;
  return (
    <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
      <Icon className="size-3.5" aria-hidden="true" />
      {pct >= 0 ? "+" : ""}
      {pct}%
    </span>
  );
}

function Kpi({ title, value, hint }: { title: string; value: string; hint: React.ReactNode }) {
  return (
    <Card className="gap-2 py-5">
      <CardHeader className="px-5">
        <CardDescription>{title}</CardDescription>
        <CardTitle className="text-2xl font-semibold tabular-nums">{value}</CardTitle>
      </CardHeader>
      <CardContent className="px-5 text-xs text-muted-foreground">{hint}</CardContent>
    </Card>
  );
}

export function Metrics({ data }: { data: MetricsData }) {
  const max = Math.max(1, ...data.top.map((t) => t.cantidad));
  return (
    <div>
      <PageHeader title="Métricas" description="Cómo le va a tu restaurante en los últimos 30 días." />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Kpi
          title="Ventas de hoy"
          value={formatCOP(data.today.ventas)}
          hint={<span className="flex items-center gap-2">vs. ayer <Change now={data.today.ventas} before={data.today.ventasAyer} /></span>}
        />
        <Kpi title="Pedidos de hoy" value={String(data.today.pedidos)} hint="Contando los que están en preparación" />
        <Kpi
          title="Ventas de la semana"
          value={formatCOP(data.week.ventas)}
          hint={<span className="flex items-center gap-2">vs. semana pasada <Change now={data.week.ventas} before={data.week.prev} /></span>}
        />
        <Kpi title="Ticket promedio" value={formatCOP(data.month.ticket)} hint={`${data.month.pedidos} pedidos en 30 días`} />
      </div>

      <Card className="mt-4">
        <Tabs defaultValue="ventas">
          <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-3">
            <div className="space-y-1.5">
              <CardTitle>Últimos 30 días</CardTitle>
              <CardDescription>Total: {formatCOP(data.month.ventas)}</CardDescription>
            </div>
            <TabsList>
              <TabsTrigger value="ventas">Ventas</TabsTrigger>
              <TabsTrigger value="pedidos">Pedidos</TabsTrigger>
            </TabsList>
          </CardHeader>
          <CardContent>
            <TabsContent value="ventas">
              <ChartContainer config={salesConfig} className="aspect-auto h-64 w-full">
                <AreaChart data={data.series} margin={{ left: 4, right: 4 }}>
                  <defs>
                    <linearGradient id="fillVentas" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="var(--color-ventas)" stopOpacity={0.25} />
                      <stop offset="95%" stopColor="var(--color-ventas)" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid vertical={false} />
                  <XAxis dataKey="label" tickLine={false} axisLine={false} tickMargin={8} minTickGap={24} />
                  <ChartTooltip cursor={false} content={<ChartTooltipContent formatter={(v) => formatCOP(Number(v))} />} />
                  <Area dataKey="ventas" type="monotone" stroke="var(--color-ventas)" strokeWidth={2} fill="url(#fillVentas)" />
                </AreaChart>
              </ChartContainer>
            </TabsContent>
            <TabsContent value="pedidos">
              <ChartContainer config={ordersConfig} className="aspect-auto h-64 w-full">
                <BarChart data={data.series} margin={{ left: 4, right: 4 }}>
                  <CartesianGrid vertical={false} />
                  <XAxis dataKey="label" tickLine={false} axisLine={false} tickMargin={8} minTickGap={24} />
                  <ChartTooltip cursor={false} content={<ChartTooltipContent />} />
                  <Bar dataKey="pedidos" fill="var(--color-pedidos)" radius={4} />
                </BarChart>
              </ChartContainer>
            </TabsContent>
          </CardContent>
        </Tabs>
      </Card>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Platos más pedidos</CardTitle>
            <CardDescription>Por cantidad vendida</CardDescription>
          </CardHeader>
          <CardContent>
            {data.top.length === 0 ? <p className="text-sm text-muted-foreground">Todavía no hay ventas.</p> : null}
            <ol className="space-y-4">
              {data.top.map((t, i) => (
                <li key={t.name} className="grid gap-1.5">
                  <div className="flex items-baseline justify-between gap-3 text-sm">
                    <span className="truncate"><span className="mr-2 text-muted-foreground tabular-nums">{i + 1}</span>{t.name}</span>
                    <span className="shrink-0 tabular-nums text-muted-foreground">{t.cantidad} · {formatCOP(t.ventas)}</span>
                  </div>
                  <div className="h-1.5 rounded-full bg-muted">
                    <div className="h-full rounded-full bg-foreground" style={{ width: `${(t.cantidad / max) * 100}%` }} />
                  </div>
                </li>
              ))}
            </ol>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Horas pico</CardTitle>
            <CardDescription>Pedidos por hora del día</CardDescription>
          </CardHeader>
          <CardContent>
            <ChartContainer config={ordersConfig} className="aspect-auto h-56 w-full">
              <BarChart data={data.hours}>
                <XAxis dataKey="hora" tickLine={false} axisLine={false} tickMargin={8} interval={1} />
                <ChartTooltip cursor={false} content={<ChartTooltipContent />} />
                <Bar dataKey="pedidos" fill="var(--color-pedidos)" radius={4} />
              </BarChart>
            </ChartContainer>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
