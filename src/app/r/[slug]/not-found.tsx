import Link from "next/link";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center gap-4 px-6">
      <h1 className="text-2xl font-semibold tracking-tight">No encontramos este menú</h1>
      <p className="text-muted-foreground">Revisa que el código QR sea el del restaurante, o pídele ayuda al mesero.</p>
      <Button asChild className="self-start"><Link href="/">Ir al inicio</Link></Button>
    </main>
  );
}
