import { Icon } from "@iconify/react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { createColumnHelper, FlexRender, tableFeatures, useTable } from "@tanstack/react-table";
import { format } from "date-fns";
import { parseAsInteger, parseAsStringLiteral, useQueryState } from "nuqs";
import { useEffect, useMemo } from "react";
import { useTranslation } from "react-i18next";
import { AdminUserAvatar } from "@/components/pages/admin/admin-user-avatar";
import { SearchInput } from "@/components/shared/search-input";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Empty, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useAdminUsers } from "@/hooks/admin";
import type { ApiTypes } from "@/lib/api";
import { formatRelativeTime } from "@/lib/utils/date";
import { seo } from "@/lib/utils/seo";
import { useDebounce } from "@/lib/utils/useDebounce";

const ROLES = ["User", "Moderator", "Administrator"] as const;
const TIERS = ["Tracker", "Archivist", "ArchiveMaster"] as const;
const SORTS = ["lastActive", "createdAt", "logins"] as const;
const ALL = "all";

const ROLE_VARIANTS: Record<ApiTypes.UserRole, "default" | "secondary" | "outline"> = {
  Administrator: "default",
  Moderator: "secondary",
  User: "outline",
};

const features = tableFeatures({});
const columnHelper = createColumnHelper<typeof features, ApiTypes.AdminUser>();

export const Route = createFileRoute("/_authenticated/admin/users/")({
  head: () => ({
    meta: [...seo({ title: "Admin - Users" })],
  }),
  component: AdminUsersRoute,
});

