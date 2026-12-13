import type { Metadata } from "next";
import { requireRestaurant } from "@/lib/panel";
import type { Order } from "@/lib/types";
import { OrdersBoard } from "@/components/panel/OrdersBoard";

function sinceYesterday() {
  return new Date(Date.now() - 1000 * 60 * 60 * 24).toISOString();
}

export const metadata: Metadata = { title: "Pedidos" };

export default async function Page() {
  const { supabase, restaurant } = await requireRestaurant();
  const since = sinceYesterday();
  const { data } = await supabase
    .from("orders")
    .select("*, order_items(id, name, unit_price, quantity, dishes(image_url))")
    .eq("restaurant_id", restaurant.id)
    .gte("created_at", since)
    .order("created_at", { ascending: false })
    .limit(200);
  return <OrdersBoard restaurantId={restaurant.id} slug={restaurant.slug} initialOrders={(data ?? []) as Order[]} />;
}
