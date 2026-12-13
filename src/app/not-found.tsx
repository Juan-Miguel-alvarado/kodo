import Link from "next/link";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center gap-4 px-6">
      <p className="font-mono text-sm text-muted-foreground">404</p>
      <h1 className="text-2xl font-semibold tracking-tight">Esta página no existe</h1>
      <p className="text-muted-foreground">Revisa la dirección o vuelve al inicio.</p>
      <Button asChild className="self-start"><Link href="/">Ir al inicio</Link></Button>
    </main>
  );
}
