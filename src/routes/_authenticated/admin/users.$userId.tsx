import { Icon } from "@iconify/react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { format } from "date-fns";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { AdminUserAvatar } from "@/components/pages/admin/admin-user-avatar";
import { describeUserAgent, useLoginMethodLabel } from "@/components/pages/admin/login-utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Empty, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useAdminUser, useRevokeAdminUserSessions, useUpdateAdminUserRole } from "@/hooks/admin";
import type { ApiTypes } from "@/lib/api";
import { apiErrorMessage } from "@/lib/utils/api-error";
import { formatRelativeTime } from "@/lib/utils/date";
import { seo } from "@/lib/utils/seo";

const ROLES = ["User", "Moderator", "Administrator"] as const;

export const Route = createFileRoute("/_authenticated/admin/users/$userId")({
  head: () => ({
    meta: [...seo({ title: "Admin - User" })],
  }),
  component: AdminUserRoute,
});

function AdminUserRoute() {
  const { t } = useTranslation();
  const { userId } = Route.useParams();
  const { session } = Route.useRouteContext();

  const { data: user, isLoading } = useAdminUser(userId);

  if (isLoading) {
    return (
      <div className="flex flex-col gap-4">
        <Skeleton className="h-32 w-full rounded-xl" />
        <Skeleton className="h-48 w-full rounded-xl" />
        <Skeleton className="h-64 w-full rounded-xl" />
      </div>
    );
  }

  if (!user) {
    return (
      <Empty>
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <Icon icon="lucide:user-round-x" />
          </EmptyMedia>
          <EmptyTitle>{t("api:USER_NOT_FOUND")}</EmptyTitle>
        </EmptyHeader>
      </Empty>
    );
  }

  const isSelf = session?.data?.user?.id === user.id;

  return (
    <div className="flex flex-col gap-4">
      <UserHeader user={user} isSelf={isSelf} />

      <div className="grid gap-4 lg:grid-cols-2">
        <LinkedAccountsCard accounts={user.accounts} />
        <SessionsCard user={user} />
      </div>

      <LoginHistoryCard events={user.loginEvents} />
    </div>
  );
}

