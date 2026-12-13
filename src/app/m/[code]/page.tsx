import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { Category, Dish, Order, Restaurant } from "@/lib/types";
import { WaiterOrder } from "@/components/panel/WaiterOrder";

export const metadata: Metadata = { title: "Tomar pedido", robots: { index: false, follow: false } };

/** Pantalla del mesero por enlace con código: sin cuenta y sin acceso al panel. */
export default async function Page({ params }: PageProps<"/m/[code]">) {
  const { code } = await params;
  if (!/^[0-9a-f]{32}$/.test(code)) notFound();
  const supabase = await createClient();
  const { data: restaurant } = await supabase.rpc("waiter_restaurant", { p_code: code });
  if (!restaurant) notFound();
  const r = restaurant as Restaurant;
  const [{ data: categories }, { data: dishes }, { data: open }] = await Promise.all([
    supabase.from("categories").select("*").eq("restaurant_id", r.id).order("position"),
    supabase.from("dishes").select("*").eq("restaurant_id", r.id).order("position"),
    supabase.rpc("waiter_open_orders", { p_code: code }),
  ]);
  return (
    <WaiterOrder
      code={code}
      restaurant={r}
      categories={(categories ?? []) as Category[]}
      dishes={(dishes ?? []) as Dish[]}
      openOrders={(open ?? []) as Order[]}
    />
  );
}
