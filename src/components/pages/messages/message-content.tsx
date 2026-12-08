import { Icon } from "@iconify/react";
import { useTranslation } from "react-i18next";
import type { ApiTypes } from "@/lib/api";
import { cn } from "@/lib/utils";
import { ChatImage } from "./chat-image";

interface MessageContentProps {
  message: ApiTypes.ChatMessage;
  preview?: boolean;
  className?: string;
}

export function MessageContent({ message, preview = false, className }: MessageContentProps) {
  const { t } = useTranslation();

  if (message.deletedAt) {
    return (
      <p className={cn("text-sm italic text-muted-foreground", className)}>
        {message.deletedBy === "Admin" ? t("chat:removedByAdmin") : t("chat:deleted")}
      </p>
    );
  }

  if (message.type === "Image") {
    if (preview) {
      return (
        <p className={cn("text-sm", className)}>
          <span className="inline-flex items-center gap-1 align-middle">
            <Icon icon="lucide:image" className="size-4 shrink-0" />
            {t("chat:imagePreview")}
          </span>
        </p>
      );
    }

    return <ChatImage message={message} className={className} />;
  }

  if (message.type === "Sticker") {
    return <img src="/logo.svg" alt={t("chat:stickerAlt")} className={cn("h-12 w-auto", className)} />;
  }

  return <p className={cn("whitespace-pre-wrap break-words text-sm", className)}>{message.content}</p>;
}
