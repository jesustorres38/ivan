import { cn } from "@/lib/utils";

type Props = {
  /** Muestra "IVANBCN" junto al cuadrado del logo. */
  withName?: boolean;
  className?: string;
};

/** Logo de ivanbcn: "IB" sobre el azul primario. Es decorativo: el nombre ya está en el título. */
export function BrandMark({ withName = false, className }: Props) {
  return (
    <div className={cn("flex items-center gap-2", className)}>
      <span
        aria-hidden="true"
        className="flex size-10 items-center justify-center rounded-md bg-primary font-heading text-headline-md text-primary-foreground"
      >
        IB
      </span>
      {withName ? (
        <span className="font-heading text-headline-md tracking-tight uppercase">
          ivanbcn
        </span>
      ) : null}
    </div>
  );
}
