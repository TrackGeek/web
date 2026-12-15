import { Icon } from "@iconify/react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Image } from "@unpic/react";
import { t } from "i18next";
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { Grid } from "@/components/layouts/grid.tsx";
import { CommunityStats } from "@/components/pages/details/community-stats";
import { DetailsPageLayout } from "@/components/pages/details/details-page-layout";
import { GenrePills } from "@/components/pages/details/genre-pills";
import { ListItem } from "@/components/pages/details/list";
import { ListWithMore } from "@/components/pages/details/list-with-more";
import { MoreOptionsDialog } from "@/components/pages/details/more-options-dialog";
import { QuickStatusButtons } from "@/components/pages/details/quick-status-buttons";
import { Relations } from "@/components/pages/details/relations";
import { ReviewItem } from "@/components/pages/details/review-item";
import { HowLongToBeatPanel } from "@/components/pages/game/how-long-to-beat-panel";
import { ProtonDbPanel } from "@/components/pages/game/protondb-panel";
import { NotFoundComponent } from "@/components/shared/404.tsx";
import { DetailsCard } from "@/components/shared/cards/details";
import { CompanyLink } from "@/components/shared/company-link";
import { ErrorComponent } from "@/components/shared/error.tsx";
import { LoadingDetails } from "@/components/shared/loadings/details.tsx";
import { GameModal } from "@/components/shared/modals/game";
import { RefreshData } from "@/components/shared/modals/refresh-data";
import { StarRating } from "@/components/shared/star-rating.tsx";
import { Button } from "@/components/ui/button";
import { Carousel, CarouselContent, CarouselItem, CarouselNext, CarouselPrevious } from "@/components/ui/carousel";
import { Checkbox } from "@/components/ui/checkbox";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { ImageZoom } from "@/components/ui/image-zoom";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { track } from "@/dataxamas";
import { useGameScreenshots, useHowLongToBeat } from "@/hooks/game";
import { useToggleReviewReaction } from "@/hooks/review";
import { type ApiTypes, api, apiEndpoints } from "@/lib/api.ts";
import { useSession } from "@/lib/auth/client";
import { ogUrl } from "@/lib/og/url";
import { apiErrorMessage } from "@/lib/utils/api-error";
import { formatLongDate } from "@/lib/utils/date";
import { getGenreLabel } from "@/lib/utils/genre-utils.ts";
import { mediaJsonLd } from "@/lib/utils/json-ld";
import { isMediaUnreleased } from "@/lib/utils/release";
import { seo } from "@/lib/utils/seo";
import { useInfiniteScroll } from "@/lib/utils/useInfiniteScroll";
import { parseVideoUrl, videoEmbedUrl, videoProviderIcon, videoThumbnailUrl } from "@/lib/utils/video";

const websiteIconMap: Record<string, { icon: string; hex?: string }> = {
  Steam: { icon: "simple-icons:steam" },
  Wikipedia: { icon: "simple-icons:wikipedia" },
  Twitch: { icon: "simple-icons:twitch" },
  Subreddit: { icon: "simple-icons:reddit" },
  Discord: { icon: "simple-icons:discord" },
  Playstation: { icon: "simple-icons:playstation" },
  Xbox: { icon: "fa-brands:xbox" },
  YouTube: { icon: "simple-icons:youtube" },
  Epic: { icon: "simple-icons:epicgames" },
  "Official Website": { icon: "lucide:external-link" },
  Twitter: { icon: "simple-icons:x" },
  Facebook: { icon: "simple-icons:facebook" },
  GOG: { icon: "simple-icons:gogdotcom" },
  Instagram: { icon: "simple-icons:instagram" },
  "Community Wiki": { icon: "lucide:book-search" },
  "App Store (iPhone)": { icon: "simple-icons:appstore" },
  Bluesky: { icon: "simple-icons:bluesky" },
};

export const Route = createFileRoute("/game/$slug")({
  loader: async ({ params }) => {
    const game = await api.get(apiEndpoints.getGameDetails(params.slug)).then(({ data }) => data.game);
    return { game };
  },
  head: ({ params, loaderData }) => {
    const game = loaderData?.game;
    return {
      meta: [
        ...seo({
          title: game?.name ? game.name : "Game Details",
          description: game?.summary ?? undefined,
          image: ogUrl.media("game", params.slug),
        }),
      ],
      scripts: [
        mediaJsonLd({
          type: "VideoGame",
          name: game?.name,
          description: game?.summary ?? undefined,
          image: game?.coverUrl ?? undefined,
          rating: game?.tgReviewScore ?? undefined,
          extra: {
            applicationCategory: "Game",
            genre: game?.genres?.map((g: { name: string }) => g.name),
            gamePlatform: game?.platforms?.map((p: { name: string }) => p.name),
            datePublished: game?.firstReleaseDate ? new Date(game.firstReleaseDate).toISOString() : undefined,
          },
        }),
      ],
    };
  },
  component: GameDetailsRoute,
  errorComponent: ErrorComponent,
  notFoundComponent: NotFoundComponent,
});