function AdminUsersRoute() {
  const { t, i18n } = useTranslation();

  const [search, setSearch] = useQueryState("q", { defaultValue: "" });
  const [role, setRole] = useQueryState("role", parseAsStringLiteral(ROLES));
  const [tier, setTier] = useQueryState("tier", parseAsStringLiteral(TIERS));
  const [sort, setSort] = useQueryState("sort", parseAsStringLiteral(SORTS).withDefault("lastActive"));
  const [page, setPage] = useQueryState("page", parseAsInteger.withDefault(1));

  const debouncedSearch = useDebounce(search.trim(), 300);

  const { data, isLoading, isPlaceholderData } = useAdminUsers({
    q: debouncedSearch,
    role: role ?? undefined,
    tier: tier ?? undefined,
    sort,
    page,
  });

  const users = data?.items ?? [];
  const total = data?.total;
  const pages = data?.pages ?? 1;

  useEffect(() => {
    if (data && !isPlaceholderData && page > 1 && page > data.pages) {
      setPage(null);
    }
  }, [data, isPlaceholderData, page, setPage]);

  const columns = useMemo(
    () =>
      columnHelper.columns([
        columnHelper.display({
          id: "user",
          header: () => t("admin:user"),
          cell: (info) => {
            const user = info.row.original;

            return (
              <Link
                to="/admin/users/$userId"
                params={{ userId: user.id }}
                className="flex min-w-48 items-center gap-3 hover:underline"
              >
                <AdminUserAvatar user={user} />
                <div className="flex min-w-0 flex-col">
                  <span className="truncate font-medium">{user.name}</span>
                  {user.username && <span className="truncate text-xs text-muted-foreground">@{user.username}</span>}
                </div>
              </Link>
            );
          },
        }),
        columnHelper.display({
          id: "email",
          header: () => t("auth:email"),
          cell: (info) => <span className="text-sm text-muted-foreground">{info.row.original.email}</span>,
        }),
        columnHelper.display({
          id: "role",
          header: () => t("library:role"),
          cell: (info) => (
            <Badge variant={ROLE_VARIANTS[info.row.original.role]}>{t(`admin:roles.${info.row.original.role}`)}</Badge>
          ),
        }),
        columnHelper.display({
          id: "tier",
          header: () => t("pages:billing.subscription.plan"),
          cell: (info) =>
            info.row.original.tier ? (
              <Badge variant="outline">{t(`common:tiers.${info.row.original.tier}`)}</Badge>
            ) : (
              <span className="text-sm text-muted-foreground">{t("library:watchProviders.free")}</span>
            ),
        }),
        columnHelper.display({
          id: "recentLogins",
          header: () => t("admin:recentLogins"),
          cell: (info) => <span className="tabular-nums">{info.row.original.recentLogins}</span>,
        }),
        columnHelper.display({
          id: "lastActiveAt",
          header: () => t("admin:lastActive"),
          cell: (info) => (
            <span className="text-sm" title={format(new Date(info.row.original.lastActiveAt), "dd/MM/yyyy HH:mm")}>
              {formatRelativeTime(info.row.original.lastActiveAt, i18n.language)}
            </span>
          ),
        }),
        columnHelper.display({
          id: "createdAt",
          header: () => t("common:joinedAt"),
          cell: (info) => (
            <span className="text-sm">{format(new Date(info.row.original.createdAt), "dd/MM/yyyy")}</span>
          ),
        }),
      ]),
    [t, i18n.language],
  );

  const table = useTable({ features, columns, data: users });

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Icon icon="lucide:users" className="size-5" />
          {t("admin:users")}
          {total !== undefined && <Badge variant="secondary">{total.toLocaleString()}</Badge>}
        </CardTitle>
      </CardHeader>

      <CardContent className="flex flex-col gap-4">
        <div className="flex flex-wrap gap-3">
          <SearchInput
            value={search}
            onChange={(value) => {
              setSearch(value || null);
              setPage(null);
            }}
            placeholder={t("admin:usersSearchPlaceholder")}
            className="min-w-64 flex-1"
          />

          <Select
            value={role ?? ALL}
            onValueChange={(value) => {
              setRole(value === ALL ? null : (value as never));
              setPage(null);
            }}
          >
            <SelectTrigger className="w-40" aria-label={t("library:role")}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL}>{t("common:all")}</SelectItem>
              {ROLES.map((item) => (
                <SelectItem key={item} value={item}>
                  {t(`admin:roles.${item}`)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select
            value={tier ?? ALL}
            onValueChange={(value) => {
              setTier(value === ALL ? null : (value as never));
              setPage(null);
            }}
          >
            <SelectTrigger className="w-40" aria-label={t("pages:billing.subscription.plan")}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL}>{t("common:all")}</SelectItem>
              {TIERS.map((item) => (
                <SelectItem key={item} value={item}>
                  {t(`common:tiers.${item}`)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select
            value={sort}
            onValueChange={(value) => {
              setSort(value as (typeof SORTS)[number]);
              setPage(null);
            }}
          >
            <SelectTrigger className="w-44" aria-label={t("library:sortBy")}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {SORTS.map((item) => (
                <SelectItem key={item} value={item}>
                  {t(`admin:sorts.${item}`)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {isLoading ? (
          <div className="flex flex-col gap-3">
            {Array.from({ length: 6 }).map((_, index) => (
              <Skeleton key={index} className="h-12 w-full" />
            ))}
          </div>
        ) : users.length === 0 ? (
          <Empty className="border-0">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <Icon icon="lucide:users" />
              </EmptyMedia>
              <EmptyTitle>{t("admin:noUsers")}</EmptyTitle>
            </EmptyHeader>
          </Empty>
        ) : (
          <Table className={isPlaceholderData ? "opacity-60 transition-opacity" : "transition-opacity"}>
            <TableHeader>
              {table.getHeaderGroups().map((headerGroup) => (
                <TableRow key={headerGroup.id}>
                  {headerGroup.headers.map((header) => (
                    <TableHead key={header.id}>
                      {header.isPlaceholder ? null : <FlexRender header={header} />}
                    </TableHead>
                  ))}
                </TableRow>
              ))}
            </TableHeader>
            <TableBody>
              {table.getRowModel().rows.map((row) => (
                <TableRow key={row.id}>
                  {row.getAllCells().map((cell) => (
                    <TableCell key={cell.id}>
                      <FlexRender cell={cell} />
                    </TableCell>
                  ))}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}

        {pages > 1 && (
          <div className="flex items-center justify-between gap-3">
            <span className="text-sm text-muted-foreground">{t("common:pageOf", { page, pages })}</span>
            <div className="flex gap-2">
              <Button
                variant="outline"
                size="sm"
                disabled={page <= 1 || isPlaceholderData}
                onClick={() => setPage(page - 1 <= 1 ? null : page - 1)}
              >
                <Icon icon="lucide:chevron-left" />
                {t("common:previous")}
              </Button>
              <Button
                variant="outline"
                size="sm"
                disabled={page >= pages || isPlaceholderData}
                onClick={() => setPage(page + 1)}
              >
                {t("common:next")}
                <Icon icon="lucide:chevron-right" />
              </Button>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
