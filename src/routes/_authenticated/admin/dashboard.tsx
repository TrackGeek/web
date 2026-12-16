import { Icon } from "@iconify/react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { format, parseISO } from "date-fns";
import { parseAsStringLiteral, useQueryState } from "nuqs";
import { useMemo } from "react";
import { useTranslation } from "react-i18next";
import { Area, AreaChart, Bar, BarChart, CartesianGrid, XAxis, YAxis } from "recharts";
import { AdminUserAvatar } from "@/components/pages/admin/admin-user-avatar";
import { ConnectedUsersCard } from "@/components/pages/admin/connected-users-card";
import { percentChange, useLoginMethodLabel } from "@/components/pages/admin/login-utils";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  type ChartConfig,
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
  ChartTooltipContent,
} from "@/components/ui/chart";
import { Empty, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { Skeleton } from "@/components/ui/skeleton";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { useAdminUserStats } from "@/hooks/admin";
import type { ApiTypes } from "@/lib/api";
import { cn } from "@/lib/utils";
import { formatRelativeTime } from "@/lib/utils/date";
import { seo } from "@/lib/utils/seo";

const RANGES = ["7d", "30d", "90d"] as const;
const RANGE_DAYS: Record<ApiTypes.AdminStatsRange, number> = { "7d": 7, "30d": 30, "90d": 90 };

const TOTALS: { key: keyof ApiTypes.AdminUserStats["totals"]; icon: string }[] = [
  { key: "logins", icon: "lucide:log-in" },
  { key: "uniqueUsers", icon: "lucide:user-check" },
  { key: "newUsers", icon: "lucide:user-plus" },
  { key: "activeUsers", icon: "lucide:activity" },
];

export const Route = createFileRoute("/_authenticated/admin/dashboard")({
  head: () => ({
    meta: [...seo({ title: "Admin - Dashboard" })],
  }),
  component: AdminDashboardRoute,
});

function AdminDashboardRoute() {
  const { t } = useTranslation();

  const [range, setRange] = useQueryState("range", parseAsStringLiteral(RANGES).withDefault("30d"));

  const { data: stats, isLoading, isPlaceholderData } = useAdminUserStats(range);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="flex items-center gap-2 text-lg font-semibold">
          <Icon icon="lucide:chart-no-axes-combined" className="size-5" />
          {t("admin:dashboard")}
        </h2>

        <ToggleGroup
          type="single"
          variant="outline"
          size="sm"
          value={range}
          onValueChange={(value) => value && setRange(value as ApiTypes.AdminStatsRange)}
        >
          {RANGES.map((item) => (
            <ToggleGroupItem key={item} value={item} className="px-3">
              {t("admin:lastDays", { count: RANGE_DAYS[item] })}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
      </div>

      <ConnectedUsersCard />

      {isLoading || !stats ? (
        <DashboardSkeleton />
      ) : (
        <div className={cn("flex flex-col gap-4 transition-opacity", isPlaceholderData && "opacity-60")}>
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            {TOTALS.map(({ key, icon }) => (
              <StatCard key={key} label={t(`admin:stats.${key}`)} icon={icon} total={stats.totals[key]} />
            ))}
          </div>

          <LoginsPerDayChart data={stats.loginsPerDay} />

          <div className="grid gap-4 lg:grid-cols-2">
            <LoginsByMethodChart data={stats.byMethod} />
            <LoginsByHourChart data={stats.byHour} />
          </div>

          <TopUsersCard users={stats.topUsers} />
        </div>
      )}
    </div>
  );
}

function DashboardSkeleton() {
  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, index) => (
          <Skeleton key={index} className="h-28 w-full rounded-xl" />
        ))}
      </div>
      <Skeleton className="h-80 w-full rounded-xl" />
      <div className="grid gap-4 lg:grid-cols-2">
        <Skeleton className="h-72 w-full rounded-xl" />
        <Skeleton className="h-72 w-full rounded-xl" />
      </div>
    </div>
  );
}

const percentFormatter = new Intl.NumberFormat(undefined, {
  style: "percent",
  maximumFractionDigits: 0,
  signDisplay: "exceptZero",
});

