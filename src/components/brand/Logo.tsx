import { cn } from "@/lib/utils";

/** Marca de Kodo: una K hecha con cuadritos de código QR. Sin color: usa el del texto. */
export function LogoMark({ className, title }: { className?: string; title?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      className={cn("size-5 shrink-0", className)}
      role={title ? "img" : undefined}
      aria-hidden={title ? undefined : true}
    >
      {title ? <title>{title}</title> : null}
      <rect x="4" y="3" width="4" height="18" rx="1" />
      <rect x="15" y="3" width="4" height="4" rx="1" />
      <rect x="11" y="7.5" width="4" height="4" rx="1" />
      <rect x="11" y="12.5" width="4" height="4" rx="1" />
      <rect x="15" y="17" width="4" height="4" rx="1" />
    </svg>
  );
}

export function Logo({ className }: { className?: string }) {
  return (
    <span className={cn("inline-flex items-center", className)}>
      <LogoMark className="size-6" />
      <span className="sr-only">Kodo</span>
    </span>
  );
}
