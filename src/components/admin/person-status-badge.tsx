import { Badge } from "@/components/ui/badge";
import { formatShortDate } from "@/lib/admin/format";
import { personStatus } from "@/lib/admin/labels";

/** Badge `status` (Ativa / Suspensa até {data} / Banida), sempre com texto e glifo. */
export function PersonStatusBadge({
  banned,
  suspendedUntil,
}: {
  banned: boolean;
  suspendedUntil: string | null;
}) {
  const status = personStatus({ banned, suspended_until: suspendedUntil });
  if (status === "banned") {
    return (
      <Badge variant="danger" glyph="block">
        Banida
      </Badge>
    );
  }
  if (status === "suspended") {
    return (
      <Badge variant="warning" glyph="timer">
        Suspensa até {formatShortDate(suspendedUntil)}
      </Badge>
    );
  }
  return (
    <Badge variant="success" glyph="check">
      Ativa
    </Badge>
  );
}