function StatCard({ label, icon, total }: { label: string; icon: string; total: ApiTypes.AdminStatTotal }) {
  const { t, i18n } = useTranslation();

  const change = percentChange(total.value, total.previous);

  return (
    <Card className="gap-3 py-5">
      <CardHeader className="px-5">
        <CardDescription className="flex items-center gap-2">
          <Icon icon={icon} className="size-4" />
          {label}
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-1 px-5">
        <span className="text-2xl font-bold tabular-nums">{total.value.toLocaleString(i18n.language)}</span>
        {change !== null && (
          <span
            className={cn(
              "flex items-center gap-1 text-xs",
              change > 0 && "text-emerald-600 dark:text-emerald-400",
              change < 0 && "text-destructive",
              change === 0 && "text-muted-foreground",
            )}
          >
            <Icon
              icon={change > 0 ? "lucide:trending-up" : change < 0 ? "lucide:trending-down" : "lucide:minus"}
              className="size-3.5"
            />
            {percentFormatter.format(change)}
            <span className="text-muted-foreground">{t("admin:stats.vsPrevious")}</span>
          </span>
        )}
      </CardContent>
    </Card>
  );
}

function ChartEmpty() {
  const { t } = useTranslation();

  return (
    <Empty className="border-0">
      <EmptyHeader>
        <EmptyMedia variant="icon">
          <Icon icon="lucide:chart-no-axes-column" />
        </EmptyMedia>
        <EmptyTitle>{t("admin:stats.noData")}</EmptyTitle>
      </EmptyHeader>
    </Empty>
  );
}

function LoginsPerDayChart({ data }: { data: ApiTypes.AdminUserStats["loginsPerDay"] }) {
  const { t } = useTranslation();

  const config = useMemo(
    () =>
      ({
        logins: { label: t("admin:stats.logins"), color: "var(--chart-1)" },
        uniqueUsers: { label: t("admin:stats.uniqueUsers"), color: "var(--chart-2)" },
      }) satisfies ChartConfig,
    [t],
  );

  const hasData = data.some((day) => day.logins > 0);

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t("admin:stats.loginsPerDay")}</CardTitle>
      </CardHeader>
      <CardContent>
        {hasData ? (
          <ChartContainer config={config} className="aspect-auto h-72 w-full">
            <AreaChart data={data} margin={{ left: -16, right: 8 }}>
              <defs>
                {Object.keys(config).map((key) => (
                  <linearGradient key={key} id={`fill-${key}`} x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor={`var(--color-${key})`} stopOpacity={0.6} />
                    <stop offset="95%" stopColor={`var(--color-${key})`} stopOpacity={0.05} />
                  </linearGradient>
                ))}
              </defs>
              <CartesianGrid vertical={false} />
              <XAxis
                dataKey="date"
                tickLine={false}
                axisLine={false}
                tickMargin={8}
                minTickGap={24}
                tickFormatter={(value: string) => format(parseISO(value), "dd/MM")}
              />
              <YAxis tickLine={false} axisLine={false} allowDecimals={false} width={48} />
              <ChartTooltip
                content={
                  <ChartTooltipContent
                    indicator="dot"
                    labelFormatter={(value) => format(parseISO(String(value)), "dd/MM/yyyy")}
                  />
                }
              />
              <Area
                dataKey="logins"
                type="monotone"
                stroke="var(--color-logins)"
                fill="url(#fill-logins)"
                strokeWidth={2}
              />
              <Area
                dataKey="uniqueUsers"
                type="monotone"
                stroke="var(--color-uniqueUsers)"
                fill="url(#fill-uniqueUsers)"
                strokeWidth={2}
              />
              <ChartLegend content={<ChartLegendContent />} />
            </AreaChart>
          </ChartContainer>
        ) : (
          <ChartEmpty />
        )}
      </CardContent>
    </Card>
  );
}