const LAYOUT = {
  H_SPACING: 220,
  V_SPACING: 210,
  MAX_PER_LINE: 5,
  CENTER: { x: 0, y: 0 },
};

type ProgressStatus = "Planning" | "Playing" | "Completed";

interface GameProgress {
  id: string;
  status: string;
  gameId: string;
  userId: string;
}

type RelatedGame = { id: string; name: string; coverUrl: string };

type GameRelations = {
  id: string;
  name: string;
  coverUrl: string;
  parentGame?: RelatedGame | null;
  prequels?: RelatedGame[];
  expandedGames?: RelatedGame[];
  sequels?: RelatedGame[];
  dlcs?: RelatedGame[];
  expansions?: RelatedGame[];
  ports?: RelatedGame[];
  remakes?: RelatedGame[];
  remasters?: RelatedGame[];
  bundles?: RelatedGame[];
};

type FlowNode = { id: string; image: string; name: string; link: string; relationShip: string; x: number; y: number };
type FlowEdge = { id: string; source: string; target: string };

type Relation = { data: RelatedGame; label: string };

const centeredOffset = (total: number, index: number, spacing: number) => (index - (total - 1) / 2) * spacing;

const gridLines = (total: number) => Math.max(1, Math.ceil(total / LAYOUT.MAX_PER_LINE));

const buildRelationsData = (game: GameRelations, currentSlug: string) => {
  const nodes: FlowNode[] = [];
  const edges: FlowEdge[] = [];
  let nodeId = 0;

  const addNode = (name: string, image: string, link: string, relationship: string, x: number, y: number) => {
    const id = String(nodeId++);
    nodes.push({ id, image, name, link, relationShip: relationship, x, y });
    return id;
  };

  const mainId = addNode(game.name, game.coverUrl, `/game/${currentSlug}`, t("library:relationships.now"), 0, 0);

  const leftRelations: Relation[] = [
    ...(game.parentGame?.id ? [{ data: game.parentGame, label: t("library:relationships.parent") }] : []),
    ...(game.prequels?.map((g) => ({ data: g, label: t("library:relationships.prequel") })) ?? []),
  ];

  const rightRelations: Relation[] = [
    ...(game.expandedGames?.map((g) => ({ data: g, label: t("library:relationships.expandedGame") })) ?? []),
    ...(game.sequels?.map((g) => ({ data: g, label: t("library:relationships.sequel") })) ?? []),
    ...(game.dlcs?.map((g) => ({ data: g, label: t("library:relationships.dlc") })) ?? []),
    ...(game.expansions?.map((g) => ({ data: g, label: t("library:relationships.expansion") })) ?? []),
    ...(game.ports?.map((g) => ({ data: g, label: t("library:relationships.port") })) ?? []),
  ];

  const bottomRelations: Relation[] = [
    ...(game.remakes?.map((g) => ({ data: g, label: t("library:relationships.remake") })) ?? []),
    ...(game.remasters?.map((g) => ({ data: g, label: t("library:relationships.remaster") })) ?? []),
  ];

  const topRelations: Relation[] =
    game.bundles?.map((g) => ({ data: g, label: t("library:relationships.bundle") })) ?? [];

  const placeColumn = (relations: Relation[], direction: -1 | 1, prefix: string) => {
    const columns = gridLines(relations.length);
    const rows = Math.ceil(relations.length / columns);

    relations.forEach(({ data, label }, i) => {
      const column = Math.floor(i / rows);
      const row = i % rows;
      const rowsInColumn = Math.min(rows, relations.length - column * rows);
      const id = addNode(
        data.name,
        data.coverUrl,
        `/game/${data.id}`,
        label,
        direction * LAYOUT.H_SPACING * (column + 1),
        centeredOffset(rowsInColumn, row, LAYOUT.V_SPACING),
      );
      edges.push(
        direction === -1
          ? { id: `edge-${prefix}-${i}`, source: id, target: mainId }
          : { id: `edge-${prefix}-${i}`, source: mainId, target: id },
      );
    });

    return rows;
  };

  const leftRows = placeColumn(leftRelations, -1, "left");
  const rightRows = placeColumn(rightRelations, 1, "right");

  const bandOffset = ((Math.max(leftRows, rightRows, 1) - 1) / 2) * LAYOUT.V_SPACING + LAYOUT.V_SPACING;

  const placeRow = (relations: Relation[], direction: -1 | 1, prefix: string) => {
    const rows = gridLines(relations.length);
    const columns = Math.ceil(relations.length / rows);

    relations.forEach(({ data, label }, i) => {
      const row = Math.floor(i / columns);
      const column = i % columns;
      const columnsInRow = Math.min(columns, relations.length - row * columns);
      const id = addNode(
        data.name,
        data.coverUrl,
        `/game/${data.id}`,
        label,
        centeredOffset(columnsInRow, column, LAYOUT.H_SPACING),
        direction * (bandOffset + row * LAYOUT.V_SPACING),
      );
      edges.push(
        direction === 1
          ? { id: `edge-${prefix}-${i}`, source: id, target: mainId }
          : { id: `edge-${prefix}-${i}`, source: mainId, target: id },
      );
    });
  };

  placeRow(bottomRelations, 1, "bottom");
  placeRow(topRelations, -1, "top");

  return { nodes, edges };
};

