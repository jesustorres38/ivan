import { CircleAlert, CircleCheck, CircleMinus, Clock } from "lucide-react";
import type { ReactNode } from "react";

import type { ClientAccess } from "@/lib/clients/access";
import { cn } from "@/lib/utils";

const styles = {
  active: {
    icon: CircleCheck,
    className: "bg-success-container text-on-success-container",
  },
  pending: { icon: Clock, className: "bg-surface-container-high text-primary" },
  expired: {
    icon: CircleAlert,
    className: "bg-destructive/10 text-destructive",
  },
  none: { icon: CircleMinus, className: "bg-muted text-muted-foreground" },
} satisfies Record<ClientAccess, unknown>;

/** Estado del acceso del cliente a la app, con su icono y color (detalle y "Acceso a la app"). */
export function AccessBadge({
  access,
  children,
}: {
  access: ClientAccess;
  /** El texto, ya traducido. */
  children: ReactNode;
}) {
  const { icon: Icon, className } = styles[access];
  return (
    <p
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-label-md",
        className,
      )}
    >
      <Icon aria-hidden="true" className="size-4" />
      {children}
    </p>
  );
}
