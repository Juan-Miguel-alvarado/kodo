"use client";

import { Button } from "@/components/ui/button";

export default function Error({ reset }: { error: Error; reset: () => void }) {
  return (
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center gap-4 px-6">
      <h1 className="text-2xl font-semibold tracking-tight">Algo salió mal</h1>
      <p className="text-muted-foreground">Puede ser la conexión a internet. Inténtalo otra vez.</p>
      <Button className="self-start" onClick={reset}>Intentar otra vez</Button>
    </main>
  );
}
