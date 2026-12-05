import { type InfiniteData, useInfiniteQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { type ApiTypes, api, apiEndpoints } from "@/lib/api.ts";
import { buildRemoveItemRequest } from "@/lib/utils/list-item";

const ITEMS_PER_PAGE = 18;

export function listsQueryKey(userId: string) {
  return ["lists", userId];
}

export function useLists(userId: string, query?: string) {
  const trimmedQuery = query?.trim() || undefined;

  return useInfiniteQuery({
    queryKey: [...listsQueryKey(userId), trimmedQuery],
    queryFn: ({ pageParam }) =>
      api
        .get<ApiTypes.GetGroupedListsByUserIdResponse>(apiEndpoints.getListsByUserId(userId), {
          params: {
            page: pageParam,
            itemsPerPage: ITEMS_PER_PAGE,
            grouped: true,
            ...(trimmedQuery && { query: trimmedQuery }),
          },
        })
        .then(({ data }) => data.lists),
    initialPageParam: 1,
    getNextPageParam: (lastPage) => (lastPage.inPage < lastPage.pages ? lastPage.inPage + 1 : undefined),
  });
}

export function useListItems(listId: string, enabled = true) {
  return useInfiniteQuery({
    queryKey: ["listItems", listId],
    queryFn: ({ pageParam }) =>
      api
        .get<ApiTypes.GetItemsByListIdResponse>(apiEndpoints.getItemsByListId(listId), {
          params: { page: pageParam, itemsPerPage: ITEMS_PER_PAGE },
        })
        .then(({ data }) => data.listItems),
    initialPageParam: 1,
    getNextPageParam: (lastPage) => (lastPage.inPage < lastPage.pages ? lastPage.inPage + 1 : undefined),
    enabled,
  });
}

export function useUpdateList(listId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (body: ApiTypes.UpdateListRequest) => api.patch(apiEndpoints.updateList(listId), body),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["lists"] }),
  });
}

export function useDeleteList(listId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: () => api.delete(apiEndpoints.deleteList(listId)),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["lists"] }),
  });
}

export function useRemoveItemFromList(list: ApiTypes.List) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (item: ApiTypes.ListItem) => {
      const body = buildRemoveItemRequest(list, item);

      if (!body) {
        return Promise.reject(new Error("Item has no entity matching the list type"));
      }

      return api.delete(apiEndpoints.listItem(list.id), { data: body });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["listItems", list.id] });
      queryClient.invalidateQueries({ queryKey: ["lists"] });
    },
  });
}

export function useReorderListItems(listId: string) {
  const queryClient = useQueryClient();
  const queryKey = ["listItems", listId];

  return useMutation({
    mutationFn: (listItemIds: string[]) =>
      api.patch(apiEndpoints.reorderListItems(listId), { listItemIds } satisfies ApiTypes.ReorderListItemsRequest),
    onMutate: async (listItemIds) => {
      await queryClient.cancelQueries({ queryKey });
      const previous = queryClient.getQueryData<InfiniteData<ApiTypes.GetItemsByListIdResponse["listItems"]>>(queryKey);

      queryClient.setQueryData<InfiniteData<ApiTypes.GetItemsByListIdResponse["listItems"]>>(queryKey, (data) => {
        if (!data) return data;

        const byId = new Map(data.pages.flatMap((page) => page.items).map((item) => [item.id, item]));
        const ordered = listItemIds.flatMap((id) => byId.get(id) ?? []);
        let offset = 0;

        return {
          ...data,
          pages: data.pages.map((page) => {
            const items = ordered.slice(offset, offset + page.items.length);
            offset += page.items.length;
            return { ...page, items };
          }),
        };
      });

      return { previous };
    },
    onError: (_error, _ids, context) => queryClient.setQueryData(queryKey, context?.previous),
    onSettled: () => queryClient.invalidateQueries({ queryKey: ["lists"] }),
  });
}
