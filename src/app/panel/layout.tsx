import { cookies } from "next/headers";
import { getPanel } from "@/lib/panel";
import { PanelShell } from "@/components/panel/PanelNav";
import { Onboarding } from "@/components/panel/Onboarding";

export default async function PanelLayout({ children }: LayoutProps<"/panel">) {
  const { restaurant, email } = await getPanel();
  if (!restaurant) {
    return (
      <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center px-5 py-10">
        <Onboarding email={email} />
      </main>
    );
  }
  // El menú lateral recuerda si estaba abierto o encogido.
  const defaultOpen = (await cookies()).get("sidebar_state")?.value !== "false";
  return (
    <PanelShell
      name={restaurant.name}
      slug={restaurant.slug}
      email={email}
      accepting={restaurant.accepting_orders}
      defaultOpen={defaultOpen}
    >
      {children}
    </PanelShell>
  );
}
