"use client";

import Link from "next/link";
import { useEffect, useState, useSyncExternalStore } from "react";
import { Copy, ExternalLink, Link2Off, Loader2, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
import { qrDataUrl } from "@/lib/qr";
import { PageHeader } from "@/components/panel/PanelNav";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";

const noop = () => () => {};

export function WaiterLink({ restaurantId, initialCode }: { restaurantId: string; initialCode: string | null }) {
  const [code, setCode] = useState(initialCode);
  const [busy, setBusy] = useState(false);
  const origin = useSyncExternalStore(noop, () => window.location.origin, () => "");
  const [qr, setQr] = useState<string | null>(null);
  const url = code && origin ? `${origin}/m/${code}` : "";

  useEffect(() => {
    if (!url) return;
    let alive = true;
    qrDataUrl(url, 400).then((d) => alive && setQr(d));
    return () => {
      alive = false;
    };
  }, [url]);

  async function rotate() {
    setBusy(true);
    const { data, error } = await createClient().rpc("rotate_waiter_code", { p_restaurant: restaurantId });
    setBusy(false);
    if (error) return toast.error("No se pudo crear el enlace.");
    setCode(data as string);
    toast.success(code ? "Enlace cambiado. El anterior ya no sirve." : "Enlace creado.");
  }

  async function disable() {
    setBusy(true);
    const { error } = await createClient().from("waiter_links").delete().eq("restaurant_id", restaurantId);
    setBusy(false);
    if (error) return toast.error("No se pudo apagar el enlace.");
    setCode(null);
    setQr(null);
    toast.success("Enlace apagado.");
  }

  return (
    <div>
      <PageHeader
        title="Meseros"
        description="Un enlace para que tus meseros tomen pedidos en una tablet o celular, sin tu contraseña y sin ver el panel."
      />
      <Card className="max-w-2xl">
        {!code ? (
          <CardContent className="flex flex-col items-start gap-3">
            <p className="text-sm text-muted-foreground">Todavía no hay enlace para meseros.</p>
            <Button onClick={rotate} disabled={busy}>
              {busy ? <Loader2 className="animate-spin" aria-hidden="true" /> : null}
              Crear enlace
            </Button>
          </CardContent>
        ) : (
          <>
            <CardHeader>
              <CardTitle>Enlace para meseros</CardTitle>
              <CardDescription>
                Ábrelo en el aparato del mesero y guárdalo en favoritos. Quien tenga el enlace puede tomar pedidos, así que cámbialo si alguien deja de trabajar contigo.
              </CardDescription>
            </CardHeader>
            <CardContent className="grid gap-5 sm:grid-cols-[1fr_160px]">
              <div className="space-y-3">
                <div className="flex gap-2">
                  <Input readOnly value={url} aria-label="Enlace para meseros" onFocus={(e) => e.target.select()} />
                  <Button
                    variant="outline"
                    size="icon"
                    aria-label="Copiar enlace"
                    onClick={() => navigator.clipboard.writeText(url).then(() => toast.success("Enlace copiado."))}
                  >
                    <Copy aria-hidden="true" />
                  </Button>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button asChild variant="outline" size="sm">
                    <Link href={`/m/${code}`} target="_blank">
                      <ExternalLink aria-hidden="true" /> Abrir
                    </Link>
                  </Button>
                  <AlertDialog>
                    <AlertDialogTrigger asChild>
                      <Button variant="outline" size="sm" disabled={busy}>
                        <RefreshCw aria-hidden="true" /> Cambiar enlace
                      </Button>
                    </AlertDialogTrigger>
                    <AlertDialogContent>
                      <AlertDialogHeader>
                        <AlertDialogTitle>¿Cambiar el enlace?</AlertDialogTitle>
                        <AlertDialogDescription>El enlace actual deja de funcionar. Tendrás que abrir el nuevo en cada aparato.</AlertDialogDescription>
                      </AlertDialogHeader>
                      <AlertDialogFooter>
                        <AlertDialogCancel>Cancelar</AlertDialogCancel>
                        <AlertDialogAction onClick={rotate}>Cambiar</AlertDialogAction>
                      </AlertDialogFooter>
                    </AlertDialogContent>
                  </AlertDialog>
                  <AlertDialog>
                    <AlertDialogTrigger asChild>
                      <Button variant="ghost" size="sm" disabled={busy}>
                        <Link2Off aria-hidden="true" /> Apagar
                      </Button>
                    </AlertDialogTrigger>
                    <AlertDialogContent>
                      <AlertDialogHeader>
                        <AlertDialogTitle>¿Apagar el enlace?</AlertDialogTitle>
                        <AlertDialogDescription>Nadie podrá tomar pedidos con él hasta que crees uno nuevo.</AlertDialogDescription>
                      </AlertDialogHeader>
                      <AlertDialogFooter>
                        <AlertDialogCancel>Cancelar</AlertDialogCancel>
                        <AlertDialogAction variant="destructive" onClick={disable}>Apagar</AlertDialogAction>
                      </AlertDialogFooter>
                    </AlertDialogContent>
                  </AlertDialog>
                </div>
              </div>
              {qr ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={qr} alt="Código QR del enlace para meseros" className="size-40 rounded-md border" />
              ) : null}
            </CardContent>
          </>
        )}
      </Card>
    </div>
  );
}
