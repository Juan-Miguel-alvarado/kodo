import type { Metadata } from "next";
import { requireRestaurant } from "@/lib/panel";
import { WaiterLink } from "@/components/panel/WaiterLink";

export const metadata: Metadata = { title: "Meseros" };

export default async function Page() {
  const { supabase, restaurant } = await requireRestaurant();
  const { data } = await supabase.from("waiter_links").select("code").eq("restaurant_id", restaurant.id).maybeSingle();
  return <WaiterLink restaurantId={restaurant.id} initialCode={data?.code ?? null} />;
}
