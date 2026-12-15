import { Icon } from "@iconify/react";
import { AvatarPicture } from "@/components/shared/avatar-picture";
import { PresenceDot } from "@/components/shared/presence/presence-dot";
import { Avatar } from "@/components/ui/avatar";
import { usePresence } from "@/hooks/presence";
import type { ApiTypes } from "@/lib/api";
import { cn, getInitialsFromName } from "@/lib/utils";

interface ChatAvatarProps {
  user: ApiTypes.ChatUser | null;
  size?: number;
  className?: string;
  showPresence?: boolean;
  fallbackPresence?: ApiTypes.PresenceState;
}

export function ChatAvatar({ user, size = 40, className, showPresence = false, fallbackPresence }: ChatAvatarProps) {
  const { data } = usePresence(showPresence ? user?.id : undefined);

  const presence = showPresence ? (data ?? fallbackPresence) : undefined;

  const avatar = (
    <Avatar className={cn("shrink-0 border border-border/50", className)} style={{ width: size, height: size }}>
      <AvatarPicture
        src={user?.profile?.avatarUrl}
        width={size}
        height={size}
        alt={user?.username ?? ""}
        fallback={
          user ? getInitialsFromName(user.username || "?") : <Icon icon="lucide:user-round-x" className="size-1/2" />
        }
      />
    </Avatar>
  );

  if (!presence || "hidden" in presence) return avatar;

  return (
    <div className="relative shrink-0">
      {avatar}
      <PresenceDot presence={presence} className="absolute bottom-0 right-0" />
    </div>
  );
}
