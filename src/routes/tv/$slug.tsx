import { Icon } from "@iconify/react";
import { useMutation, useQueries, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, redirect } from "@tanstack/react-router";
import { Image } from "@unpic/react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { Grid } from "@/components/layouts/grid.tsx";
import { BackfillEpisodesDialog } from "@/components/pages/details/backfill-episodes-dialog";
import { CastItem, PersonLink } from "@/components/pages/details/cast";
import { CommunityStats } from "@/components/pages/details/community-stats.tsx";
import { CustomWatchLinks } from "@/components/pages/details/custom-watch-links";
import { DetailsPageLayout } from "@/components/pages/details/details-page-layout";
import { EpisodeItem } from "@/components/pages/details/episode";
import { GenrePills } from "@/components/pages/details/genre-pills";
import { ListItem } from "@/components/pages/details/list";
import { MoreOptionsTrigger } from "@/components/pages/details/more-options-dialog";
import { EpisodeProgress, type SeasonData } from "@/components/pages/details/progress";
import { ReviewItem } from "@/components/pages/details/review-item";
import { TimeLeft } from "@/components/pages/details/time-left";
import { WatchProviders } from "@/components/pages/details/watch-providers";
import { NotFoundComponent } from "@/components/shared/404.tsx";
import { DetailsCard } from "@/components/shared/cards/details";
import { Comments } from "@/components/shared/comments";
import { CompanyLink } from "@/components/shared/company-link";
import { ErrorComponent } from "@/components/shared/error.tsx";
import { LoadingDetails } from "@/components/shared/loadings/details.tsx";
import { EpisodicContentModal } from "@/components/shared/modals/episodic-content";
import { RefreshData } from "@/components/shared/modals/refresh-data";
import { StarRating } from "@/components/shared/star-rating.tsx";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Button } from "@/components/ui/button";
import { Carousel, CarouselContent, CarouselItem, CarouselNext, CarouselPrevious } from "@/components/ui/carousel";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { ImageZoom } from "@/components/ui/image-zoom";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { track } from "@/dataxamas";
import { useToggleReviewReaction } from "@/hooks/review";
import { type ApiTypes, api, apiEndpoints } from "@/lib/api.ts";
import { useSession } from "@/lib/auth/client";
import { ogUrl } from "@/lib/og/url";
import { cn } from "@/lib/utils";
import { apiErrorMessage } from "@/lib/utils/api-error";
import { formatDateRange } from "@/lib/utils/date";
import {
  type EpisodeRef,
  getBackfillPreference,
  getUnwatchedPreviousEpisodes,
  setBackfillPreference,
} from "@/lib/utils/episode-backfill";
import { getGenreLabel } from "@/lib/utils/genre-utils.ts";
import { mediaJsonLd } from "@/lib/utils/json-ld";
import { isMediaUnreleased } from "@/lib/utils/release";
import { seo } from "@/lib/utils/seo";
import { getStatusLabel } from "@/lib/utils/status.ts";
import { nextEpisodeFromSeasons } from "@/lib/watch-links";
import { resolveTmdbAnime } from "@/utils/resolve-tmdb-anime";
import { getEpisodeRuntime, getRemainingWatchHours } from "@/utils/watch-time";

export const Route = createFileRoute("/tv/$slug")({
  loader: async ({ params }) => {
    const anime = await resolveTmdbAnime("tv", params.slug);
    if (anime) throw redirect({ to: "/anime/$slug", params: { slug: String(anime.malId) }, replace: true });
    const item = await api.get(apiEndpoints.getTvShowDetails(params.slug)).then(({ data }) => data.tvShow);
    return { item };
  },
  head: ({ params, loaderData }) => {
    const item = loaderData?.item;
    return {
      meta: [
        ...seo({
          title: item?.name ? item.name : "TV Show Details",
          description: item?.overview ?? item?.tagline ?? undefined,
          image: ogUrl.media("tv", params.slug),
        }),
      ],
      scripts: [
        mediaJsonLd({
          type: "TVSeries",
          name: item?.name,
          description: item?.overview ?? item?.tagline ?? undefined,
          image: item?.posterUrl ?? undefined,
          rating: item?.tgReviewScore ?? undefined,
          extra: {
            genre: item?.genres,
            numberOfSeasons: item?.numberOfSeasons ?? undefined,
            numberOfEpisodes: item?.numberOfEpisodes ?? undefined,
          },
        }),
      ],
    };
  },
  component: TVShowDetailsPage,
  errorComponent: ErrorComponent,
  notFoundComponent: NotFoundComponent,
});

