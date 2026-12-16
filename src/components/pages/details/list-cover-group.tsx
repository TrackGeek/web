import { cn } from "@/lib/utils";

const PLACEHOLDER = "/placeholder/cover.webp";

const TILT = ["-rotate-6", "rotate-0", "rotate-6"];

interface ListCoverGroupProps {
  covers: { id: string; image: string | null; title: string }[];
  remaining: number;
  className?: string;
}

export function ListCoverGroup({ covers, remaining, className }: ListCoverGroupProps) {
  const backdrop = covers.find((cover) => cover.image)?.image ?? null;

  return (
    <div
      className={cn(
        "relative flex h-40 items-center justify-center overflow-hidden rounded-lg bg-muted/60 border border-border/50",
        className,
      )}
    >
      {backdrop && (
        <div
          aria-hidden
          className="absolute inset-0 scale-150 bg-cover bg-center opacity-50 blur-2xl"
          style={{ backgroundImage: `url("${backdrop}")` }}
        />
      )}
      <div className="absolute inset-0 bg-linear-to-t from-card/60 to-transparent" />

      <div className="relative flex items-center -space-x-7 py-4">
        {covers.map((cover, index) => (
          <div
            key={cover.id}
            title={cover.title}
            className={cn(
              "relative aspect-3/4 h-28 shrink-0 overflow-hidden rounded-md bg-muted bg-cover bg-center shadow-xl ring-2 ring-card transition-transform duration-300 group-hover/list:-translate-y-1",
              TILT[index % TILT.length],
            )}
            style={{ backgroundImage: `url("${cover.image ?? PLACEHOLDER}")`, zIndex: covers.length - index }}
          />
        ))}

        {remaining > 0 && (
          <div
            className="relative flex aspect-3/4 h-28 shrink-0 rotate-6 items-center justify-center rounded-md bg-card/80 text-lg font-bold text-card-foreground shadow-xl ring-2 ring-card backdrop-blur-sm transition-transform duration-300 group-hover/list:-translate-y-1"
            style={{ zIndex: covers.length + 1 }}
          >
            +{remaining}
          </div>
        )}
      </div>
    </div>
  );
}
