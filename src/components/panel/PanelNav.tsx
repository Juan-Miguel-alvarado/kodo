"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  BarChart3,
  NotebookPen,
  ChevronsUpDown,
  ClipboardList,
  ExternalLink,
  GalleryHorizontal,
  LogOut,
  QrCode,
  Settings2,
  Store,
  UserRound,
  UtensilsCrossed,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { LogoMark } from "@/components/brand/Logo";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Separator } from "@/components/ui/separator";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarInset,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarRail,
  SidebarTrigger,
} from "@/components/ui/sidebar";

const MAIN = [
  { href: "/panel/metricas", label: "Métricas", icon: BarChart3 },
  { href: "/panel/pedidos", label: "Pedidos", icon: ClipboardList },
  { href: "/panel/menu", label: "Menú", icon: UtensilsCrossed },
  { href: "/panel/banners", label: "Banners", icon: GalleryHorizontal },
  { href: "/panel/qr", label: "Códigos QR", icon: QrCode },
] as const;

const TEAM = [
  { href: "/panel/meseros", label: "Meseros", icon: NotebookPen },
] as const;

const SETTINGS = [
  { href: "/panel/restaurante", label: "Restaurante", icon: Store },
  { href: "/panel/ajustes", label: "Ajustes del menú", icon: Settings2 },
  { href: "/panel/cuenta", label: "Cuenta", icon: UserRound },
] as const;

type Props = {
  name: string;
  slug: string;
  email: string;
  accepting: boolean;
  defaultOpen: boolean;
  children: React.ReactNode;
};

/** Armazón del panel: menú lateral que se encoge a solo íconos (Ctrl/⌘ + B). */
export function PanelShell({ name, slug, email, accepting, defaultOpen, children }: Props) {
  const pathname = usePathname();
  const router = useRouter();

  async function logout() {
    await createClient().auth.signOut();
    router.replace("/entrar");
    router.refresh();
  }

  function group(label: string, links: readonly { href: string; label: string; icon: typeof Store }[]) {
    return (
      <SidebarGroup>
        <SidebarGroupLabel>{label}</SidebarGroupLabel>
        <SidebarMenu>
          {links.map(({ href, label, icon: Icon }) => (
            <SidebarMenuItem key={href}>
              <SidebarMenuButton asChild isActive={pathname.startsWith(href)} tooltip={label}>
                <Link href={href} aria-current={pathname.startsWith(href) ? "page" : undefined}>
                  <Icon aria-hidden="true" />
                  <span>{label}</span>
                </Link>
              </SidebarMenuButton>
            </SidebarMenuItem>
          ))}
        </SidebarMenu>
      </SidebarGroup>
    );
  }

  return (
    <SidebarProvider defaultOpen={defaultOpen}>
      <Sidebar collapsible="icon" variant="inset">
        <SidebarHeader>
          <SidebarMenu>
            <SidebarMenuItem>
              <SidebarMenuButton size="lg" asChild tooltip={name}>
                <Link href="/panel/metricas">
                  <span className="flex aspect-square size-8 items-center justify-center rounded-md bg-sidebar-primary text-sidebar-primary-foreground">
                    <LogoMark className="size-4" title="Kodo" />
                  </span>
                  <span className="grid min-w-0 flex-1 leading-tight">
                    <span className="truncate text-sm font-semibold">{name}</span>
                    <span className="truncate text-xs text-muted-foreground">/r/{slug}</span>
                  </span>
                </Link>
              </SidebarMenuButton>
            </SidebarMenuItem>
          </SidebarMenu>
        </SidebarHeader>
        <SidebarContent>
          {group("Restaurante", MAIN)}
          {group("Equipo", TEAM)}
          {group("Configuración", SETTINGS)}
        </SidebarContent>
        <SidebarFooter>
          <SidebarMenu>
            <SidebarMenuItem>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <SidebarMenuButton size="lg" tooltip={email}>
                    <Avatar className="size-8 rounded-md">
                      <AvatarFallback className="rounded-md text-xs">{email.slice(0, 2).toUpperCase()}</AvatarFallback>
                    </Avatar>
                    <span className="grid min-w-0 flex-1 leading-tight">
                      <span className="truncate text-sm font-medium">Mi cuenta</span>
                      <span className="truncate text-xs text-muted-foreground">{email}</span>
                    </span>
                    <ChevronsUpDown className="ml-auto" aria-hidden="true" />
                  </SidebarMenuButton>
                </DropdownMenuTrigger>
                <DropdownMenuContent side="right" align="end" className="w-56">
                  <DropdownMenuLabel className="truncate font-normal text-muted-foreground">{email}</DropdownMenuLabel>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem asChild>
                    <Link href="/panel/cuenta"><UserRound /> Cuenta</Link>
                  </DropdownMenuItem>
                  <DropdownMenuItem asChild>
                    <a href={`/r/${slug}`} target="_blank" rel="noopener noreferrer"><ExternalLink /> Ver mi menú</a>
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onSelect={logout}><LogOut /> Salir</DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </SidebarMenuItem>
          </SidebarMenu>
        </SidebarFooter>
        <SidebarRail />
      </Sidebar>

      <SidebarInset>
        <header className="sticky top-0 z-10 flex h-14 items-center gap-2 border-b bg-background/80 px-4 backdrop-blur">
          <SidebarTrigger aria-label="Abrir o cerrar el menú lateral" />
          <Separator orientation="vertical" className="mr-1 data-[orientation=vertical]:h-4" />
          <Badge variant="outline" className="gap-1.5">
            <span className={accepting ? "size-1.5 rounded-full bg-foreground" : "size-1.5 rounded-full bg-muted-foreground/50"} aria-hidden="true" />
            {accepting ? "Recibiendo pedidos" : "Pedidos pausados"}
          </Badge>
          <Button asChild variant="outline" size="sm" className="ml-auto">
            <a href={`/r/${slug}`} target="_blank" rel="noopener noreferrer">
              <ExternalLink aria-hidden="true" />
              Ver mi menú
            </a>
          </Button>
        </header>
        <main className="mx-auto w-full max-w-6xl px-5 py-8 lg:px-8">{children}</main>
      </SidebarInset>
    </SidebarProvider>
  );
}

/** Título de cada página del panel. */
export function PageHeader({ title, description, children }: { title: string; description?: string; children?: React.ReactNode }) {
  return (
    <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
      <div className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
        {description ? <p className="text-sm text-muted-foreground">{description}</p> : null}
      </div>
      {children}
    </div>
  );
}