function LoginsByMethodChart({ data }: { data: ApiTypes.AdminUserStats["byMethod"] }) {
  const { t } = useTranslation();
  const getMethodLabel = useLoginMethodLabel();

  const config = { logins: { label: t("admin:stats.logins"), color: "var(--chart-1)" } } satisfies ChartConfig;

  const rows = useMemo(
    () => data.map((row) => ({ ...row, label: getMethodLabel(row.method) })),
    [data, getMethodLabel],
  );

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t("admin:stats.byMethod")}</CardTitle>
      </CardHeader>
      <CardContent>
        {rows.length > 0 ? (
          <ChartContainer config={config} className="aspect-auto w-full" style={{ height: 48 + rows.length * 36 }}>
            <BarChart data={rows} layout="vertical" margin={{ left: 8, right: 16 }}>
              <CartesianGrid horizontal={false} />
              <XAxis type="number" tickLine={false} axisLine={false} allowDecimals={false} />
              <YAxis type="category" dataKey="label" tickLine={false} axisLine={false} width={130} interval={0} />
              <ChartTooltip cursor={false} content={<ChartTooltipContent hideLabel={false} />} />
              <Bar dataKey="logins" fill="var(--color-logins)" radius={4} />
            </BarChart>
          </ChartContainer>
        ) : (
          <ChartEmpty />
        )}
      </CardContent>
    </Card>
  );
}

function LoginsByHourChart({ data }: { data: ApiTypes.AdminUserStats["byHour"] }) {
  const { t } = useTranslation();

  const config = { logins: { label: t("admin:stats.logins"), color: "var(--chart-2)" } } satisfies ChartConfig;

  const rows = useMemo(() => data.map((row) => ({ ...row, label: `${String(row.hour).padStart(2, "0")}h` })), [data]);

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t("admin:stats.byHour")}</CardTitle>
      </CardHeader>
      <CardContent>
        {data.some((row) => row.logins > 0) ? (
          <ChartContainer config={config} className="aspect-auto h-64 w-full">
            <BarChart data={rows} margin={{ left: -16, right: 8 }}>
              <CartesianGrid vertical={false} />
              <XAxis dataKey="label" tickLine={false} axisLine={false} tickMargin={8} interval={2} />
              <YAxis tickLine={false} axisLine={false} allowDecimals={false} width={48} />
              <ChartTooltip cursor={false} content={<ChartTooltipContent />} />
              <Bar dataKey="logins" fill="var(--color-logins)" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ChartContainer>
        ) : (
          <ChartEmpty />
        )}
      </CardContent>
    </Card>
  );
}

function TopUsersCard({ users }: { users: ApiTypes.AdminTopUser[] }) {
  const { t, i18n } = useTranslation();

  const max = users[0]?.logins ?? 0;

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Icon icon="lucide:trophy" className="size-5" />
          {t("admin:stats.topUsers")}
        </CardTitle>
      </CardHeader>
      <CardContent>
        {users.length === 0 ? (
          <ChartEmpty />
        ) : (
          <ol className="flex flex-col gap-1">
            {users.map((user, index) => (
              <li key={user.id}>
                <Link
                  to="/admin/users/$userId"
                  params={{ userId: user.id }}
                  className="flex items-center gap-3 rounded-lg px-2 py-2 transition-colors hover:bg-muted"
                >
                  <span className="w-5 text-right text-sm font-semibold tabular-nums text-muted-foreground">
                    {index + 1}
                  </span>
                  <AdminUserAvatar user={user} size={36} />
                  <div className="flex min-w-0 flex-1 flex-col gap-1">
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="truncate font-medium">
                        {user.name}
                        {user.username && (
                          <span className="ml-2 text-sm font-normal text-muted-foreground">@{user.username}</span>
                        )}
                      </span>
                      <span className="shrink-0 text-sm font-semibold tabular-nums">
                        {t("admin:stats.loginCount", { count: user.logins })}
                      </span>
                    </div>
                    <div className="flex items-center gap-3">
                      <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted">
                        <div
                          className="h-full rounded-full bg-(--chart-1)"
                          style={{ width: `${max ? (user.logins / max) * 100 : 0}%` }}
                        />
                      </div>
                      {user.lastLoginAt && (
                        <span className="shrink-0 text-xs text-muted-foreground">
                          {formatRelativeTime(user.lastLoginAt, i18n.language)}
                        </span>
                      )}
                    </div>
                  </div>
                </Link>
              </li>
            ))}
          </ol>
        )}
      </CardContent>
    </Card>
  );
}
