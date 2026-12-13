import type { Metadata } from "next";
import { requireRestaurant } from "@/lib/panel";
import { MenuSettings } from "@/components/panel/MenuSettings";

export const metadata: Metadata = { title: "Ajustes del menú" };

export default async function Page() {
  const { restaurant } = await requireRestaurant();
  return <MenuSettings restaurant={restaurant} />;
}
