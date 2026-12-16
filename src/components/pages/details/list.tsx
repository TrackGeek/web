import { Icon } from "@iconify/react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { AvatarPicture } from "@/components/shared/avatar-picture";
import { Avatar } from "@/components/ui/avatar";
import type { ApiTypes } from "@/lib/api.ts";
import { getInitialsFromName } from "@/lib/utils";
import { listItemToLink } from "@/lib/utils/list-item";
import { ListCoverGroup } from "./list-cover-group";
import { ListItemsModal } from "./list-items-modal";

const PREVIEW_COUNT = 3;

interface ListItemProps {
  list: ApiTypes.ListWithPreview;
  editable?: boolean;
}

export function ListItem({ list, editable = false }: ListItemProps) {
  return <ListGroupItem group={{ key: list.id, name: list.name, lists: [list] }} editable={editable} />;
}

interface ListGroupItemProps {
  group: ApiTypes.ListGroup;
  editable?: boolean;
  hideUser?: boolean;
}

export function ListGroupItem({ group, editable = false, hideUser = false }: ListGroupItemProps) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);

  const [first] = group.lists;

  if (!first) return null;

  const title = group.lists.length > 1 ? group.name : first.name;
  const total = group.lists.reduce((sum, list) => sum + list._count.listItems, 0);
  const covers = group.lists
    .flatMap((list) => list.listItems)
    .slice(0, PREVIEW_COUNT)
    .map((item) => {
      const link = listItemToLink(item);
      return { id: item.id, image: link?.image ?? null, title: link?.title ?? "" };
    });
  const remaining = total - covers.length;

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="group/list flex w-full cursor-pointer flex-col gap-4 rounded-xl border bg-card p-3 text-left text-card-foreground shadow-sm transition-colors hover:border-primary/50"
      >
        <ListCoverGroup covers={covers} remaining={remaining} />

        <div className="flex flex-col gap-3 px-1 pb-1">
          <div className="flex flex-col gap-1">
            <p className="line-clamp-1 font-bold transition-colors group-hover/list:text-primary">{title}</p>
            <p className="flex items-center gap-1.5 text-sm text-muted-foreground">
              <Icon icon="lucide:layers" className="size-3.5" />
              {t("common:titleCount", { count: total })}
            </p>
          </div>

          {!hideUser && (
            <div className="flex items-center gap-2 border-t border-border/50 pt-3">
              <Avatar size="sm">
                <AvatarPicture
                  src={first.user.profile?.avatarUrl}
                  width={24}
                  height={24}
                  alt={first.user.name}
                  fallback={getInitialsFromName(first.user.name)}
                />
              </Avatar>
              <p className="line-clamp-1 text-sm font-medium text-muted-foreground">{first.user.name}</p>
            </div>
          )}
        </div>
      </button>

      <ListItemsModal group={group} open={open} onOpenChange={setOpen} editable={editable} />
    </>
  );
}
