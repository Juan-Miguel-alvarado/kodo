import Image from "next/image";
import Link from "next/link";

// Foto: Michael Wave en Unsplash (licencia Unsplash).
const FOTO = "https://images.unsplash.com/photo-1562713574-c17f13827fc1?w=1400&q=75&auto=format&fit=crop";
import { Logo } from "@/components/brand/Logo";

/** Entrar y registro: a la izquierda un panel negro con la marca, a la derecha el formulario. */
export function AuthShell({ title, intro, children }: { title: string; intro: string; children: React.ReactNode }) {
  return (
    <div className="grid min-h-dvh lg:grid-cols-2">
      <div className="relative hidden flex-col justify-between overflow-hidden bg-primary p-10 text-primary-foreground lg:flex">
        <Image src={FOTO} alt="" fill priority sizes="50vw" className="object-cover grayscale" />
        <div className="absolute inset-0 bg-gradient-to-b from-black/50 via-black/20 via-50% to-black/95" aria-hidden="true" />
        <Logo className="relative" />
        <blockquote className="relative max-w-md space-y-2">
          <p className="text-lg leading-relaxed">
            “Tus clientes escanean, piden desde la mesa y el pedido te llega al instante.”
          </p>
          <footer className="text-sm text-primary-foreground/70">Menú digital con QR para restaurantes</footer>
        </blockquote>
      </div>
      <div className="flex flex-col p-6 lg:p-10">
        <header className="lg:hidden">
          <Link href="/" aria-label="Kodo, ir al inicio" className="inline-flex rounded-md">
            <Logo />
          </Link>
        </header>
        <main className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center py-10">
          <div className="mb-6 space-y-1.5 text-center">
            <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
            <p className="text-sm text-muted-foreground">{intro}</p>
          </div>
          {children}
        </main>
      </div>
    </div>
  );
}
