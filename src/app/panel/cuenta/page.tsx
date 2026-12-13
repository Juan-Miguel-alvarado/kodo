import type { Metadata } from "next";
import { requireRestaurant } from "@/lib/panel";
import { Account } from "@/components/panel/Account";

export const metadata: Metadata = { title: "Cuenta" };

export default async function Page() {
  const { email, restaurant } = await requireRestaurant();
  return <Account email={email} restaurantName={restaurant.name} />;
}