function UserHeader({ user, isSelf }: { user: ApiTypes.AdminUserDetails; isSelf: boolean }) {
  const { t, i18n } = useTranslation();
  const updateRole = useUpdateAdminUserRole();

  function handleRoleChange(role: ApiTypes.UserRole) {
    updateRole.mutate(
      { userId: user.id, role },
      {
        onSuccess: () => toast.success(t("admin:userDetails.roleUpdateSuccess")),
        onError: (error) => toast.error(apiErrorMessage(t, error)),
      },
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Link to="/admin/users" aria-label={t("admin:userDetails.backToUsers")} className="text-muted-foreground">
            <Icon icon="lucide:arrow-left" className="size-5" />
          </Link>
          {t("admin:user")}
        </CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-6 md:flex-row md:items-start md:justify-between">
        <div className="flex items-center gap-4">
          <AdminUserAvatar user={user} size={64} />
          <div className="flex min-w-0 flex-col gap-1">
            <span className="truncate text-lg font-semibold">{user.name}</span>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
              {user.username && (
                <Link to="/user/$username" params={{ username: user.username }} className="hover:underline">
                  @{user.username}
                </Link>
              )}
              <span>{user.email}</span>
            </div>
            <div className="mt-1 flex flex-wrap gap-2">
              {user.tier && <Badge variant="outline">{t(`common:tiers.${user.tier}`)}</Badge>}
              <Badge variant={user.emailVerified ? "secondary" : "destructive"}>
                {user.emailVerified ? t("admin:userDetails.emailVerified") : t("admin:userDetails.emailNotVerified")}
              </Badge>
              {user.twoFactorEnabled && <Badge variant="secondary">{t("admin:userDetails.twoFactorEnabled")}</Badge>}
            </div>
          </div>
        </div>

        <div className="flex flex-col gap-4 md:items-end">
          <Select value={user.role} onValueChange={handleRoleChange} disabled={isSelf || updateRole.isPending}>
            <SelectTrigger className="w-44" aria-label={t("admin:userDetails.changeRole")}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {ROLES.map((role) => (
                <SelectItem key={role} value={role}>
                  {t(`admin:roles.${role}`)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <dl className="grid grid-cols-2 gap-x-6 gap-y-2 text-sm md:text-right">
            <dt className="text-muted-foreground">{t("admin:userDetails.totalLogins")}</dt>
            <dd className="font-medium tabular-nums">{user.totalLogins}</dd>
            <dt className="text-muted-foreground">{t("admin:recentLogins")}</dt>
            <dd className="font-medium tabular-nums">{user.recentLogins}</dd>
            <dt className="text-muted-foreground">{t("admin:lastActive")}</dt>
            <dd className="font-medium">{formatRelativeTime(user.lastActiveAt, i18n.language)}</dd>
            <dt className="text-muted-foreground">{t("common:joinedAt")}</dt>
            <dd className="font-medium">{format(new Date(user.createdAt), "dd/MM/yyyy")}</dd>
          </dl>
        </div>
      </CardContent>
    </Card>
  );
}

function SectionEmpty({ icon, title }: { icon: string; title: string }) {
  return (
    <Empty className="border-0 p-6">
      <EmptyHeader>
        <EmptyMedia variant="icon">
          <Icon icon={icon} />
        </EmptyMedia>
        <EmptyTitle>{title}</EmptyTitle>
      </EmptyHeader>
    </Empty>
  );
}

function LinkedAccountsCard({ accounts }: { accounts: ApiTypes.AdminUserDetails["accounts"] }) {
  const { t } = useTranslation();
  const getMethodLabel = useLoginMethodLabel();

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Icon icon="lucide:link" className="size-5" />
          {t("admin:userDetails.linkedAccounts")}
        </CardTitle>
      </CardHeader>
      <CardContent>
        {accounts.length === 0 ? (
          <SectionEmpty icon="lucide:link" title={t("admin:userDetails.noAccounts")} />
        ) : (
          <ul className="flex flex-col divide-y">
            {accounts.map((account) => (
              <li key={account.id} className="flex items-center justify-between py-2 text-sm">
                <span className="font-medium">
                  {account.providerId === "credential" ? getMethodLabel("email") : getMethodLabel(account.providerId)}
                </span>
                <span className="text-muted-foreground">{format(new Date(account.createdAt), "dd/MM/yyyy")}</span>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}

function SessionsCard({ user }: { user: ApiTypes.AdminUserDetails }) {
  const { t, i18n } = useTranslation();
  const [confirmOpen, setConfirmOpen] = useState(false);
  const revokeSessions = useRevokeAdminUserSessions();

  function handleRevoke() {
    revokeSessions.mutate(user.id, {
      onSuccess: () => {
        toast.success(t("admin:userDetails.revokeSessionsSuccess"));
        setConfirmOpen(false);
      },
      onError: () => toast.error(t("admin:userDetails.revokeSessionsError")),
    });
  }

  return (
    <Card>
      <CardHeader className="flex items-center justify-between">
        <CardTitle className="flex items-center gap-2">
          <Icon icon="lucide:monitor-smartphone" className="size-5" />
          {t("admin:userDetails.activeSessions")}
          <Badge variant="secondary">{user.sessions.length}</Badge>
        </CardTitle>
        {user.sessions.length > 0 && (
          <Button size="sm" variant="destructive" onClick={() => setConfirmOpen(true)}>
            <Icon icon="lucide:log-out" className="size-4" />
            {t("admin:userDetails.revokeSessions")}
          </Button>
        )}
      </CardHeader>
      <CardContent>
        {user.sessions.length === 0 ? (
          <SectionEmpty icon="lucide:monitor-off" title={t("admin:userDetails.noSessions")} />
        ) : (
          <ul className="flex flex-col divide-y">
            {user.sessions.map((session) => (
              <li key={session.id} className="flex items-center justify-between gap-3 py-2 text-sm">
                <div className="flex min-w-0 flex-col">
                  <span className="truncate font-medium" title={session.userAgent ?? undefined}>
                    {describeUserAgent(session.userAgent) ?? "—"}
                  </span>
                  <span className="text-xs text-muted-foreground">{session.ipAddress ?? "—"}</span>
                </div>
                <div className="flex shrink-0 flex-col items-end text-xs text-muted-foreground">
                  <span>{formatRelativeTime(session.createdAt, i18n.language)}</span>
                  <span>
                    {t("admin:userDetails.expiresOn", { date: format(new Date(session.expiresAt), "dd/MM/yyyy") })}
                  </span>
                </div>
              </li>
            ))}
          </ul>
        )}
      </CardContent>

      <Dialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("admin:userDetails.revokeSessionsTitle")}</DialogTitle>
            <DialogDescription>{t("admin:userDetails.revokeSessionsDescription")}</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <DialogClose asChild>
              <Button type="button" variant="outline">
                {t("common:cancel")}
              </Button>
            </DialogClose>
            <Button variant="destructive" onClick={handleRevoke} disabled={revokeSessions.isPending}>
              {t("admin:userDetails.revokeSessions")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Card>
  );
}

function LoginHistoryCard({ events }: { events: ApiTypes.AdminLoginEvent[] }) {
  const { t } = useTranslation();
  const getMethodLabel = useLoginMethodLabel();

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Icon icon="lucide:history" className="size-5" />
          {t("admin:userDetails.loginHistory")}
        </CardTitle>
      </CardHeader>
      <CardContent>
        {events.length === 0 ? (
          <SectionEmpty icon="lucide:history" title={t("admin:userDetails.noLogins")} />
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("admin:userDetails.when")}</TableHead>
                <TableHead>{t("admin:userDetails.method")}</TableHead>
                <TableHead>{t("admin:userDetails.device")}</TableHead>
                <TableHead>{t("admin:userDetails.ipAddress")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {events.map((event) => (
                <TableRow key={event.id}>
                  <TableCell className="text-sm">{format(new Date(event.createdAt), "dd/MM/yyyy HH:mm")}</TableCell>
                  <TableCell>
                    <Badge variant="outline">{getMethodLabel(event.method)}</Badge>
                  </TableCell>
                  <TableCell className="text-sm" title={event.userAgent ?? undefined}>
                    {describeUserAgent(event.userAgent) ?? "—"}
                  </TableCell>
                  <TableCell className="text-sm text-muted-foreground">{event.ipAddress ?? "—"}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </CardContent>
    </Card>
  );
}
