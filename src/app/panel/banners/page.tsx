import type { Metadata } from "next";
import { requireRestaurant } from "@/lib/panel";
import type { Banner } from "@/lib/types";
import { BannersEditor } from "@/components/panel/BannersEditor";

export const metadata: Metadata = { title: "Banners" };

export default async function Page() {
  const { supabase, restaurant } = await requireRestaurant();
  const { data } = await supabase.from("banners").select("*").eq("restaurant_id", restaurant.id).order("position");
  return <BannersEditor restaurantId={restaurant.id} initial={(data ?? []) as Banner[]} />;
}
