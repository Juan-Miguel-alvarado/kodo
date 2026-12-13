import { Skeleton } from "@/components/ui/skeleton";

export default function Loading() {
  return (
    <main className="menu-cliente mx-auto max-w-2xl px-5 py-10" aria-busy="true">
      <p className="sr-only">Cargando el menú…</p>
      <Skeleton className="h-9 w-2/3" />
      <Skeleton className="mt-3 h-5 w-1/3" />
      <div className="mt-8 space-y-4">
        {[0, 1, 2].map((i) => (
          <Skeleton key={i} className="h-28 rounded-xl" />
        ))}
      </div>
    </main>
  );
}
