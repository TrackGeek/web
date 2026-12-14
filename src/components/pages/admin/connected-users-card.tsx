import { Icon } from "@iconify/react";
import { Link } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { AdminUserAvatar } from "@/components/pages/admin/admin-user-avatar";
import { PresenceDot } from "@/components/shared/presence/presence-dot";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { useAdminPresence } from "@/hooks/admin";
import type { ApiTypes } from "@/lib/api";

export function ConnectedUsersCard() {
  const { t } = useTranslation();

  const { data: presence, isError } = useAdminPresence();

  return (
    <Card>
      <CardHeader className="flex flex-wrap items-center justify-between gap-3">
        <CardTitle className="flex items-center gap-2">
          <Icon icon="lucide:radio" className="size-5" />
          {t("admin:presence.title")}
        </CardTitle>

        {presence && (
          <div className="flex items-center gap-4 text-sm tabular-nums">
            <span className="flex items-center gap-2 font-semibold">
              <span aria-hidden className="size-2 rounded-full bg-emerald-500" />
              {t("admin:presence.onlineCount", { count: presence.totals.online })}
            </span>
            <span className="flex items-center gap-2 text-muted-foreground">
              <span aria-hidden className="size-2 rounded-full bg-amber-500" />
              {t("admin:presence.awayCount", { count: presence.totals.away })}
            </span>
          </div>
        )}
      </CardHeader>
      <CardContent>
        {presence ? (
          <ConnectedUsers presence={presence} />
        ) : isError ? (
          <p className="text-sm text-muted-foreground">{t("admin:presence.error")}</p>
        ) : (
          <Skeleton className="h-12 w-full" />
        )}
      </CardContent>
    </Card>
  );
}

function ConnectedUsers({ presence: { totals, users } }: { presence: ApiTypes.AdminPresence }) {
  const { t } = useTranslation();

  const connected = totals.online + totals.away;
  const remaining = connected - totals.hidden - users.length;

  if (connected === 0) return <p className="text-sm text-muted-foreground">{t("admin:presence.empty")}</p>;

  return (
    <div className="flex flex-col gap-3">
      {users.length > 0 && (
        <ul className="grid max-h-72 gap-1 overflow-y-auto sm:grid-cols-2 lg:grid-cols-3">
          {users.map((user) => (
            <li key={user.id} className="min-w-0">
              <Link
                to="/admin/users/$userId"
                params={{ userId: user.id }}
                className="flex items-center gap-3 rounded-lg px-2 py-2 transition-colors hover:bg-muted"
              >
                <div className="relative shrink-0">
                  <AdminUserAvatar user={user} size={36} />
                  <PresenceDot
                    presence={{ status: user.status, lastSeenAt: null }}
                    className="absolute right-0 bottom-0 size-2.5"
                  />
                </div>
                <div className="flex min-w-0 flex-col">
                  <span className="truncate text-sm font-medium">{user.name}</span>
                  {user.username && <span className="truncate text-xs text-muted-foreground">@{user.username}</span>}
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}

      {remaining > 0 && (
        <p className="text-sm text-muted-foreground">{t("admin:presence.moreCount", { count: remaining })}</p>
      )}

      {totals.hidden > 0 && (
        <p className="flex items-center gap-2 text-sm text-muted-foreground">
          <Icon icon="lucide:eye-off" className="size-4 shrink-0" />
          {t("admin:presence.hiddenCount", { count: totals.hidden })}
        </p>
      )}
    </div>
  );
}