function TVShowDetailsPage() {
  const { slug } = Route.useParams();
  const { item: loaderItem } = Route.useLoaderData();

  const { t, i18n } = useTranslation();
  const [openSeason, setOpenSeason] = useState<string | undefined>("item-1");
  const [moreOpen, setMoreOpen] = useState(false);

  const tvQuery = useQuery({
    queryKey: ["tv", slug],
    queryFn: () => api.get(apiEndpoints.getTvShowDetails(slug)).then(({ data }) => data.tvShow),
    initialData: loaderItem,
  });

  const item = tvQuery.data;

  const [seasonsQuery, reviewsQuery] = useQueries({
    queries: [
      {
        queryKey: ["tvSeason", slug],
        queryFn: () => api.get(apiEndpoints.getTvShowSeasonDetails(slug)).then(({ data }) => data.seasons),
      },
      {
        queryKey: ["tvReviews", item?.id],
        queryFn: () =>
          api.get(`${apiEndpoints.tvShowReview}/?tvShowId=${item?.id}`).then(({ data }) => data.tvShowReviews),
        enabled: !!item?.id,
      },
    ],
  });

  const seasons = seasonsQuery.data;
  const reviews = reviewsQuery.data;

  const listsQuery = useQuery<ApiTypes.PaginatedResponse<ApiTypes.ListWithPreview>>({
    queryKey: ["tvContainingLists", item?.id],
    queryFn: () =>
      api
        .get<ApiTypes.GetListsContainingItemResponse>(apiEndpoints.getListsContainingItem, {
          params: { type: "TVShow", tvShowId: item?.id, itemsPerPage: 50 },
        })
        .then(({ data }) => data.lists),
    enabled: !!item?.id,
  });

  const rating = item?.tgReviewScore;
  const queryClient = useQueryClient();

  const mutation = useMutation({
    mutationFn: () => {
      return api.post(apiEndpoints.refreshTvShowData, { tmdbId: Number(slug) });
    },
    onSuccess: () => {
      return Promise.all([
        queryClient.invalidateQueries({ queryKey: ["tv", slug] }),
        queryClient.invalidateQueries({ queryKey: ["tvSeason", slug] }),
        queryClient.invalidateQueries({ queryKey: ["tvSeasonEpisodes", slug] }),
      ]);
    },
    onError: (error) => {
      return toast.error(apiErrorMessage(t, error));
    },
  });
  const session = useSession();
  const isAuthenticated = !!session?.data?.session;
  const userId = session?.data?.user?.id;
  const [newListName, setNewListName] = useState("");

  const userListsQuery = useQuery<ApiTypes.List[]>({
    queryKey: ["tvLists", userId],
    queryFn: () =>
      api
        .get<ApiTypes.GetListsByUserIdResponse>(apiEndpoints.getListsByUserId(userId as string), {
          params: { type: "TVShow", itemsPerPage: 50 },
        })
        .then(({ data }) => data.lists.items),
    enabled: isAuthenticated && !!userId,
  });

  const listStatusQuery = useQuery<string[]>({
    queryKey: ["tvListStatus", item?.id, userId],
    queryFn: () =>
      api
        .get<ApiTypes.GetListStatusResponse>(apiEndpoints.getListStatus, {
          params: { type: "TVShow", tvShowId: item?.id },
        })
        .then(({ data }) => data.listIds),
    enabled: isAuthenticated && !!userId && !!item?.id,
  });

  const toggleListMutation = useMutation({
    mutationFn: ({ listId, isMember }: { listId: string; isMember: boolean }) => {
      const body = { type: "TVShow", listId, userId, tvShowId: item?.id };
      return isMember
        ? api.delete(apiEndpoints.listItem(listId), { data: body })
        : api.post(apiEndpoints.listItem(listId), body);
    },
    onSuccess: (_data, { isMember }) => {
      if (!isMember) track("list_item_add", { type: "tv", id: item?.id });
      queryClient.invalidateQueries({ queryKey: ["tvListStatus", item?.id, userId] });
      queryClient.invalidateQueries({ queryKey: ["tvContainingLists", item?.id] });
    },
    onError: () => toast.error(t("api:INTERNAL_SERVER_ERROR")),
  });

  const createAndAddListMutation = useMutation({
    mutationFn: async (name: string) => {
      await api.post(apiEndpoints.list, { name, userId, type: "TVShow" });
      const freshLists = await api
        .get<ApiTypes.GetListsByUserIdResponse>(apiEndpoints.getListsByUserId(userId as string), {
          params: { type: "TVShow", itemsPerPage: 50 },
        })
        .then(({ data }) => data.lists.items);
      const newList = [...freshLists].reverse().find((l) => l.name === name);
      if (!newList) throw new Error("List not found after creation");
      await api.post(apiEndpoints.listItem(newList.id), {
        type: "TVShow",
        listId: newList.id,
        userId,
        tvShowId: item?.id,
      });
    },
    onSuccess: () => {
      track("list_create", { type: "tv" });
      track("list_item_add", { type: "tv", id: item?.id });
      queryClient.invalidateQueries({ queryKey: ["tvLists", userId] });
      queryClient.invalidateQueries({ queryKey: ["tvListStatus", item?.id, userId] });
      queryClient.invalidateQueries({ queryKey: ["tvContainingLists", item?.id] });
      setNewListName("");
    },
    onError: () => toast.error(t("api:INTERNAL_SERVER_ERROR")),
  });

  const toggleReaction = useToggleReviewReaction("tv", userId ?? "");

  const episodeWatchQuery = useQuery<EpisodeWatch[]>({
    queryKey: ["tvEpisodeWatch", item?.id, userId],
    queryFn: () =>
      api
        .get(apiEndpoints.getTvShowEpisodeWatch(userId as string, item?.id as string))
        .then(({ data }) => data.tvShowEpisodeWatch),
    enabled: isAuthenticated && !!userId && !!item?.id,
  });

  const mySeasons: SeasonData[] = (seasons ?? [])
    .filter((season: SeasonDetails) => season.numberOfEpisodes > 0)
    .map((season: SeasonDetails) => ({
      seasonNumber: season.seasonNumber,
      totalEpisodes: season.numberOfEpisodes,
      watchedEpisodes: (episodeWatchQuery.data ?? [])
        .filter((watch) => watch.season === season.seasonNumber && watch.status === "Completed")
        .map((watch) => watch.episode),
    }));

  const totalWatchedEpisodes = mySeasons.reduce((acc, season) => acc + season.watchedEpisodes.length, 0);

  const remainingHours = getRemainingWatchHours(mySeasons, getEpisodeRuntime(item?.episodeRuntime));

  const nextWatch = nextEpisodeFromSeasons(mySeasons);

  const favoriteQuery = useQuery<boolean>({
    queryKey: ["tvFavorite", item?.id, userId],
    queryFn: () =>
      api
        .get<ApiTypes.GetFavoriteStatusResponse>(apiEndpoints.getFavoriteStatus, {
          params: { type: "TVShow", tvShowId: item?.id },
        })
        .then(({ data }) => data.favorited),
    enabled: isAuthenticated && !!userId && !!item?.id,
  });

  const isFavorited = !!favoriteQuery.data;

  const toggleFavoriteMutation = useMutation({
    mutationFn: () => {
      const body = { type: "TVShow", tvShowId: item?.id };

      return isFavorited
        ? api.delete(apiEndpoints.removeFavorite, { data: body })
        : api.post(apiEndpoints.addFavorite, body);
    },
    onSuccess: () => {
      track(isFavorited ? "favorite_remove" : "favorite_add", { target: "tv", id: item?.id });
      queryClient.invalidateQueries({ queryKey: ["tvFavorite", item?.id, userId] });
      queryClient.invalidateQueries({ queryKey: ["favorites"] });
    },
    onError: () => {
      queryClient.invalidateQueries({ queryKey: ["tvFavorite", item?.id, userId] });
      return toast.error(t("api:INTERNAL_SERVER_ERROR"));
    },
  });

  const backfillKey = `tv:${item?.id}`;

  const [backfillPrompt, setBackfillPrompt] = useState<{ target: EpisodeRef; previous: EpisodeRef[] } | null>(null);

  const startWatchingMutation = useMutation({
    mutationFn: () =>
      api.post(apiEndpoints.tvShowProgress, {
        tvShowId: item?.id,
        status: "Watching",
        startedAt: new Date(),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["tvProgress", item?.id, userId] });
      queryClient.invalidateQueries({ queryKey: ["tv", slug] });
    },
  });

  function startWatchingIfNeeded() {
    const current = progressQuery.data;

    if (current && current.status !== "Planning") return;
    if (startWatchingMutation.isPending) return;

    startWatchingMutation.mutate();
  }

  const toggleEpisodeMutation = useMutation({
    mutationFn: async ({ season, episode, watched }: { season: number; episode: number; watched: boolean }) => {
      if (watched) {
        await api.delete(apiEndpoints.tvShowEpisodeWatch, {
          data: { tvShowId: item?.id, season, episode },
        });

        return;
      }

      await api.post(apiEndpoints.tvShowEpisodeWatch, {
        tvShowId: item?.id,
        episodes: [{ season, episode, status: "Completed" }],
      });
      track("episodes_watch", { type: "tv", id: item?.id, count: 1 });
    },
    onSuccess: (_data, variables) => {
      if (!variables.watched) startWatchingIfNeeded();

      return queryClient.invalidateQueries({ queryKey: ["tvEpisodeWatch", item?.id, userId] });
    },
    onError: () => {
      return toast.error(t("api:INTERNAL_SERVER_ERROR"));
    },
  });

  const markEpisodesMutation = useMutation({
    mutationFn: (episodes: EpisodeRef[]) =>
      api.post(apiEndpoints.tvShowEpisodeWatch, {
        tvShowId: item?.id,
        episodes: episodes.map(({ season, episode }) => ({ season, episode, status: "Completed" })),
      }),
    onSuccess: (_data, episodes) => {
      track("episodes_watch", { type: "tv", id: item?.id, count: episodes.length });
      setBackfillPrompt(null);
      startWatchingIfNeeded();

      return queryClient.invalidateQueries({ queryKey: ["tvEpisodeWatch", item?.id, userId] });
    },
    onError: () => {
      return toast.error(t("api:INTERNAL_SERVER_ERROR"));
    },
  });

  function handleWatchEpisodeToggle(season: number, episode: number) {
    const watched = !!mySeasons.find((s) => s.seasonNumber === season)?.watchedEpisodes.includes(episode);

    if (watched) {
      toggleEpisodeMutation.mutate({ season, episode, watched });
      return;
    }

    const previous = getUnwatchedPreviousEpisodes(mySeasons, season, episode);
    const preference = getBackfillPreference(backfillKey);

    if (previous.length === 0 || preference === "never") {
      toggleEpisodeMutation.mutate({ season, episode, watched });
      return;
    }

    if (preference === "always") {
      markEpisodesMutation.mutate([...previous, { season, episode }]);
      return;
    }

    setBackfillPrompt({ target: { season, episode }, previous });
  }

  function handleBackfillConfirm(remember: boolean) {
    if (!backfillPrompt) return;
    if (remember) setBackfillPreference(backfillKey, "always");

    markEpisodesMutation.mutate([...backfillPrompt.previous, backfillPrompt.target]);
  }

  function handleBackfillDecline(remember: boolean) {
    if (!backfillPrompt) return;
    if (remember) setBackfillPreference(backfillKey, "never");

    toggleEpisodeMutation.mutate({ ...backfillPrompt.target, watched: false });
    setBackfillPrompt(null);
  }

  const toggleSeasonMutation = useMutation({
    mutationFn: async ({ seasonNumber, watched }: { seasonNumber: number; watched: boolean }) => {
      const season = mySeasons.find((s) => s.seasonNumber === seasonNumber);

      if (watched) {
        const totalEpisodes = season?.totalEpisodes ?? 0;
        const episodes = Array.from({ length: totalEpisodes }, (_, i) => i + 1);

        await api.post(apiEndpoints.tvShowEpisodeWatch, {
          tvShowId: item?.id,
          episodes: episodes.map((episode) => ({ season: seasonNumber, episode, status: "Completed" })),
        });
        track("episodes_watch", { type: "tv", id: item?.id, count: episodes.length });

        return;
      }

      await Promise.all(
        (season?.watchedEpisodes ?? []).map((episode) =>
          api.delete(apiEndpoints.tvShowEpisodeWatch, {
            data: { tvShowId: item?.id, season: seasonNumber, episode },
          }),
        ),
      );
    },
    onSuccess: (_data, variables) => {
      toast.success(t("library:progressUpdated"));

      if (variables.watched) startWatchingIfNeeded();

      return queryClient.invalidateQueries({ queryKey: ["tvEpisodeWatch", item?.id, userId] });
    },
    onError: () => {
      return toast.error(t("api:INTERNAL_SERVER_ERROR"));
    },
  });

  const toggleAllMutation = useMutation({
    mutationFn: (watched: boolean) => {
      if (watched) {
        return api.post(apiEndpoints.tvShowEpisodeWatchAll, { tvShowId: item?.id });
      }

      return api.delete(apiEndpoints.tvShowEpisodeWatchAll, {
        data: { tvShowId: item?.id },
      });
    },
    onSuccess: (_data, watched) => {
      if (watched) track("episodes_watch", { type: "tv", id: item?.id, all: true });
      toast.success(t("library:progressUpdated"));
      return queryClient.invalidateQueries({ queryKey: ["tvEpisodeWatch", item?.id, userId] });
    },
    onError: () => {
      return toast.error(t("api:INTERNAL_SERVER_ERROR"));
    },
  });

  function handleWatchSeasonToggle(seasonNumber: number, watched: boolean) {
    toggleSeasonMutation.mutate({ seasonNumber, watched });
  }

  function handleWatchAllToggle(watched: boolean) {
    toggleAllMutation.mutate(watched);
  }

  const progressQuery = useQuery<TvShowProgress | null>({
    queryKey: ["tvProgress", item?.id, userId],
    queryFn: () =>
      api
        .get(apiEndpoints.getTvShowProgress(userId as string, item?.id as string))
        .then(({ data }) => data.tvShowProgresses.items[0] ?? null),
    enabled: isAuthenticated && !!userId && !!item?.id,
  });

  const currentStatus = progressQuery.data?.status;

  const setProgressMutation = useMutation({
    mutationFn: async (status: ProgressStatus) => {
      const current = progressQuery.data;

      if (current && current.status === status) {
        await api.delete(`${apiEndpoints.tvShowProgress}/${current.id}`);
        track("progress_delete", { type: "tv", id: item?.id });
        return;
      }

      const response = await api.post(apiEndpoints.tvShowProgress, {
        tvShowId: item?.id,
        status,
        ...(status === "Watching" && { startedAt: new Date() }),
        ...(status === "Completed" && { completedAt: new Date() }),
      });
      track("progress_save", { type: "tv", id: item?.id, status });
      return response;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["tvProgress", item?.id, userId] });
      queryClient.invalidateQueries({ queryKey: ["tvEpisodeWatch", item?.id, userId] });
      queryClient.invalidateQueries({ queryKey: ["tv", slug] });
    },
    onError: (error) => {
      return toast.error(apiErrorMessage(t, error));
    },
  });

  const isUnreleased = isMediaUnreleased("tv", { status: item?.status });

  const progressButtons = [
    {
      status: "Planning" as const,
      label: t("feed:lists.planning"),
      icon: "lucide:bookmark",
      hoverBorder: "hover:border-purple-400",
      hoverBg: "hover:bg-purple-400/20",
      activeClass: "border-purple-400 bg-purple-400/20",
      ringGradient: "from-purple-500/20 to-violet-500/20",
      ringBorder: "border-purple-500/30",
      iconColor: "text-purple-400",
    },
    {
      status: "Watching" as const,
      label: t("feed:lists.watching"),
      icon: "lucide:tv-minimal-play",
      hoverBorder: "hover:border-primary",
      hoverBg: "hover:bg-primary/20",
      activeClass: "border-primary bg-primary/20",
      ringGradient: "from-primary/20 to-secondary/20",
      ringBorder: "border-primary/30",
      iconColor: "text-primary",
    },
    {
      status: "Completed" as const,
      label: t("feed:lists.completed"),
      icon: "lucide:check-square",
      hoverBorder: "hover:border-chart-3",
      hoverBg: "hover:bg-chart-3/20",
      activeClass: "border-chart-3 bg-chart-3/20",
      ringGradient: "from-chart-3/20 to-amber-500/20",
      ringBorder: "border-chart-3/30",
      iconColor: "text-chart-3",
    },
  ].filter((button) => !isUnreleased || button.status === "Planning");

  if (tvQuery.isLoading || seasonsQuery.isLoading || reviewsQuery.isLoading) {
    return <LoadingDetails />;
  }

  if (tvQuery.isError || seasonsQuery.isError || reviewsQuery.isError || !item) {
    return <ErrorComponent />;
  }

  const sidebar = (
    <>
      <div className="mb-2 w-full h-auto mx-auto shadow-xl rounded-lg overflow-hidden">
        <Image
          src={item.posterUrl || "/placeholder/cover.webp"}
          width={500}
          height={750}
          alt={`${item.name} Cover`}
          className="w-full h-auto object-cover"
        />
      </div>

      {isAuthenticated && (
        <>
          <div
            data-tour="status-buttons"
            className={cn("grid w-full gap-4", isUnreleased ? "grid-cols-1" : "grid-cols-3")}
          >
            {progressButtons.map((button) => {
              const isActive = currentStatus === button.status;

              return (
                <Button
                  key={button.status}
                  disabled={setProgressMutation.isPending}
                  onClick={() => setProgressMutation.mutate(button.status)}
                  className={cn(
                    "size-full flex flex-col items-center justify-between p-4 rounded-xl border-2 transition-all duration-300 bg-card disabled:opacity-50",
                    button.hoverBorder,
                    button.hoverBg,
                    isActive ? button.activeClass : "border-border",
                  )}
                >
                  <div className="flex flex-col items-center gap-x-4 gap-2">
                    <div
                      className={cn(
                        "size-10 rounded-full bg-linear-to-r flex items-center justify-center border",
                        button.ringGradient,
                        button.ringBorder,
                      )}
                    >
                      <Icon icon={button.icon} className={cn("size-6", button.iconColor)} />
                    </div>
                    <p className="font-medium text-card-foreground text-center text-base">{button.label}</p>
                  </div>
                </Button>
              );
            })}
          </div>

          <Dialog open={moreOpen} onOpenChange={setMoreOpen}>
            <DialogTrigger asChild>
              <MoreOptionsTrigger label={t("library:moreOptions")} status={currentStatus} />
            </DialogTrigger>
            <DialogContent className="sm:max-w-5xl max-h-[90vh] overflow-hidden p-0">
              <DialogHeader
                className="h-40 sm:h-48 p-0 flex flex-row items-center bg-cover bg-center px-4 sm:px-6 relative"
                style={{
                  backgroundImage: `linear-gradient(to right, rgba(0,0,0,0.8), rgba(0,0,0,0.4)), url("${item.posterUrl}")`,
                }}
              >
                <div className="absolute inset-0 backdrop-blur-sm bg-black/20" />
                <div className="flex flex-row items-center w-full min-w-0">
                  <Image
                    src={item.posterUrl}
                    width={112}
                    height={160}
                    alt="Cover"
                    className="w-20! h-28 sm:w-28! sm:h-40 shrink-0 object-cover rounded-lg shadow-2xl relative z-10 border-2 border-white/30"
                  />

                  <div className="flex-1 min-w-0 px-3 sm:px-6 relative z-10">
                    <DialogTitle className="text-white font-bold text-lg sm:text-2xl drop-shadow-lg mb-2 line-clamp-2">
                      {item.name}
                    </DialogTitle>

                    <div className="flex items-center gap-2 text-white/90 text-xs sm:text-sm">
                      <div className="flex items-center gap-1">
                        <StarRating value={1} max={1} />

                        <span>{rating}</span>
                      </div>

                      <span>•</span>

                      <span>
                        {new Date(item.firstAirDate).getFullYear()} - {new Date(item.lastAirDate).getFullYear()}
                      </span>
                    </div>

                    <p className="hidden sm:block text-white/80 text-sm mt-2 max-w-md line-clamp-2">{item.tagline}</p>
                  </div>
                </div>

                <div className="absolute z-50 top-3 right-3 sm:top-[45%] sm:right-10 flex items-center gap-2">
                  <Button
                    size="sm"
                    variant="ghost"
                    disabled={toggleFavoriteMutation.isPending || favoriteQuery.isFetching}
                    onClick={() => toggleFavoriteMutation.mutate()}
                    className="text-white hover:bg-white/10 hover:text-white"
                  >
                    <Icon icon={"lucide:heart"} className={cn("size-6", isFavorited && "text-red-500")} />
                  </Button>
                </div>
              </DialogHeader>

              <div className="overflow-y-auto max-h-[calc(90vh-12rem)]">
                <EpisodicContentModal
                  tvShowId={item.id}
                  slug={slug}
                  totalEpisodes={item.numberOfEpisodes}
                  watchedEpisodes={totalWatchedEpisodes}
                  releaseDate={item.firstAirDate}
                  unreleased={isUnreleased}
                  onClose={() => setMoreOpen(false)}
                />
              </div>
            </DialogContent>
          </Dialog>
        </>
      )}

      <div className="border-t border-border"></div>

      <Grid minColSize={"128px"} className="gap-4">
        {item.status && (
          <div className="bg-muted/50 p-4 rounded-lg border border-border">
            <p className="text-sm text-muted-foreground">{t("common:status")}</p>
            <p className="font-semibold text-card-foreground">{getStatusLabel(t, item.status)}</p>
          </div>
        )}

        {item.firstAirDate && (
          <div className="bg-muted/50 p-4 rounded-lg border border-border">
            <p className="text-sm text-muted-foreground">{t("common:releaseDate")}</p>
            <p className="font-semibold text-card-foreground">
              {formatDateRange(item.firstAirDate, item.lastAirDate, i18n.language, t)}
            </p>
          </div>
        )}
      </Grid>

      {isAuthenticated && (
        <RefreshData
          isPending={mutation.isPending}
          sourceURL={`https://www.themoviedb.org/tv/${item.tmdbId}`}
          lastRefreshedAt={item.lastRefreshedAt}
          onSubmit={() => {
            mutation.mutate();
          }}
        />
      )}

      <div className="flex flex-wrap gap-3 items-center justify-center">
        {item.homepage && (
          <a href={item.homepage} target="_blank" rel="noopener noreferrer">
            <Icon icon={"lucide:external-link"} />
          </a>
        )}

        {(
          [
            {
              id: item?.external?.instagram_id,
              href: (v: string) => `https://instagram.com/${v}`,
              key: "instagram",
              className: "hover:text-[#FF0069]",
              icon: "simple-icons:instagram",
            },
            {
              id: item?.external?.facebook_id,
              href: (v: string) => `https://www.facebook.com/${v}`,
              key: "facebook",
              className: "hover:text-[#0866FF]",
              icon: "simple-icons:facebook",
            },
            {
              id: item?.external?.twitter_id,
              href: (v: string) => `https://x.com/${v}`,
              key: "x",
              className: "hover:text-white",
              icon: "simple-icons:x",
            },
            {
              id: item?.external?.imdb_id,
              href: (v: string) => `https://www.imdb.com/title/${v}`,
              key: "imdb",
              className: "hover:text-[#F5C518] my-0.5",
              icon: "simple-icons:imdb",
            },
          ] as const
        )
          .filter((l) => !!l.id)
          .map((l) => (
            <a key={l.key} href={l.href(l.id ?? "")} target="_blank" rel="noopener noreferrer" className={l.className}>
              <Icon icon={l.icon} />
            </a>
          ))}
      </div>
    </>
  );

  return (
    <>
      <DetailsPageLayout sidebar={sidebar}>
        <h1 className="text-3xl lg:text-4xl font-bold text-card-foreground bg-linear-to-r from-card-foreground to-muted-foreground bg-clip-text">
          {item.name}
        </h1>

        <div className="flex flex-wrap items-center gap-6 border-b border-border pb-3">
          <div className="flex items-center space-x-1">
            <StarRating value={rating} className="mr-1" />
            <span className="font-semibold text-card-foreground">{rating}</span>
            <span className="text-muted-foreground">({t("common:reviewCount", { count: reviews?.total ?? 0 })})</span>
          </div>
          {isAuthenticated && currentStatus === "Watching" && episodeWatchQuery.isSuccess && seasonsQuery.isSuccess && (
            <TimeLeft hours={remainingHours} />
          )}
        </div>

        <Tabs defaultValue="info">
          <div className="flex items-center justify-between gap-3 mb-2">
            <TabsList className="w-full max-sm:overflow-x-auto items-center justify-start">
              <TabsTrigger value="info">{t("library:info")}</TabsTrigger>

              <TabsTrigger value="episodes">{t("library:episode_other")}</TabsTrigger>

              <TabsTrigger value="cast">{t("common:types.cast")}</TabsTrigger>

              <TabsTrigger value="lists">
                {t("common:lists")} ({listsQuery.data?.total ?? 0})
              </TabsTrigger>

              <TabsTrigger value="comments">{t("comments:title")}</TabsTrigger>
            </TabsList>
          </div>

          <TabsContent value="info" className={"space-y-5"}>
            <div className={"space-y-3"}>
              <p className="text-muted-foreground leading-relaxed">{item.tagline?.trim() || item.overview}</p>
              <h3 className="font-semibold text-card-foreground text-lg">{t("library:genres")}</h3>
              <GenrePills genres={item.genres ?? []} type="tv" getLabel={(g) => getGenreLabel(t, g)} />
            </div>

            <div>
              <h3 className="font-semibold text-card-foreground text-lg mb-4">{t("library:tvShowCharacteristics")}</h3>
              <Grid minColSize={"200px"} className="gap-4 items-start">
                {item?.createdBy?.length >= 1 && (
                  <DetailsCard
                    title={t("library:creators")}
                    icon={<Icon icon={"lucide:file-pen-line"} className="size-5 text-muted-foreground" />}
                    description={
                      <span className="flex flex-wrap gap-x-1.5">
                        {item.createdBy.map((creator: TvCastCredit, index: number) => (
                          <span key={creator.id}>
                            <PersonLink slug={creator.slug}>{creator.name}</PersonLink>
                            {index < item.createdBy.length - 1 && ","}
                          </span>
                        ))}
                      </span>
                    }
                  />
                )}
                {item.numberOfSeasons && (
                  <DetailsCard
                    title={t("library:season_other")}
                    icon={<Icon icon={"lucide:hash"} className="size-5 text-muted-foreground" />}
                    description={item.numberOfSeasons}
                  />
                )}
                {item.numberOfEpisodes && (
                  <DetailsCard
                    title={t("library:totalEpisodes")}
                    icon={<Icon icon={"lucide:tv"} className="size-5 text-muted-foreground" />}
                    description={item.numberOfEpisodes}
                  />
                )}
                {item.originalLanguage && (
                  <DetailsCard
                    title={t("common:language")}
                    icon={<Icon icon={"lucide:languages"} className="size-5 text-muted-foreground" />}
                    description={item.originalLanguage.toUpperCase()}
                  />
                )}
                {item?.productionCompanies?.length >= 1 && (
                  <DetailsCard
                    title={t("library:productionCompanies")}
                    icon={<Icon icon={"lucide:building"} className="size-5 text-muted-foreground" />}
                    description={
                      <span className="flex min-w-0 items-center gap-1.5">
                        <span className="truncate">
                          <CompanyLink mediaType="tv" id={item.productionCompanies[0].id}>
                            {item.productionCompanies[0].name}
                          </CompanyLink>
                        </span>
                        {item.productionCompanies.length > 1 && (
                          <Tooltip>
                            <TooltipTrigger asChild>
                              <span className="shrink-0 cursor-default rounded-md bg-muted px-1.5 py-0.5 text-muted-foreground text-xs">
                                +{item.productionCompanies.length - 1}
                              </span>
                            </TooltipTrigger>
                            <TooltipContent>
                              <ul className="flex flex-col gap-0.5">
                                {item.productionCompanies.slice(1).map((pc: { id: number; name: string }) => (
                                  <li key={pc.id}>
                                    <CompanyLink mediaType="tv" id={pc.id}>
                                      {pc.name}
                                    </CompanyLink>
                                  </li>
                                ))}
                              </ul>
                            </TooltipContent>
                          </Tooltip>
                        )}
                      </span>
                    }
                  />
                )}
                {item?.episodeRuntime?.length >= 1 && (
                  <DetailsCard
                    title={t("library:runtime")}
                    icon={<Icon icon={"lucide:clock"} className="size-5 text-muted-foreground" />}
                    description={`${item?.episodeRuntime[0]} minutes`}
                  />
                )}
                {item.type && (
                  <DetailsCard
                    title={t("library:type")}
                    icon={<Icon icon={"lucide:file-type"} className="size-5 text-muted-foreground" />}
                    description={item.type}
                  />
                )}
              </Grid>
            </div>

            {isAuthenticated && !isUnreleased && (
              <>
                <EpisodeProgress
                  key={`${item.id}:${userId}`}
                  seasons={mySeasons}
                  defaultSeason={nextWatch.season}
                  seasonCustomNames={{
                    0: t("library:specials"),
                  }}
                  isLoading={
                    toggleSeasonMutation.isPending ||
                    toggleAllMutation.isPending ||
                    toggleEpisodeMutation.isPending ||
                    markEpisodesMutation.isPending
                  }
                  onToggleEpisode={handleWatchEpisodeToggle}
                  onToggleSeason={handleWatchSeasonToggle}
                  onToggleAll={handleWatchAllToggle}
                />
                <BackfillEpisodesDialog
                  open={!!backfillPrompt}
                  onOpenChange={(open) => !open && setBackfillPrompt(null)}
                  episodeCount={backfillPrompt?.previous.length ?? 0}
                  isLoading={markEpisodesMutation.isPending || toggleEpisodeMutation.isPending}
                  onConfirm={handleBackfillConfirm}
                  onDecline={handleBackfillDecline}
                />
              </>
            )}

            {!isUnreleased && (
              <>
                <WatchProviders mediaType="tv" slug={slug} />
                <CustomWatchLinks
                  context={{
                    mediaType: "tv",
                    imdbId: item?.external?.imdb_id,
                    tmdbId: item.tmdbId,
                    title: item.name,
                    season: nextWatch.season,
                    episode: nextWatch.episode,
                  }}
                />
              </>
            )}

            <div>
              <h3 className="font-semibold text-card-foreground text-lg mb-4">{t("library:communityStatistics")}</h3>
              <CommunityStats
                stats={[
                  {
                    label: t("feed:lists.planning"),
                    icon: "lucide:bookmark",
                    iconClass: "text-purple-400",
                    value: `${item.progressStats?.planToWatch?.percentage ?? 0}%`,
                    sub: t("common:userCount", { count: item.progressStats?.planToWatch?.count ?? 0 }),
                  },
                  {
                    label: t("feed:lists.watching"),
                    icon: "lucide:tv-minimal-play",
                    iconClass: "text-chart-1",
                    value: `${item.progressStats?.watching?.percentage ?? 0}%`,
                    sub: t("common:userCount", { count: item.progressStats?.watching?.count ?? 0 }),
                  },
                  {
                    label: t("feed:lists.completed"),
                    icon: "lucide:check-circle",
                    iconClass: "text-secondary",
                    value: `${item.progressStats?.completed?.percentage ?? 0}%`,
                    sub: t("common:userCount", { count: item.progressStats?.completed?.count ?? 0 }),
                  },
                  {
                    label: t("feed:lists.dropped"),
                    icon: "lucide:x-circle",
                    iconClass: "text-destructive",
                    value: `${item.progressStats?.dropped?.percentage ?? 0}%`,
                    sub: t("common:userCount", { count: item.progressStats?.dropped?.count ?? 0 }),
                  },
                ]}
              />
            </div>

            {(item.trailerId || item.backdrops?.length >= 1) && (
              <Carousel className="w-full" opts={{ loop: true, align: "center" }}>
                <CarouselContent>
                  {item.trailerId && (
                    <CarouselItem>
                      <div className="relative w-full overflow-hidden pt-[56.25%]">
                        <iframe
                          src={`https://www.youtube.com/embed/${item.trailerId}`}
                          referrerPolicy="strict-origin-when-cross-origin"
                          allowFullScreen
                          className="absolute inset-0 w-full h-full"
                          sandbox="allow-scripts allow-same-origin allow-presentation allow-popups"
                          title="Trailer"
                        />
                      </div>
                    </CarouselItem>
                  )}
                  {item.backdrops?.map((url: string, i: number) => (
                    <CarouselItem key={i}>
                      <div className="relative w-full overflow-hidden pt-[56.25%]">
                        <div
                          className="absolute inset-0 bg-cover bg-center blur-xl scale-110"
                          style={{ backgroundImage: `url(${url})` }}
                          aria-hidden="true"
                        />
                        <ImageZoom className="absolute inset-0">
                          <Image
                            src={url}
                            width={1920}
                            height={1080}
                            alt="Backdrop"
                            className="absolute inset-0 w-full h-full object-contain"
                          />
                        </ImageZoom>
                      </div>
                    </CarouselItem>
                  ))}
                </CarouselContent>
                <CarouselPrevious variant="default" className="left-2" />
                <CarouselNext variant="default" className="right-2" />
              </Carousel>
            )}
          </TabsContent>

          <TabsContent value="episodes">
            <Accordion type="single" collapsible value={openSeason} onValueChange={setOpenSeason}>
              {seasons.map((season: any) => {
                const seasonValue = `item-${season.seasonNumber}`;

                return (
                  <AccordionItem key={season.id} value={seasonValue}>
                    <AccordionTrigger className="cursor-pointer">
                      <h3 className="font-semibold text-card-foreground text-lg mb-3">{season.name}</h3>
                    </AccordionTrigger>
                    <AccordionContent>
                      <SeasonEpisodes
                        slug={slug}
                        seasonNumber={season.seasonNumber}
                        isOpen={openSeason === seasonValue}
                      />
                    </AccordionContent>
                  </AccordionItem>
                );
              })}
            </Accordion>
          </TabsContent>

          <TabsContent value="lists" className="space-y-4">
            {isAuthenticated && (
              <Popover>
                <PopoverTrigger asChild>
                  <Button variant="outline" size="sm" className="gap-1.5">
                    <Icon icon="lucide:list-plus" className="size-3.5" />
                    {t("feed:customLists")}
                  </Button>
                </PopoverTrigger>
                <PopoverContent align="start" className="w-56 p-2 space-y-2">
                  <div className="flex items-center gap-1.5 pb-1.5 border-b border-border">
                    <Input
                      value={newListName}
                      onChange={(e) => setNewListName(e.target.value)}
                      placeholder={t("feed:newList")}
                      className="h-7 text-sm"
                      onKeyDown={(e) => {
                        if (e.key === "Enter" && newListName.trim()) {
                          createAndAddListMutation.mutate(newListName.trim());
                        }
                      }}
                    />
                    <Button
                      size="icon"
                      className="size-7 shrink-0"
                      disabled={!newListName.trim() || createAndAddListMutation.isPending}
                      onClick={() => createAndAddListMutation.mutate(newListName.trim())}
                    >
                      <Icon icon="lucide:plus" className="size-3.5" />
                    </Button>
                  </div>
                  <div className="space-y-0.5">
                    {userListsQuery.data?.map((list) => {
                      const isMember = listStatusQuery.data?.includes(list.id) ?? false;
                      return (
                        <label
                          key={list.id}
                          className="flex items-center gap-2 px-2 py-1.5 rounded-sm hover:bg-muted cursor-pointer text-sm select-none"
                        >
                          <Checkbox
                            checked={isMember}
                            disabled={toggleListMutation.isPending}
                            onCheckedChange={() => toggleListMutation.mutate({ listId: list.id, isMember })}
                          />
                          {list.name}
                        </label>
                      );
                    })}
                    {(!userListsQuery.data || userListsQuery.data.length === 0) && (
                      <p className="text-sm text-muted-foreground px-2 py-1.5">{t("library:noLists")}</p>
                    )}
                  </div>
                </PopoverContent>
              </Popover>
            )}
            {!listsQuery.data || listsQuery.data.items.length === 0 ? (
              <Empty className="border-0">
                <EmptyHeader>
                  <EmptyMedia variant="icon">
                    <Icon icon="lucide:list" />
                  </EmptyMedia>
                  <EmptyTitle>{t("library:noLists")}</EmptyTitle>
                  <EmptyDescription>{t("library:noListsDescription")}</EmptyDescription>
                </EmptyHeader>
              </Empty>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {listsQuery.data.items.map((list) => (
                  <ListItem key={list.id} list={list} />
                ))}
              </div>
            )}
          </TabsContent>

          <TabsContent value="comments">
            <Comments
              type="TVShow"
              tvShowId={item.id}
              showTitle={false}
              containerClassName="border-0 bg-transparent p-0 shadow-none"
              headerClassName="p-0"
              contentClassName="p-0"
            />
          </TabsContent>

          <TabsContent value="cast">
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              {item.cast?.map((cast: TvCastCredit) => {
                return (
                  <CastItem
                    key={`${cast.id}-${cast.character}`}
                    name={cast.name}
                    character={cast.character}
                    imageUrl={cast.profileUrl}
                    slug={cast.slug}
                  />
                );
              })}
            </div>
          </TabsContent>
        </Tabs>
      </DetailsPageLayout>

      <div className="space-y-4">
        <div className="flex items-center justify-between gap-3">
          <h3 className="font-semibold text-card-foreground text-lg capitalize">
            {t("common:reviews")} ({reviews?.total ?? 0})
          </h3>
          {isAuthenticated && !isUnreleased && (
            <Button
              variant="outline"
              size="sm"
              className="shrink-0 gap-2"
              onClick={() => {
                if (currentStatus !== "Completed") {
                  setProgressMutation.mutate("Completed");
                }
                setMoreOpen(true);
              }}
            >
              <Icon icon="lucide:pen-line" className="size-4" />
              {t("feed:review")}
            </Button>
          )}
        </div>
        {!reviews?.items?.length ? (
          <Empty className="border-0">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <Icon icon="lucide:star" />
              </EmptyMedia>
              <EmptyTitle>{t("library:noReviews")}</EmptyTitle>
              <EmptyDescription>{t("library:noReviewsDescription")}</EmptyDescription>
            </EmptyHeader>
          </Empty>
        ) : (
          <div className="flex flex-col divide-y divide-border/30 space-y-4">
            {reviews?.items.map((review: ApiTypes.TVShowReview) => (
              <ReviewItem
                key={review.id}
                user={review.user}
                reviewText={review.summary ?? ""}
                notes={review.notes}
                story={review.story}
                date={new Date(review.createdAt)}
                criteries={{
                  all: Number(review.overall),
                  direction: review.direction != null ? Number(review.direction) : undefined,
                  production: review.production != null ? Number(review.production) : undefined,
                  acting: review.acting != null ? Number(review.acting) : undefined,
                }}
                reviewId={review.id}
                reactions={review.reactions}
                onReact={(emoji, currentReaction) =>
                  toggleReaction.mutate(
                    { reviewId: review.id, currentReaction, emoji },
                    { onSuccess: () => queryClient.invalidateQueries({ queryKey: ["tvReviews", item.id] }) },
                  )
                }
                isReacting={toggleReaction.isPending && toggleReaction.variables?.reviewId === review.id}
              />
            ))}
          </div>
        )}
      </div>
    </>
  );
}

