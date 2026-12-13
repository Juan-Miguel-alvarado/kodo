"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { formatCOP, normalize } from "@/lib/format";
import { orderTotal } from "@/lib/whatsapp";
import type { Banner, CartLine, Category, Dish, Restaurant } from "@/lib/types";
import { OrderSheet } from "./OrderSheet";
import { LogoMark } from "@/components/brand/Logo";
import { CheckCircle2, Clock, MapPin, Megaphone, Minus, Plus, Search, ShoppingBag } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

type Props = {
  restaurant: Restaurant;
  categories: Category[];
  dishes: Dish[];
  banners: Banner[];
  initialTable: number | null;
};

export function Menu({ restaurant, categories, dishes, banners, initialTable }: Props) {
  const canOrder = restaurant.accepting_orders;
  const storageKey = `menuqr:cart:${restaurant.slug}`;
  const [query, setQuery] = useState("");
  const [cart, setCart] = useState<CartLine[]>([]);
  const [open, setOpen] = useState(false);
  const [sent, setSent] = useState<{ table: number | null; total: number } | null>(null);

  // El pedido se guarda en el celular por si se recarga la página.
  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(storageKey) ?? "[]") as CartLine[];
      // Nombre y precio siempre se toman del menú actual, no de lo guardado.
      const valid = saved.flatMap((l) => {
        const d = dishes.find((x) => x.id === l.dishId && x.available);
        return d ? [{ dishId: d.id, name: d.name, price: d.price, quantity: l.quantity }] : [];
      });
      // eslint-disable-next-line react-hooks/set-state-in-effect -- leer localStorage solo es posible después de montar
      if (valid.length) setCart(valid);
    } catch {
      /* ignorar */
    }
  }, [storageKey, dishes]);

  useEffect(() => {
    localStorage.setItem(storageKey, JSON.stringify(cart));
  }, [cart, storageKey]);

  const q = normalize(query);
  const visible = useMemo(
    () => (q ? dishes.filter((d) => normalize(`${d.name} ${d.description}`).includes(q)) : dishes),
    [dishes, q],
  );
  const groups = categories
    .map((c) => ({ category: c, items: visible.filter((d) => d.category_id === c.id) }))
    .filter((g) => g.items.length > 0);

  const count = cart.reduce((n, l) => n + l.quantity, 0);
  const total = orderTotal(cart);

  function change(dish: Dish, delta: number) {
    setCart((prev) => {
      const line = prev.find((l) => l.dishId === dish.id);
      if (!line) {
        return delta > 0 ? [...prev, { dishId: dish.id, name: dish.name, price: dish.price, quantity: 1 }] : prev;
      }
      const quantity = Math.min(50, line.quantity + delta);
      return quantity <= 0 ? prev.filter((l) => l.dishId !== dish.id) : prev.map((l) => (l.dishId === dish.id ? { ...l, quantity } : l));
    });
  }

  const brandBtn = "bg-brand text-white hover:bg-brand/90";

  if (sent) {
    return (
      <main className="menu-cliente mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-4 px-6 py-12">
        <CheckCircle2 className="size-10" aria-hidden="true" />
        <h1 className="text-3xl font-semibold tracking-tight">La cocina ya recibió tu pedido</h1>
        <p className="text-muted-foreground">
          {sent.table ? <>Te lo llevamos a la <strong className="text-foreground">mesa {sent.table}</strong>. </> : null}
          Total a pagar: <strong className="text-foreground">{formatCOP(sent.total)}</strong>.
        </p>
        <p className="text-sm text-muted-foreground">Si necesitas algo más, puedes hacer otro pedido o llamar al mesero.</p>
        <Button size="lg" className={`self-start ${brandBtn}`} onClick={() => setSent(null)}>
          Volver al menú
        </Button>
      </main>
    );
  }

  return (
    <div className="menu-cliente">
      {restaurant.announcement ? (
        <p className="flex items-center justify-center gap-2 bg-primary px-4 py-2 text-center text-sm text-primary-foreground">
          <Megaphone className="size-4 shrink-0" aria-hidden="true" />
          {restaurant.announcement}
        </p>
      ) : null}
      <header className="mx-auto max-w-2xl px-5 pt-10 pb-6">
        <div className="flex items-center gap-4">
          {restaurant.logo_url ? (
            <Image
              src={restaurant.logo_url}
              alt={`Logo de ${restaurant.name}`}
              width={64}
              height={64}
              className="size-16 shrink-0 rounded-xl border object-cover"
              priority
            />
          ) : null}
          <div className="min-w-0">
            <h1 className="text-3xl leading-tight font-semibold tracking-tight">{restaurant.name}</h1>
            {restaurant.description ? <p className="mt-1 text-base text-muted-foreground">{restaurant.description}</p> : null}
          </div>
        </div>
        <ul className="mt-4 flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground">
          {restaurant.schedule ? (
            <li className="flex items-center gap-1.5"><Clock className="size-4" aria-hidden="true" />{restaurant.schedule}</li>
          ) : null}
          {restaurant.address ? (
            <li className="flex items-center gap-1.5"><MapPin className="size-4" aria-hidden="true" />{restaurant.address}</li>
          ) : null}
        </ul>
        <div className="mt-4 flex flex-wrap gap-2">
          {initialTable ? (
            <Badge variant="outline" className="gap-1.5 px-3 py-1 text-sm">
              <span className="size-1.5 rounded-full bg-brand" aria-hidden="true" />
              Mesa {initialTable}
            </Badge>
          ) : null}
          {!canOrder ? (
            <Badge variant="secondary" className="px-3 py-1 text-sm">Ahora no estamos recibiendo pedidos</Badge>
          ) : null}
        </div>
      </header>

      {banners.length ? (
        <section aria-label="Promociones" className="mx-auto max-w-2xl pb-6">
          <ul className="flex snap-x snap-mandatory gap-3 overflow-x-auto px-5 [scrollbar-width:none]">
            {banners.map((b, i) => (
              <li key={b.id} className={`relative aspect-[2/1] shrink-0 snap-center overflow-hidden rounded-xl bg-muted ${banners.length > 1 ? "w-[85%]" : "w-full"}`}>
                <Image src={b.image_url} alt="" fill sizes="(max-width: 672px) 85vw, 570px" className="object-cover" priority={i === 0} />
                {b.title || b.subtitle ? (
                  <>
                    <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/10 to-transparent" aria-hidden="true" />
                    <div className="absolute inset-x-4 bottom-3 text-white">
                      {b.title ? <p className="text-lg font-semibold leading-tight">{b.title}</p> : null}
                      {b.subtitle ? <p className="text-sm text-white/85">{b.subtitle}</p> : null}
                    </div>
                  </>
                ) : null}
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <div role="search" className="sticky top-0 z-10 border-b bg-background/90 backdrop-blur">
        <div className="mx-auto max-w-2xl px-5 py-3">
          <label htmlFor="buscar" className="sr-only">Buscar un plato</label>
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
            <Input
              id="buscar"
              type="search"
              className="h-11 pl-9 text-base"
              placeholder="Buscar un plato"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              autoComplete="off"
              enterKeyHint="search"
            />
          </div>
          {!q && categories.length > 1 ? (
            <nav aria-label="Categorías del menú" className="-mx-5 mt-3 overflow-x-auto px-5 [scrollbar-width:none]">
              <ul className="flex gap-2">
                {categories.map((c) => (
                  <li key={c.id} className="shrink-0">
                    <a
                      href={`#cat-${c.id}`}
                      className="inline-flex h-10 items-center rounded-full border px-4 text-sm font-medium whitespace-nowrap transition-colors outline-none hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring/50"
                    >
                      {c.name}
                    </a>
                  </li>
                ))}
              </ul>
            </nav>
          ) : null}
        </div>
      </div>

      <main className="mx-auto max-w-2xl px-5 pt-6 pb-40">
        {q ? (
          <p className="mb-4 text-sm text-muted-foreground" role="status">
            {visible.length === 0
              ? `No encontramos platos con “${query}”.`
              : `${visible.length} ${visible.length === 1 ? "plato encontrado" : "platos encontrados"}`}
          </p>
        ) : null}

        {dishes.length === 0 ? <p className="text-muted-foreground">Este restaurante todavía no ha publicado su menú.</p> : null}

        {groups.map(({ category, items }) => (
          <section key={category.id} id={`cat-${category.id}`} className="scroll-mt-40 pb-6" aria-labelledby={`h-${category.id}`}>
            <h2 id={`h-${category.id}`} className="py-3 text-sm font-medium tracking-wide text-muted-foreground uppercase">
              {category.name}
            </h2>
            <ul className="divide-y border-y">
              {items.map((dish) => {
                const qty = cart.find((l) => l.dishId === dish.id)?.quantity ?? 0;
                return (
                  <li key={dish.id} className="flex gap-4 py-5">
                    <div className="min-w-0 flex-1">
                      <h3 className="text-lg leading-snug font-medium">{dish.name}</h3>
                      {dish.description ? <p className="mt-1 text-base leading-snug text-muted-foreground">{dish.description}</p> : null}
                      <p className="mt-2 font-semibold tabular-nums">{formatCOP(dish.price)}</p>
                      <div className="mt-3">
                        {!dish.available ? (
                          <Badge variant="secondary" className="text-sm">Agotado por hoy</Badge>
                        ) : !canOrder ? null : qty === 0 ? (
                          <Button className={brandBtn} onClick={() => change(dish, 1)}>
                            <Plus aria-hidden="true" />
                            Agregar al pedido
                          </Button>
                        ) : (
                          <div className="inline-flex items-center gap-1 rounded-md border p-1" role="group" aria-label={`Cantidad de ${dish.name}`}>
                            <Button variant="ghost" size="sm" onClick={() => change(dish, -1)}>
                              <Minus aria-hidden="true" />
                              Quitar uno
                            </Button>
                            <span className="min-w-8 text-center font-semibold tabular-nums" aria-live="polite">
                              {qty}
                              <span className="sr-only">{qty === 1 ? " plato" : " platos"}</span>
                            </span>
                            <Button variant="ghost" size="sm" onClick={() => change(dish, 1)}>
                              <Plus aria-hidden="true" />
                              Agregar otro
                            </Button>
                          </div>
                        )}
                      </div>
                    </div>
                    {dish.image_url ? (
                      <div className="relative size-24 shrink-0 overflow-hidden rounded-lg bg-muted sm:size-28">
                        <Image
                          src={dish.image_url}
                          alt={dish.name}
                          fill
                          sizes="112px"
                          className={`object-cover ${dish.available ? "" : "grayscale"}`}
                          loading="lazy"
                        />
                      </div>
                    ) : null}
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
        <footer className="mt-10 flex items-center justify-center gap-1.5 text-sm text-muted-foreground">
          <LogoMark className="size-4" />
          Hecho con <Link href="/" className="font-medium text-foreground underline underline-offset-4">kodo</Link>
        </footer>
      </main>

      {count > 0 && canOrder ? (
        <div className="fixed inset-x-0 bottom-0 z-20 p-3" style={{ paddingBottom: "max(1rem, env(safe-area-inset-bottom))" }}>
          <div className="mx-auto max-w-2xl">
            <Button
              size="lg"
              className="h-14 w-full justify-between rounded-xl px-5 text-base shadow-lg"
              onClick={() => setOpen(true)}
            >
              <span className="flex items-center gap-3">
                <ShoppingBag aria-hidden="true" />
                Ver mi pedido
                <span className="rounded-full bg-primary-foreground px-2 text-sm font-semibold text-primary tabular-nums">{count}</span>
              </span>
              <span className="font-semibold tabular-nums">{formatCOP(total)}</span>
            </Button>
          </div>
        </div>
      ) : null}

      <OrderSheet
        open={open}
        restaurant={restaurant}
        cart={cart}
        initialTable={initialTable}
        onClose={() => setOpen(false)}
        onChange={(dishId, delta) => {
          const dish = dishes.find((d) => d.id === dishId);
          if (dish) change(dish, delta);
        }}
        onSent={(table, sentTotal) => {
          setCart([]);
          setOpen(false);
          setSent({ table, total: sentTotal });
          window.scrollTo(0, 0);
        }}
      />
    </div>
  );
}