function GameDetailsRoute() {
  const { slug } = Route.useParams();
  const { game: loaderGame } = Route.useLoaderData();

  const { t, i18n } = useTranslation();
  const [moreOpen, setMoreOpen] = useState(false);

  const { data, isLoading, isError } = useQuery({
    queryKey: ["game", slug],
    queryFn: () => api.get(apiEndpoints.getGameDetails(slug)).then(({ data }) => data.game),
    initialData: loaderGame,
  });
  const game = data;
  const howLongToBeatQuery = useHowLongToBeat(game?.igdbId);

  const rating = game?.tgReviewScore ?? 0;

  const reviewsQuery = useQuery({
    queryKey: ["gameReviews", game?.id],
    queryFn: () => api.get(`${apiEndpoints.gameReview}/?gameId=${game?.id}`).then(({ data }) => data.gameReviews),
    enabled: !!game?.id,
  });

  const screenshotsQuery = useGameScreenshots({ gameId: game?.id });

  const screenshots = useMemo(
    () => screenshotsQuery.data?.pages.flatMap((page) => page.items) ?? [],
    [screenshotsQuery.data],
  );

  const screenshotsTotal = screenshotsQuery.data?.pages[0]?.total ?? 0;

  const screenshotsSentinelRef = useInfiniteScroll(
    screenshotsQuery.fetchNextPage,
    screenshotsQuery.hasNextPage && !screenshotsQuery.isFetchingNextPage,
  );

  const queryClient = useQueryClient();

  const mutation = useMutation({
    mutationFn: () => {
      return api.post(apiEndpoints.refreshGameData, { igdbId: Number(slug) });
    },
    onSuccess: () => {
      return queryClient.invalidateQueries({ queryKey: ["game", slug] });
    },
    onError: (error) => {
      return toast.error(apiErrorMessage(t, error));
    },
  });

  const reviews = reviewsQuery.data;

  const session = useSession();
  const isAuthenticated = !!session?.data?.session;
  const userId = session?.data?.user?.id;
  const [newListName, setNewListName] = useState("");

  const listsQuery = useQuery<ApiTypes.PaginatedResponse<ApiTypes.ListWithPreview>>({
    queryKey: ["gameContainingLists", game?.id],
    queryFn: () =>
      api
        .get<ApiTypes.GetListsContainingItemResponse>(apiEndpoints.getListsContainingItem, {
          params: { type: "Game", gameId: game?.id, itemsPerPage: 50 },
        })
        .then(({ data }) => data.lists),
    enabled: !!game?.id,
  });

  const userListsQuery = useQuery<ApiTypes.List[]>({
    queryKey: ["gameLists", userId],
    queryFn: () =>
      api
        .get<ApiTypes.GetListsByUserIdResponse>(apiEndpoints.getListsByUserId(userId as string), {
          params: { type: "Game", itemsPerPage: 50 },
        })
        .then(({ data }) => data.lists.items),
    enabled: isAuthenticated && !!userId,
  });

  const listStatusQuery = useQuery<string[]>({
    queryKey: ["gameListStatus", game?.id, userId],
    queryFn: () =>
      api
        .get<ApiTypes.GetListStatusResponse>(apiEndpoints.getListStatus, {
          params: { type: "Game", gameId: game?.id },
        })
        .then(({ data }) => data.listIds),
    enabled: isAuthenticated && !!userId && !!game?.id,
  });

  const toggleListMutation = useMutation({
    mutationFn: ({ listId, isMember }: { listId: string; isMember: boolean }) => {
      const body = { type: "Game", listId, userId, gameId: game?.id };
      return isMember
        ? api.delete(apiEndpoints.listItem(listId), { data: body })
        : api.post(apiEndpoints.listItem(listId), body);
    },
    onSuccess: (_data, { isMember }) => {
      if (!isMember) track("list_item_add", { type: "game", id: game?.id });
      queryClient.invalidateQueries({ queryKey: ["gameListStatus", game?.id, userId] });
      queryClient.invalidateQueries({ queryKey: ["gameContainingLists", game?.id] });
    },
    onError: () => toast.error(t("api:INTERNAL_SERVER_ERROR")),
  });

  const createAndAddListMutation = useMutation({
    mutationFn: async (name: string) => {
      await api.post(apiEndpoints.list, { name, userId, type: "Game" });
      const freshLists = await api
        .get<ApiTypes.GetListsByUserIdResponse>(apiEndpoints.getListsByUserId(userId as string), {
          params: { type: "Game", itemsPerPage: 50 },
        })
        .then(({ data }) => data.lists.items);
      const newList = [...freshLists].reverse().find((l) => l.name === name);
      if (!newList) throw new Error("List not found after creation");
      await api.post(apiEndpoints.listItem(newList.id), { type: "Game", listId: newList.id, userId, gameId: game?.id });
    },
    onSuccess: () => {
      track("list_create", { type: "game" });
      track("list_item_add", { type: "game", id: game?.id });
      queryClient.invalidateQueries({ queryKey: ["gameLists", userId] });
      queryClient.invalidateQueries({ queryKey: ["gameListStatus", game?.id, userId] });
      queryClient.invalidateQueries({ queryKey: ["gameContainingLists", game?.id] });
      setNewListName("");
    },
    onError: () => toast.error(t("api:INTERNAL_SERVER_ERROR")),
  });

  const toggleReaction = useToggleReviewReaction("game", userId ?? "");

  const progressQuery = useQuery<GameProgress | null>({
    queryKey: ["gameProgress", game?.id, userId],
    queryFn: () =>
      api
        .get(apiEndpoints.getGameProgress(userId as string, game?.id as string))
        .then(({ data }) => data.gameProgresses.items[0] ?? null),
    enabled: isAuthenticated && !!userId && !!game?.id,
  });

  const currentStatus = progressQuery.data?.status;

  const setProgressMutation = useMutation({
    mutationFn: async (status: ProgressStatus) => {
      const current = progressQuery.data;

      if (current && current.status === status) {
        await api.delete(`${apiEndpoints.gameProgress}/${current.id}`);
        track("progress_delete", { type: "game", id: game?.id });
        return;
      }

      const response = await api.post(apiEndpoints.gameProgress, {
        gameId: game?.id,
        status,
        ...(status === "Playing" && { startedAt: new Date() }),
        ...(status === "Completed" && { completedAt: new Date() }),
      });
      track("progress_save", { type: "game", id: game?.id, status });
      return response;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["gameProgress", game?.id, userId] });
      queryClient.invalidateQueries({ queryKey: ["game", slug] });
    },
    onError: (error) => {
      return toast.error(apiErrorMessage(t, error));
    },
  });

  const favoriteQuery = useQuery<boolean>({
    queryKey: ["gameFavorite", game?.id, userId],
    queryFn: () =>
      api
        .get<ApiTypes.GetFavoriteStatusResponse>(apiEndpoints.getFavoriteStatus, {
          params: { type: "Game", gameId: game?.id },
        })
        .then(({ data }) => data.favorited),
    enabled: isAuthenticated && !!userId && !!game?.id,
  });

  const isFavorited = !!favoriteQuery.data;

  const toggleFavoriteMutation = useMutation({
    mutationFn: () => {
      const body = { type: "Game", gameId: game?.id };

      return isFavorited
        ? api.delete(apiEndpoints.removeFavorite, { data: body })
        : api.post(apiEndpoints.addFavorite, body);
    },
    onSuccess: () => {
      track(isFavorited ? "favorite_remove" : "favorite_add", { target: "game", id: game?.id });
      queryClient.invalidateQueries({ queryKey: ["gameFavorite", game?.id, userId] });
      queryClient.invalidateQueries({ queryKey: ["favorites"] });
    },
    onError: () => {
      queryClient.invalidateQueries({ queryKey: ["gameFavorite", game?.id, userId] });
      return toast.error(t("api:INTERNAL_SERVER_ERROR"));
    },
  });

  if (isLoading || reviewsQuery.isLoading) return <LoadingDetails />;
  if (isError || reviewsQuery.isError || !game) return <ErrorComponent />;

  const coverUrl = game.coverUrl.replace("t_cover_big", "t_original") || "/placeholder/cover.webp";
  const releaseDate = formatLongDate(game.firstReleaseDate, i18n.language);

  const toCompanyEntry = (c: { companyId: number | null; companyName: string }) => ({
    key: `${c.companyId ?? c.companyName}`,
    label: (
      <CompanyLink mediaType="game" id={c.companyId}>
        {c.companyName}
      </CompanyLink>
    ),
  });

  const developers = game.involvedCompanies.filter((c: { developer: boolean }) => c.developer).map(toCompanyEntry);
  const publishers = game.involvedCompanies.filter((c: { publisher: boolean }) => c.publisher).map(toCompanyEntry);
  const platformNames = game.platforms
    .map((p: { name: string }) => p.name)
    .sort((a: string, b: string) => {
      if (a === "PC (Microsoft Windows)") return -1;
      if (b === "PC (Microsoft Windows)") return 1;
      return 0;
    });
  const themes: string[] = game.themes;
  const gameModes = game.gameModes.map((m: { name: string }) => m.name);
  const playerPerspectives = game.playerPerspectives.map((p: { name: string }) => p.name);
  const hasScreenshots = screenshotsTotal > 0;

  const isUnreleased = isMediaUnreleased("game", { status: game.gameStatus });

  const progressButtons = [
    {
      status: "Planning" as const,
      label: t("feed:lists.wanttoplay"),
      icon: "lucide:bookmark",
      hoverBorder: "hover:border-purple-400",
      hoverBg: "hover:bg-purple-400/20",
      iconBg: "bg-linear-to-r from-purple-500/20 to-violet-500/20",
      iconBorder: "border-purple-500/30",
      iconColor: "text-purple-400",
      activeClass: "border-purple-400 bg-purple-400/20",
    },
    {
      status: "Playing" as const,
      label: t("feed:lists.playing"),
      icon: "lucide:gamepad",
      hoverBorder: "hover:border-primary",
      hoverBg: "hover:bg-primary/20",
      iconBg: "bg-linear-to-r from-primary/20 to-secondary/20",
      iconBorder: "border-primary/30",
      iconColor: "text-primary",
      activeClass: "border-primary bg-primary/20",
    },
    {
      status: "Completed" as const,
      label: t("feed:lists.played"),
      icon: "lucide:check-square",
      hoverBorder: "hover:border-chart-3",
      hoverBg: "hover:bg-chart-3/20",
      iconBg: "bg-linear-to-r from-chart-3/20 to-amber-500/20",
      iconBorder: "border-chart-3/30",
      iconColor: "text-chart-3",
      activeClass: "border-chart-3 bg-chart-3/20",
    },
  ].filter((button) => !isUnreleased || button.status === "Planning");

  const sidebar = (
    <>
      <div className="mb-2 w-full h-auto mx-auto shadow-xl rounded-lg overflow-hidden">
        <img src={coverUrl} alt="Capa do jogo" className="w-full h-auto object-cover" />
      </div>
      {isAuthenticated && (
        <>
          <QuickStatusButtons
            buttons={progressButtons.map((button) => ({
              label: button.label,
              icon: button.icon,
              hoverBorder: button.hoverBorder,
              hoverBg: button.hoverBg,
              iconBg: button.iconBg,
              iconBorder: button.iconBorder,
              iconColor: button.iconColor,
              activeClass: button.activeClass,
              isActive: currentStatus === button.status,
              disabled: setProgressMutation.isPending,
              onClick: () => setProgressMutation.mutate(button.status),
            }))}
          />
          <MoreOptionsDialog
            title={game.name}
            coverUrl={coverUrl}
            rating={rating}
            subtitle={releaseDate}
            description={game.summary}
            triggerLabel={t("library:moreOptions")}
            status={currentStatus}
            open={moreOpen}
            onOpenChange={setMoreOpen}
            isFavorited={isFavorited}
            onToggleFavorite={() => toggleFavoriteMutation.mutate()}
            favoriteDisabled={toggleFavoriteMutation.isPending || favoriteQuery.isFetching}
          >
            <GameModal
              gameId={game.id}
              platforms={game.platforms}
              releaseDate={game.firstReleaseDate}
              unreleased={isUnreleased}
              onClose={() => setMoreOpen(false)}
            />
          </MoreOptionsDialog>
        </>
      )}

      <div className="border-t border-border" />

      <Grid className="gap-4" minColSize={"128px"}>
        {game.gameStatus && (
          <div className="bg-muted/50 p-4 rounded-lg border border-border">
            <p className="text-sm text-muted-foreground">{t("common:status")}</p>
            <p className="font-semibold text-card-foreground">{game.gameStatus}</p>
          </div>
        )}
        {releaseDate && (
          <div className="bg-muted/50 p-4 rounded-lg border border-border">
            <p className="text-sm text-muted-foreground">{t("common:releaseDate")}</p>
            <p className="font-semibold text-card-foreground">{releaseDate}</p>
          </div>
        )}
      </Grid>
      <ProtonDbPanel
        steamAppId={game.steamAppId ?? null}
        protonDbTier={game.protonDbTier ?? null}
        protonDbScore={game.protonDbScore ?? null}
        steamDeckCategory={game.steamDeckCategory ?? null}
      />
      {isAuthenticated && (
        <RefreshData
          isPending={mutation.isPending}
          lastRefreshedAt={game.lastRefreshedAt}
          sourceURL={`https://www.igdb.com/games/${game.slug}`}
          onSubmit={() => mutation.mutate()}
        />
      )}
      <div className="flex flex-wrap gap-3 items-center justify-center">
        {game.websites?.map((website: { name: string; url: string }, idx: number) => {
          const iconData = websiteIconMap[website.name];
          if (!iconData) return null;
          return (
            <a key={idx} href={website.url} target="_blank" rel="noopener noreferrer" className="hover:text-foreground">
              <Icon icon={iconData.icon} />
            </a>
          );
        })}
      </div>
    </>
  );

  return (
    <>
      <DetailsPageLayout sidebar={sidebar} belowSidebar={<HowLongToBeatPanel data={howLongToBeatQuery.data} />}>
        <h1 className="text-3xl lg:text-4xl font-bold text-card-foreground bg-linear-to-r from-card-foreground to-muted-foreground bg-clip-text">
          {game.name}
        </h1>
        {game?.franchises[0]?.name && (
          <div className="flex items-center space-x-2">
            <Icon icon={"lucide:box"} className="size-5 text-muted-foreground" />
            <Link
              to={"/game/franchises/$slug"}
              params={{ slug: game?.franchises[0]?.slug }}
              className="text-xl text-muted-foreground"
            >
              {game?.franchises[0]?.name}
            </Link>
          </div>
        )}

        <div className="flex flex-wrap items-center gap-6 border-b border-border">
          <div className="flex items-center mb-3 space-x-1">
            <StarRating value={rating} className="mr-1" />
            <span className="font-semibold text-card-foreground">{rating}</span>
            <span className="text-muted-foreground">({t("common:reviewCount", { count: reviews?.total ?? 0 })})</span>
          </div>
        </div>
        <Tabs defaultValue="info">
          <div className="flex items-center justify-between gap-3 mb-2">
            <TabsList className="w-full max-sm:overflow-x-auto items-center justify-start">
              <TabsTrigger value="info">{t("library:info")}</TabsTrigger>
              <TabsTrigger value="lists">
                {t("common:lists")} ({listsQuery.data?.total ?? 0})
              </TabsTrigger>
              {hasScreenshots && (
                <TabsTrigger value="screenshots">
                  {t("common:screenshots")} ({screenshotsTotal})
                </TabsTrigger>
              )}
            </TabsList>
          </div>
          <TabsContent value="info" className={"space-y-5"}>
            <div className={"space-y-3"}>
              <p className="text-muted-foreground leading-relaxed">{game.summary}</p>
              <h3 className="font-semibold text-card-foreground text-lg">{t("library:genres")}</h3>
              <GenrePills
                genres={game.genres.map((g: { name: string }) => g.name)}
                type="game"
                getLabel={(g) => getGenreLabel(t, g)}
              />
            </div>

            <div>
              <h3 className="font-semibold text-card-foreground text-lg mb-4">{t("library:gameCharacteristics")}</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
                {developers.length > 0 && (
                  <DetailsCard
                    title={t("library:developers")}
                    icon={<Icon icon={"lucide:code"} className="size-5 text-muted-foreground" />}
                    description={<ListWithMore items={developers} />}
                  />
                )}
                {publishers.length > 0 && (
                  <DetailsCard
                    title={t("library:publishers")}
                    icon={<Icon icon={"lucide:building-2"} className="size-5 text-muted-foreground" />}
                    description={<ListWithMore items={publishers} />}
                  />
                )}
                {platformNames.length > 0 && (
                  <DetailsCard
                    title={t("library:platforms")}
                    icon={<Icon icon={"lucide:computer"} className="size-5 text-muted-foreground" />}
                    description={<ListWithMore items={platformNames} />}
                  />
                )}
                {themes.length > 0 && (
                  <DetailsCard
                    title={t("library:themes")}
                    icon={<Icon icon={"lucide:tree-deciduous"} className="size-5 text-muted-foreground" />}
                    description={<ListWithMore items={themes} />}
                  />
                )}
                {gameModes.length > 0 && (
                  <DetailsCard
                    title={t("library:gameModes")}
                    icon={<Icon icon={"lucide:ethernet-port"} className="size-5 text-muted-foreground" />}
                    description={<ListWithMore items={gameModes} />}
                  />
                )}
                {playerPerspectives.length > 0 && (
                  <DetailsCard
                    title={t("library:playerPerspectives")}
                    icon={<Icon icon={"lucide:cctv"} className="size-5 text-muted-foreground" />}
                    description={<ListWithMore items={playerPerspectives} />}
                  />
                )}
                {game.gameEngines.length > 0 && (
                  <DetailsCard
                    title={t("library:gameEngine")}
                    icon={<Icon icon={"lucide:bug"} className="size-5 text-muted-foreground" />}
                    description={game.gameEngines.map((e: { name: string }) => e.name).join(", ")}
                  />
                )}
              </div>
            </div>

            {(() => {
              const { nodes, edges } = buildRelationsData(game, slug);
              if (edges.length === 0) return null;
              return (
                <div>
                  <h3 className="font-semibold text-card-foreground text-lg mb-4">{t("library:relations")}</h3>
                  <Relations nodes={nodes} edges={edges} />
                </div>
              );
            })()}

            <div>
              <h3 className="font-semibold text-card-foreground text-lg mb-4">{t("library:communityStatistics")}</h3>
              <CommunityStats
                stats={[
                  {
                    label: t("feed:lists.wanttoplay"),
                    icon: "lucide:bookmark",
                    iconClass: "text-purple-400",
                    value: `${game.progressStats?.planToPlay?.percentage ?? 0}%`,
                    sub: t("common:userCount", { count: game.progressStats?.planToPlay?.count ?? 0 }),
                  },
                  {
                    label: t("feed:lists.playing"),
                    icon: "lucide:gamepad",
                    iconClass: "text-chart-1",
                    value: `${game.progressStats?.playing?.percentage ?? 0}%`,
                    sub: t("common:userCount", { count: game.progressStats?.playing?.count ?? 0 }),
                  },
                  {
                    label: t("feed:lists.played"),
                    icon: "lucide:check-circle",
                    iconClass: "text-secondary",
                    value: `${game.progressStats?.completed?.percentage ?? 0}%`,
                    sub: t("common:userCount", { count: game.progressStats?.completed?.count ?? 0 }),
                  },
                  {
                    label: t("feed:lists.dropped"),
                    icon: "lucide:x-circle",
                    iconClass: "text-destructive",
                    value: `${game.progressStats?.dropped?.percentage ?? 0}%`,
                    sub: t("common:userCount", { count: game.progressStats?.dropped?.count ?? 0 }),
                  },
                ]}
              />
            </div>
            <Carousel className="w-full" opts={{ loop: true, align: "center" }}>
              <CarouselContent>
                {game.videos.map((video: { checksum: string; videoId: string; name: string }) => (
                  <CarouselItem key={video.checksum}>
                    <div className="relative w-full overflow-hidden pt-[56.25%]">
                      <iframe
                        src={video.videoId}
                        referrerPolicy="strict-origin-when-cross-origin"
                        allowFullScreen
                        className="w-full inset-0 absolute h-full"
                        sandbox="allow-scripts allow-same-origin allow-presentation allow-popups"
                        title={video.name}
                      />
                    </div>
                  </CarouselItem>
                ))}
                {game.screenshots.map((screenshot: { checksum: string; imageId: string }) => (
                  <CarouselItem key={screenshot.checksum}>
                    <div className="relative w-full overflow-hidden pt-[56.25%]">
                      <div
                        className="absolute inset-0 bg-cover bg-center blur-xl scale-110"
                        style={{ backgroundImage: `url(${screenshot.imageId})` }}
                        aria-hidden="true"
                      />
                      <ImageZoom className="absolute inset-0">
                        <Image
                          src={screenshot.imageId}
                          width={1920}
                          height={1080}
                          alt="Screenshot"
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
                      aria-label={t("feed:newList")}
                    />
                    <Button
                      size="icon"
                      className="size-7 shrink-0"
                      disabled={!newListName.trim() || createAndAddListMutation.isPending}
                      onClick={() => createAndAddListMutation.mutate(newListName.trim())}
                      aria-label={t("feed:newList")}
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
          {hasScreenshots && (
            <TabsContent value="screenshots" className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {screenshots.map((screenshot) => (
                  <UserScreenshot key={screenshot.id} screenshot={screenshot} />
                ))}

                {screenshotsQuery.isFetchingNextPage &&
                  Array.from({ length: 3 }).map((_, index) => (
                    <Skeleton key={index} className="aspect-video w-full rounded-lg" />
                  ))}
              </div>

              <div ref={screenshotsSentinelRef} className="h-px" />
            </TabsContent>
          )}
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
        {(reviews?.items?.length ?? 0) === 0 ? (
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
            {reviews.items.map((review: ApiTypes.Review) => (
              <ReviewItem
                key={review.id}
                user={review.user}
                reviewText={review.summary ?? ""}
                notes={review.notes}
                date={new Date(review.createdAt)}
                criteries={{
                  all: Number(review.overall),
                  graphics: review.graphics != null ? Number(review.graphics) : undefined,
                  soundtrack: review.sound != null ? Number(review.sound) : undefined,
                  story: review.story != null ? Number(review.story) : undefined,
                  gameplay: review.gameplay != null ? Number(review.gameplay) : undefined,
                }}
                reviewId={review.id}
                reactions={review.reactions}
                onReact={(emoji, currentReaction) =>
                  toggleReaction.mutate(
                    { reviewId: review.id, currentReaction, emoji },
                    { onSuccess: () => queryClient.invalidateQueries({ queryKey: ["gameReviews", game.id] }) },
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

function UserScreenshot({ screenshot }: { screenshot: ApiTypes.GameScreenshot }) {
  const [revealed, setRevealed] = useState(!screenshot.isSpoiler);
  const [playing, setPlaying] = useState(false);

  const video = screenshot.type === "Video" ? parseVideoUrl(screenshot.url) : null;
  const thumbnail = video ? videoThumbnailUrl(video) : null;

  if (!revealed) {
    return (
      <button
        type="button"
        className="relative rounded-lg overflow-hidden"
        onClick={() => setRevealed(true)}
        aria-label={t("comments:spoilerReveal")}
      >
        {video ? (
          <div className="flex aspect-video w-full items-center justify-center bg-neutral-950">
            {thumbnail && <img src={thumbnail} alt="" className="size-full object-cover blur-xl" />}
          </div>
        ) : (
          <img src={screenshot.url} alt="" className="blur-xl" />
        )}
        <span className="absolute inset-0 flex items-center justify-center gap-2 text-sm font-medium text-white bg-black/40">
          <Icon icon="lucide:eye-off" className="size-4" />
          {t("comments:spoilerReveal")}
        </span>
      </button>
    );
  }

  return (
    <figure>
      {video ? (
        playing ? (
          <iframe
            src={videoEmbedUrl(video)}
            referrerPolicy="strict-origin-when-cross-origin"
            title={screenshot.description ?? video.url}
            className="aspect-video w-full rounded-lg"
            allow="autoplay; fullscreen; picture-in-picture; encrypted-media"
            allowFullScreen
          />
        ) : (
          <button
            type="button"
            className="relative flex aspect-video w-full items-center justify-center overflow-hidden rounded-lg bg-neutral-950"
            onClick={() => setPlaying(true)}
            aria-label={screenshot.description ?? video.url}
          >
            {thumbnail && <img src={thumbnail} alt="" className="size-full object-cover" />}
            <span className="absolute inset-0 flex items-center justify-center">
              <Icon icon={videoProviderIcon(video.provider)} className="size-12 text-white/70" />
            </span>
          </button>
        )
      ) : (
        <ImageZoom>
          <img src={screenshot.url} alt={screenshot.description ?? ""} />
        </ImageZoom>
      )}
      {screenshot.description && (
        <figcaption className="text-sm text-muted-foreground mt-1">{screenshot.description}</figcaption>
      )}
    </figure>
  );
}
