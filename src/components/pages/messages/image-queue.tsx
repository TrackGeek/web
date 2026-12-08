import { Icon } from "@iconify/react";
import { useCallback, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useSendChatImage } from "@/hooks/chat";
import { validateScreenshotFile } from "@/hooks/game";

export const CHAT_IMAGE_ACCEPT = ".png,.jpeg,.jpg,.gif,.webp";
export const CHAT_IMAGE_MAX_QUEUE = 5;

interface QueuedImage {
  id: string;
  file: File;
  previewUrl: string;
  uploading: boolean;
}

export type ChatImageQueue = ReturnType<typeof useChatImageQueue>;

export function useChatImageQueue(conversationId: string) {
  const { t } = useTranslation();

  const sendImage = useSendChatImage(conversationId);

  const [items, setItems] = useState<QueuedImage[]>([]);
  const queueRef = useRef<QueuedImage[]>([]);
  const processingRef = useRef(false);
  const mountedRef = useRef(true);
  const sendRef = useRef(sendImage.mutateAsync);

  sendRef.current = sendImage.mutateAsync;

  const sync = useCallback(() => {
    if (mountedRef.current) setItems([...queueRef.current]);
  }, []);

  const process = useCallback(async () => {
    if (processingRef.current) return;

    processingRef.current = true;

    while (mountedRef.current && queueRef.current.length > 0) {
      const item = queueRef.current[0];

      item.uploading = true;
      sync();

      try {
        await sendRef.current(item.file);
      } catch {
        if (mountedRef.current) toast.error(t("chat:imageUploadError"));
      } finally {
        URL.revokeObjectURL(item.previewUrl);
        queueRef.current = queueRef.current.filter((queued) => queued.id !== item.id);
        sync();
      }
    }

    processingRef.current = false;
  }, [sync, t]);

  const add = useCallback(
    (files: File[]) => {
      if (files.length === 0) return;

      const valid = files.filter((file) => {
        const error = validateScreenshotFile(file);

        if (error) toast.error(t(error, { name: file.name }));

        return !error;
      });

      const available = CHAT_IMAGE_MAX_QUEUE - queueRef.current.length;

      if (valid.length > available) toast.error(t("chat:imageLimit"));

      const accepted = valid.slice(0, Math.max(0, available));

      if (accepted.length === 0) return;

      queueRef.current = [
        ...queueRef.current,
        ...accepted.map((file) => ({
          id: crypto.randomUUID(),
          file,
          previewUrl: URL.createObjectURL(file),
          uploading: false,
        })),
      ];
      sync();
      void process();
    },
    [process, sync, t],
  );

  const cancel = useCallback(
    (id: string) => {
      const item = queueRef.current.find((queued) => queued.id === id);

      if (!item || item.uploading) return;

      URL.revokeObjectURL(item.previewUrl);
      queueRef.current = queueRef.current.filter((queued) => queued.id !== id);
      sync();
    },
    [sync],
  );

  useEffect(() => {
    mountedRef.current = true;

    return () => {
      mountedRef.current = false;

      for (const item of queueRef.current) {
        if (!item.uploading) URL.revokeObjectURL(item.previewUrl);
      }

      queueRef.current = queueRef.current.filter((item) => item.uploading);
    };
  }, []);

  return { items, add, cancel, isFull: items.length >= CHAT_IMAGE_MAX_QUEUE };
}

export function extractImageFiles(list: FileList | null | undefined): File[] {
  return Array.from(list ?? []).filter((file) => file.type.startsWith("image/"));
}

export function ImageQueueStrip({ queue }: { queue: ChatImageQueue }) {
  const { t } = useTranslation();

  if (queue.items.length === 0) return null;

  return (
    <ul className="flex gap-2 overflow-x-auto border-t border-border px-3 pt-3">
      {queue.items.map((item) => (
        <li key={item.id} className="relative size-16 shrink-0 overflow-hidden rounded-lg bg-muted">
          <img src={item.previewUrl} alt="" className="size-full object-cover" />
          {item.uploading ? (
            <div className="absolute inset-0 flex items-center justify-center bg-background/60">
              <Icon icon="lucide:loader-2" className="size-5 animate-spin" />
            </div>
          ) : (
            <Button
              type="button"
              variant="secondary"
              size="icon"
              aria-label={t("chat:removeImage")}
              className="absolute top-1 right-1 size-5 rounded-full"
              onClick={() => queue.cancel(item.id)}
            >
              <Icon icon="lucide:x" className="size-3" />
            </Button>
          )}
        </li>
      ))}
    </ul>
  );
}
