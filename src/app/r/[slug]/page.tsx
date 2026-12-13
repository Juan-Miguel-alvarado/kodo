import type { Metadata } from "next";
import { cache } from "react";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { accessibleBrand } from "@/lib/color";
import { parseTable } from "@/lib/format";
import type { Banner, Category, Dish, Restaurant } from "@/lib/types";
import { Menu } from "@/components/menu/Menu";

const load = cache(async (slug: string) => {
  const supabase = await createClient();
  const { data: restaurant } = await supabase
    .from("restaurants")
    .select("id, slug, name, logo_url, primary_color, schedule, whatsapp, tables_count, description, address, announcement, accepting_orders")
    .eq("slug", slug)
    .maybeSingle<Restaurant>();
  if (!restaurant) return null;
  const [{ data: categories }, { data: dishes }, { data: banners }] = await Promise.all([
    supabase.from("categories").select("*").eq("restaurant_id", restaurant.id).order("position"),
    supabase.from("dishes").select("*").eq("restaurant_id", restaurant.id).order("position"),
    supabase.from("banners").select("*").eq("restaurant_id", restaurant.id).eq("active", true).order("position"),
  ]);
  return {
    restaurant,
    categories: (categories ?? []) as Category[],
    dishes: (dishes ?? []) as Dish[],
    banners: (banners ?? []) as Banner[],
  };
});

export async function generateMetadata({ params }: PageProps<"/r/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const data = await load(slug);
  return { title: data ? `Menú de ${data.restaurant.name}` : "Menú no encontrado" };
}

export default async function MenuPage({ params, searchParams }: PageProps<"/r/[slug]">) {
  const { slug } = await params;
  const data = await load(slug);
  if (!data) notFound();
  const table = parseTable((await searchParams).mesa, data.restaurant.tables_count);
  const brand = accessibleBrand(data.restaurant.primary_color);
  return (
    <div style={{ "--brand": brand } as React.CSSProperties}>
      <Menu {...data} initialTable={table} />
    </div>
  );
}
