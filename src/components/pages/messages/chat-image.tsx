import { useTranslation } from "react-i18next";
import { ImageZoom } from "@/components/ui/image-zoom";
import type { ApiTypes } from "@/lib/api";
import { cn } from "@/lib/utils";

const FALLBACK_SIZE = 240;

interface ChatImageProps {
  message: Pick<ApiTypes.ChatMessage, "content" | "imageWidth" | "imageHeight">;
  maxWidth?: number;
  maxHeight?: number;
  className?: string;
}

export function ChatImage({ message, maxWidth = 280, maxHeight = 320, className }: ChatImageProps) {
  const { t } = useTranslation();

  if (!message.content) return null;

  const width = message.imageWidth ?? FALLBACK_SIZE;
  const height = message.imageHeight ?? FALLBACK_SIZE;
  const scale = Math.min(1, maxWidth / width, maxHeight / height);

  return (
    <ImageZoom className={cn("max-w-full overflow-hidden rounded-xl bg-muted", className)}>
      <img
        src={message.content}
        alt={t("chat:imageAlt")}
        width={width}
        height={height}
        loading="lazy"
        decoding="async"
        className="block h-auto max-w-full"
        style={{ width: Math.round(width * scale), aspectRatio: `${width} / ${height}` }}
      />
    </ImageZoom>
  );
}
