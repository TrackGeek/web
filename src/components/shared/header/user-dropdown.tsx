import { Icon } from "@iconify/react";
import { Link, useNavigate } from "@tanstack/react-router";
import { Image } from "@unpic/react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { PresenceDot } from "@/components/shared/presence/presence-dot";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { track } from "@/dataxamas";
import { useUnreadNotificationsCount } from "@/hooks/notification";
import { useProgressionToasts } from "@/hooks/progression-toasts";
import { startTour } from "@/hooks/use-product-tour";
import { signOut, useSession } from "@/lib/auth/client";
import { AVATAR_BLUR } from "@/lib/image";
import { useMyPresenceStatus } from "@/lib/presence/activity";
import { getInitialsFromName } from "@/lib/utils";

export function UserDropdown() {
  const navigate = useNavigate();

  const { t } = useTranslation();

  const session = useSession();

  const { data: unreadCount } = useUnreadNotificationsCount();

  const myStatus = useMyPresenceStatus();

  useProgressionToasts(Boolean(session.data?.user));

  const unread = unreadCount ?? 0;
  const hasUnread = unread > 0;

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <div data-tour="user-menu" className="relative cursor-pointer">
          <Avatar className="border border-border size-9">
            {session.data?.user?.profile?.avatarUrl ? (
              <Image
                className="aspect-square size-full"
                src={session.data.user.profile.avatarUrl}
                width={36}
                height={36}
                background={AVATAR_BLUR}
                alt={session.data.user.name ?? ""}
              />
            ) : (
              <AvatarFallback>{getInitialsFromName(session.data?.user?.name ?? "")}</AvatarFallback>
            )}
          </Avatar>

          <PresenceDot
            presence={{ status: myStatus, lastSeenAt: null }}
            className="absolute bottom-0 right-0 size-3 ring-background"
          />

          {hasUnread && (
            <span className="absolute right-0 top-0 size-2.5 rounded-full bg-destructive ring-2 ring-background">
              <span className="sr-only">{t("notifications:unreadCount", { count: unread })}</span>
            </span>
          )}
        </div>
      </DropdownMenuTrigger>

      <DropdownMenuContent className="w-(--radix-dropdown-menu-trigger-width) min-w-56 rounded-lg" align="end">
        <DropdownMenuLabel className="p-0 font-normal">
          <div className="flex items-center gap-2 px-1 py-1.5 text-left text-sm">
            <div className="grid flex-1 text-left text-sm leading-tight">
              <span className="truncate font-medium">{session.data?.user?.name}</span>

              <span className="truncate text-xs">{session.data?.user?.email}</span>
            </div>
          </div>
        </DropdownMenuLabel>

        <DropdownMenuSeparator />
        {session.data?.user?.username && (
          <DropdownMenuItem asChild>
            <Link to={"/user/$username"} params={{ username: session.data.user.username }} className="cursor-pointer">
              <Icon icon={"lucide:user"} className="text-white size-4.5" />
              {t("common:profile")}
            </Link>
          </DropdownMenuItem>
        )}

        <DropdownMenuItem asChild>
          <Link to="/notifications" className="cursor-pointer">
            <Icon icon={"lucide:bell"} className="text-white size-4.5" />
            {t("common:notifications")}

            {hasUnread && (
              <Badge variant="destructive" className="ml-auto">
                {unread > 99 ? "99+" : unread}
              </Badge>
            )}
          </Link>
        </DropdownMenuItem>

        {session.data?.user?.role === "Administrator" && (
          <DropdownMenuItem asChild>
            <Link to="/admin" className="cursor-pointer">
              <Icon icon={"lucide:shield"} className="text-white size-4.5" />
              {t("admin:link")}
            </Link>
          </DropdownMenuItem>
        )}

        <DropdownMenuItem asChild>
          <Link to="/shop" className="cursor-pointer">
            <Icon icon={"lucide:shopping-bag"} className="text-white size-4.5" />
            {t("common:shop")}
          </Link>
        </DropdownMenuItem>

        <DropdownMenuItem asChild>
          <Link to="/billing" className="cursor-pointer">
            <Icon icon={"lucide:credit-card"} className="text-white size-4.5" />
            {t("common:billing")}
          </Link>
        </DropdownMenuItem>

        <DropdownMenuItem asChild>
          <Link to="/settings" className="cursor-pointer">
            <Icon icon={"lucide:settings"} className="text-white size-4.5" />
            {t("common:settings")}
          </Link>
        </DropdownMenuItem>

        <DropdownMenuItem onClick={startTour} className="cursor-pointer">
          <Icon icon={"lucide:circle-help"} className="text-white size-4.5" />
          {t("common:tour.menu")}
        </DropdownMenuItem>

        <DropdownMenuSeparator />

        <DropdownMenuItem asChild>
          <button
            type="button"
            className="w-full cursor-pointer"
            onClick={async () => {
              await signOut({
                fetchOptions: {
                  onSuccess: () => {
                    track("sign_out");

                    navigate({ to: "/", search: { landing: "true" } });

                    toast.success(t("auth:logoutSuccessful"));
                  },
                  onError: () => {
                    toast.error(t("auth:failedToLogout"));
                  },
                },
              });
            }}
          >
            <Icon icon={"lucide:log-out"} className="text-white size-4.5" />
            {t("auth:logout")}
          </button>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
