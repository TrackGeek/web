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
import { LIST_TYPE_LABEL_KEY, listItemToLink } from "@/lib/utils/list-item";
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
  const backdrop = activeList.listItems.map((item) => listItemToLink(item)?.image).find(Boolean) ?? null;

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
        <DialogContent className="sm:max-w-5xl max-h-[90vh] flex flex-col gap-0 overflow-hidden p-0">
          <DialogHeader className="relative shrink-0 overflow-hidden border-b border-border/50 px-6 pt-8 pb-6">
            {backdrop && (
              <div
                aria-hidden
                className="absolute inset-0 scale-150 bg-cover bg-center opacity-30 blur-2xl"
                style={{ backgroundImage: `url("${backdrop}")` }}
              />
            )}
            <div className="absolute inset-0 bg-linear-to-t from-background to-transparent" />

            <div className="relative flex flex-col gap-4">
              {editing ? (
                <div className="flex flex-col gap-3">
                  <Input
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder={t("user:listName")}
                    className="bg-background/60 text-card-foreground font-bold backdrop-blur-sm"
                  />
                  <Textarea
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder={t("user:listDescription")}
                    rows={3}
                    className="bg-background/60 backdrop-blur-sm"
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
                  <div className="flex flex-col gap-2 pr-8">
                    <DialogTitle className="text-card-foreground text-3xl font-bold leading-tight">
                      {hasVariants ? group.name : activeList.name}
                    </DialogTitle>

                    {activeList.description && (
                      <DialogDescription className="max-w-2xl leading-relaxed">
                        {activeList.description}
                      </DialogDescription>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-3">
                      <Link
                        to="/user/$username"
                        params={{ username: activeList.user.username }}
                        className="flex w-max items-center gap-2 rounded-full border bg-background/60 py-1 pr-3 pl-1 backdrop-blur-sm transition-colors hover:border-primary/50"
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
                        <span className="text-sm font-medium">{activeList.user.name}</span>
                      </Link>

                      <span className="flex items-center gap-1.5 text-sm text-muted-foreground">
                        <Icon icon="lucide:layers" className="size-4" />
                        {t("common:titleCount", { count: activeList._count.listItems })}
                      </span>
                    </div>

                    {editable && (
                      <div className="flex gap-2">
                        <Button size="sm" variant="secondary" onClick={startEditing}>
                          <Icon icon="lucide:pencil" />
                          {t("user:editList")}
                        </Button>
                        <Button
                          size="sm"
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
                </>
              )}
            </div>
          </DialogHeader>

          {hasVariants ? (
            <Tabs value={activeList.id} onValueChange={selectList} className="min-h-0 flex-1 gap-0">
              <TabsList className="mx-6 mt-4 max-w-[calc(100%-3rem)] shrink-0 justify-start overflow-x-auto overflow-y-hidden">
                {group.lists.map((list) => (
                  <TabsTrigger key={list.id} value={list.id}>
                    {t(`common:types.${LIST_TYPE_LABEL_KEY[list.type]}`, { count: 2 })}
                  </TabsTrigger>
                ))}
              </TabsList>

              <TabsContent value={activeList.id} className="min-h-0 overflow-y-auto p-6">
                {itemsGrid}
              </TabsContent>
            </Tabs>
          ) : (
            <div className="min-h-0 flex-1 overflow-y-auto p-6">{itemsGrid}</div>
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
