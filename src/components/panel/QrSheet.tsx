"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Download, ExternalLink, FileDown, Loader2 } from "lucide-react";
import { qrDataUrl, tableCardPng, tablesPdf, tableUrl } from "@/lib/qr";
import { PageHeader } from "@/components/panel/PanelNav";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardFooter } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

type Props = { name: string; slug: string; tablesCount: number; brand: string };

function download(href: string, filename: string) {
  const a = document.createElement("a");
  a.href = href;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
}

export function QrSheet({ name, slug, tablesCount, brand }: Props) {
  const [origin, setOrigin] = useState("");
  const [codes, setCodes] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState<string | null>(null);
  const tables: (number | null)[] = [...Array.from({ length: tablesCount }, (_, i) => i + 1), null];

  useEffect(() => {
    const o = window.location.origin;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- el origen solo se conoce en el navegador
    setOrigin(o);
    Promise.all(tables.map(async (t) => [String(t), await qrDataUrl(tableUrl(o, slug, t), 300)] as const)).then((list) =>
      setCodes(Object.fromEntries(list)),
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slug, tablesCount]);

  async function png(table: number | null) {
    setBusy(String(table));
    const url = await tableCardPng({ origin, slug, name, table, brand });
    download(url, `${slug}-${table ? `mesa-${table}` : "general"}.png`);
    setBusy(null);
  }

  async function pdf() {
    setBusy("pdf");
    const doc = await tablesPdf({ origin, slug, name, tables, brand });
    doc.save(`${slug}-codigos-qr.pdf`);
    setBusy(null);
  }

  return (
    <div>
      <PageHeader
        title="Códigos QR"
        description="Cada mesa tiene su código. Cuando un cliente lo escanea, el pedido te llega con el número de mesa."
      >
        <Button onClick={pdf} disabled={!origin || busy === "pdf"}>
          {busy === "pdf" ? <Loader2 className="animate-spin" aria-hidden="true" /> : <FileDown aria-hidden="true" />}
          {busy === "pdf" ? "Preparando PDF…" : `Descargar PDF (${tables.length})`}
        </Button>
      </PageHeader>

      <p className="-mt-4 mb-6 text-sm text-muted-foreground">
        4 códigos por hoja, listos para recortar. ¿Más o menos mesas? Cámbialo en{" "}
        <Link href="/panel/restaurante" className="font-medium text-foreground underline underline-offset-4">Mi restaurante</Link>.
      </p>

      <ul className="grid grid-cols-1 gap-4 min-[420px]:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
        {tables.map((t) => {
          const key = String(t);
          const label = t ? `Mesa ${t}` : "General";
          return (
            <li key={key}>
              <Card className="gap-3 py-4">
                <CardContent className="flex flex-col items-center gap-3 px-4">
                  <div className="flex w-full items-center justify-between">
                    <p className="text-sm font-medium">{label}</p>
                    <Button asChild variant="ghost" size="icon-sm">
                      <a href={tableUrl(origin, slug, t)} target="_blank" rel="noopener noreferrer" aria-label={`Probar el código de ${label}`}>
                        <ExternalLink aria-hidden="true" />
                      </a>
                    </Button>
                  </div>
                  {codes[key] ? (
                    // eslint-disable-next-line @next/next/no-img-element -- data URL generada en el navegador
                    <img src={codes[key]} alt={`Código QR de ${label}`} width={160} height={160} className="size-40" />
                  ) : (
                    <Skeleton className="size-40" />
                  )}
                </CardContent>
                <CardFooter className="px-4">
                  <Button variant="outline" size="sm" className="w-full" aria-label={`Descargar PNG de ${label}`} onClick={() => png(t)} disabled={!origin || busy === key}>
                    <Download aria-hidden="true" />
                    {busy === key ? "Preparando…" : "PNG"}
                  </Button>
                </CardFooter>
              </Card>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
