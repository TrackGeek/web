import { Icon } from "@iconify/react";
import { Link } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import type { ApiTypes } from "@/lib/api.ts";
import { listItemToLink } from "@/lib/utils/list-item";

interface ListItemCardProps {
  item: ApiTypes.ListItem;
  editable?: boolean;
  sortable?: boolean;
  isDragging?: () => boolean;
  removing?: boolean;
  onRemove?: (item: ApiTypes.ListItem) => void;
}

export function ListItemCard({
  item,
  editable = false,
  sortable = false,
  isDragging,
  removing = false,
  onRemove,
}: ListItemCardProps) {
  const { t } = useTranslation();
  const link = listItemToLink(item);

  if (!link) return null;

  return (
    <div className={sortable ? "space-y-2 cursor-grab select-none active:cursor-grabbing" : "space-y-2"}>
      <div className="relative rounded-lg border border-border overflow-hidden aspect-3/4 group transition-shadow group-data-swapy-dragging/drag:shadow-2xl group-data-swapy-dragging/drag:ring-2 group-data-swapy-dragging/drag:ring-primary">
        <div
          className="absolute inset-0 bg-cover bg-center transition-opacity duration-300 group-hover:opacity-80"
          style={{ backgroundImage: `url("${link.image ?? "/placeholder/cover.webp"}")` }}
        />
        <Link
          to={link.to}
          params={{ slug: link.slug }}
          draggable={false}
          onClickCapture={(event) => {
            if (sortable && isDragging?.()) event.preventDefault();
          }}
          className="absolute inset-0"
        />
        {editable && (
          <button
            type="button"
            disabled={removing}
            onClick={() => onRemove?.(item)}
            aria-label={t("user:removeItem")}
            className="absolute top-2 right-2 z-10 flex size-7 items-center justify-center rounded-full bg-black/60 text-white opacity-0 transition-opacity hover:bg-black/80 group-hover:opacity-100 disabled:opacity-50"
          >
            <Icon icon="lucide:x" className="size-4" />
          </button>
        )}
      </div>
      <p className="font-bold text-card-foreground hover:text-primary transition-colors line-clamp-2">{link.title}</p>
    </div>
  );
}
