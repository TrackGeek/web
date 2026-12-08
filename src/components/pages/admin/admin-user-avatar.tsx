import { Image } from "@unpic/react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { cn } from "@/lib/utils";

interface AdminUserAvatarProps {
  user: { name: string; username: string | null; avatarUrl: string | null };
  size?: number;
  className?: string;
}

export function AdminUserAvatar({ user, size = 32, className }: AdminUserAvatarProps) {
  const label = user.username || user.name;

  return (
    <Avatar className={cn("shrink-0 border border-border/50", className)} style={{ width: size, height: size }}>
      {user.avatarUrl ? (
        <Image className="aspect-square size-full" src={user.avatarUrl} width={size} height={size} alt={label} />
      ) : (
        <AvatarFallback>{(label || "?").charAt(0).toUpperCase()}</AvatarFallback>
      )}
    </Avatar>
  );
}