interface TvCastCredit {
  id: number;
  name: string;
  character: string;
  profileUrl: string | null;
  slug: string | null;
}

interface SeasonDetails {
  id: number;
  name: string;
  seasonNumber: number;
  numberOfEpisodes: number;
}

interface EpisodeWatch {
  season: number;
  episode: number;
  status: string;
}

type ProgressStatus = "Planning" | "Watching" | "Completed";

interface TvShowProgress {
  id: string;
  status: ProgressStatus;
  tvShowId: string;
  userId: string;
}

interface SeasonEpisodesProps {
  slug: string;
  seasonNumber: number;
  isOpen: boolean;
}

interface SeasonEpisode {
  episodeNumber: number;
  name: string;
  stillUrl: string;
}

function SeasonEpisodes({ slug, seasonNumber, isOpen }: SeasonEpisodesProps) {
  const { t } = useTranslation();
  const episodesQuery = useQuery<SeasonEpisode[]>({
    queryKey: ["tvSeasonEpisodes", slug, seasonNumber],
    queryFn: () => api.get(apiEndpoints.getTvShowSeasonEpisodes(slug, seasonNumber)).then(({ data }) => data.episodes),
    enabled: isOpen,
    staleTime: Infinity,
  });

  if (episodesQuery.isLoading) {
    return (
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={i} className="rounded-xl border border-border bg-muted/40 animate-pulse aspect-video" />
        ))}
      </div>
    );
  }

  if (episodesQuery.isError) {
    return <ErrorComponent />;
  }

  if (!episodesQuery.data?.length) {
    return <p className="text-muted-foreground text-sm">{t("library:noEpisodes")}</p>;
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
      {episodesQuery.data?.map((episode) => (
        <EpisodeItem
          key={episode.episodeNumber}
          title={episode.name}
          number={episode.episodeNumber}
          imageURL={episode.stillUrl}
        />
      ))}
    </div>
  );
}
