import { Image } from "@unpic/react";
import { type ReactNode, useState } from "react";
import { AvatarFallback } from "@/components/ui/avatar";
import { cn } from "@/lib/utils";

interface AvatarPictureProps {
  src?: string | null;
  alt: string;
  width: number;
  height: number;
  fallback: ReactNode;
  background?: string;
  className?: string;
  fallbackClassName?: string;
}

export function AvatarPicture({
  src,
  alt,
  width,
  height,
  fallback,
  background,
  className,
  fallbackClassName,
}: AvatarPictureProps) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);

  if (!src || failedSrc === src) return <AvatarFallback className={fallbackClassName}>{fallback}</AvatarFallback>;

  return (
    <Image
      className={cn("aspect-square size-full object-cover", className)}
      src={src}
      width={width}
      height={height}
      background={background}
      alt={alt}
      onError={() => setFailedSrc(src)}
    />
  );
}
