import { Icon } from "@iconify/react";
import { Link } from "@tanstack/react-router";
import { Image } from "@unpic/react";
import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { ListItemCard } from "@/components/pages/details/list-item-card";
import { SortableListItems } from "@/components/pages/details/sortable-list-items";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { useDeleteList, useListItems, useRemoveItemFromList, useReorderListItems, useUpdateList } from "@/hooks/list";
import type { ApiTypes } from "@/lib/api.ts";
import { LIST_TYPE_LABEL_KEY } from "@/lib/utils/list-item";
import { useInfiniteScroll } from "@/lib/utils/useInfiniteScroll";

interface ListItemsModalProps {
  group: ApiTypes.ListGroup;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  editable?: boolean;
}

export function ListItemsModal({ group, open, onOpenChange, editable = false }: ListItemsModalProps) {
  const { t } = useTranslation();

  const [activeListId, setActiveListId] = useState(group.lists[0].id);
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);

  const activeList = group.lists.find((list) => list.id === activeListId) ?? group.lists[0];
  const hasVariants = group.lists.length > 1;

  const updateList = useUpdateList(activeList.id);
  const deleteList = useDeleteList(activeList.id);
  const removeItem = useRemoveItemFromList(activeList);
  const reorderItems = useReorderListItems(activeList.id);

  useEffect(() => {
    if (!open) {
      setEditing(false);
      setConfirmDeleteOpen(false);
    }
  }, [open]);

  const itemsQuery = useListItems(activeList.id, open);

  const items = useMemo(() => itemsQuery.data?.pages.flatMap((page) => page.items) ?? [], [itemsQuery.data]);

  const sentinelRef = useInfiniteScroll(
    itemsQuery.fetchNextPage,
    itemsQuery.hasNextPage && !itemsQuery.isFetchingNextPage,
  );

  function selectList(listId: string) {
    setActiveListId(listId);
    setEditing(false);
  }

  function startEditing() {
    setName(activeList.name);
    setDescription(activeList.description ?? "");
    setEditing(true);
  }

  function handleSave() {
    const trimmedName = name.trim();

    if (!trimmedName) {
      return;
    }

    updateList.mutate(
      { name: trimmedName, description: description.trim() },
      {
        onSuccess: () => {
          toast.success(t("user:listUpdated"));
          setEditing(false);
        },
        onError: () => toast.error(t("user:error")),
      },
    );
  }

  function handleDelete() {
    deleteList.mutate(undefined, {
      onSuccess: () => {
        toast.success(t("user:listDeleted"));
        setConfirmDeleteOpen(false);
        onOpenChange(false);
      },
      onError: () => toast.error(t("user:error")),
    });
  }

  function handleRemoveItem(item: ApiTypes.ListItem) {
    removeItem.mutate(item, {
      onError: () => toast.error(t("user:error")),
    });
  }

  function handleReorder(listItemIds: string[]) {
    reorderItems.mutate(listItemIds, {
      onError: () => toast.error(t("user:error")),
    });
  }

  const itemsGrid = itemsQuery.isLoading ? (
    <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
      <CardSkeletons />
    </div>
  ) : items.length === 0 ? (
    <p className="text-muted-foreground">{t("library:noItems")}</p>
  ) : (
    <>
      {editable ? (
        <SortableListItems
          items={items}
          removing={removeItem.isPending}
          onRemove={handleRemoveItem}
          onReorder={handleReorder}
        />
      ) : (
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
          {items.map((item) => (
            <ListItemCard key={item.id} item={item} />
          ))}
        </div>
      )}

      {itemsQuery.isFetchingNextPage && (
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 mt-4">
          <CardSkeletons length={4} />
        </div>
      )}

      <div ref={sentinelRef} className="h-px" />
    </>
  );

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="sm:max-w-5xl max-h-[90vh] overflow-hidden p-0">
          <DialogHeader className="p-6 pb-4 border-b border-border/50">
            {editing ? (
              <div className="flex flex-col gap-3">
                <Input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder={t("user:listName")}
                  className="text-card-foreground font-bold"
                />
                <Textarea
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder={t("user:listDescription")}
                  rows={3}
                />
                <div className="flex gap-2">
                  <Button size="sm" onClick={handleSave} disabled={updateList.isPending || !name.trim()}>
                    {t("common:save")}
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => setEditing(false)}>
                    {t("common:cancel")}
                  </Button>
                </div>
              </div>
            ) : (
              <>
                <div className="flex items-start justify-between gap-2">
                  <DialogTitle className="text-card-foreground font-bold text-xl">
                    {hasVariants ? group.name : activeList.name}
                  </DialogTitle>

                  {editable && (
                    <div className="flex gap-1 shrink-0">
                      <Button size="icon-sm" variant="ghost" onClick={startEditing} aria-label={t("user:editList")}>
                        <Icon icon="lucide:pencil" />
                      </Button>
                      <Button
                        size="icon-sm"
                        variant="ghost"
                        onClick={() => setConfirmDeleteOpen(true)}
                        aria-label={t("user:deleteList")}
                        className="text-destructive hover:text-destructive"
                      >
                        <Icon icon="lucide:trash-2" />
                      </Button>
                    </div>
                  )}
                </div>

                {activeList.description && <DialogDescription>{activeList.description}</DialogDescription>}

                <Link
                  to="/user/$username"
                  params={{ username: activeList.user.username }}
                  className="flex gap-2 items-center mt-1 w-max"
                >
                  <Avatar size="sm">
                    {activeList.user.profile?.avatarUrl ? (
                      <Image
                        className="aspect-square size-full"
                        src={activeList.user.profile.avatarUrl}
                        width={24}
                        height={24}
                        alt={activeList.user.name}
                      />
                    ) : (
                      <AvatarFallback>{activeList.user.name.charAt(0)}</AvatarFallback>
                    )}
                  </Avatar>
                  <span className="text-sm font-medium text-muted-foreground">{activeList.user.name}</span>
                </Link>
              </>
            )}
          </DialogHeader>

          {hasVariants ? (
            <Tabs value={activeList.id} onValueChange={selectList} className="min-h-0 gap-3">
              <TabsList className="mx-6 max-w-[calc(100%-3rem)] overflow-x-auto">
                {group.lists.map((list) => (
                  <TabsTrigger key={list.id} value={list.id}>
                    {t(`common:types.${LIST_TYPE_LABEL_KEY[list.type]}`, { count: 2 })}
                  </TabsTrigger>
                ))}
              </TabsList>

              <TabsContent value={activeList.id} className="overflow-y-auto max-h-[calc(90vh-13rem)] px-6 pb-6">
                {itemsGrid}
              </TabsContent>
            </Tabs>
          ) : (
            <div className="overflow-y-auto max-h-[calc(90vh-8rem)] p-6">{itemsGrid}</div>
          )}
        </DialogContent>
      </Dialog>

      <Dialog open={confirmDeleteOpen} onOpenChange={setConfirmDeleteOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("user:deleteList")}</DialogTitle>
            <DialogDescription>{t("user:confirmDeleteList")}</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirmDeleteOpen(false)}>
              {t("common:cancel")}
            </Button>
            <Button variant="destructive" onClick={handleDelete} disabled={deleteList.isPending}>
              {t("user:deleteList")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

function CardSkeletons({ length = 8 }: { length?: number }) {
  return (
    <>
      {Array.from({ length }).map((_, index) => (
        <div key={index} className="space-y-2">
          <Skeleton className="aspect-3/4 w-full rounded-lg" />
          <Skeleton className="h-4 w-3/4" />
        </div>
      ))}
    </>
  );
}
