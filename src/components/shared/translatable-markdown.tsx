import { Icon } from "@iconify/react";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Markdown } from "@/components/shared/comments/markdown";
import { useTranslatedContent } from "@/hooks/use-translated-content";

interface TranslatableMarkdownProps {
  children: string;
  className?: string;
}

export function TranslatableMarkdown({ children, className }: TranslatableMarkdownProps) {
  const { t } = useTranslation();
  const ref = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);
  const [showTranslation, setShowTranslation] = useState(false);
  const { translated } = useTranslatedContent(children, visible);

  useEffect(() => {
    const node = ref.current;
    if (!node || visible) return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        setVisible(true);
        observer.disconnect();
      },
      { rootMargin: "200px" },
    );
    observer.observe(node);

    return () => observer.disconnect();
  }, [visible]);

  return (
    <div ref={ref} className="flex flex-col gap-1">
      <Markdown className={className}>{showTranslation && translated ? translated : children}</Markdown>

      {translated && (
        <button
          type="button"
          onClick={() => setShowTranslation((value) => !value)}
          className="flex w-fit items-center gap-1 text-xs font-medium text-primary transition-colors hover:text-primary/80"
        >
          <Icon icon="lucide:languages" className="size-3.5" />
          {showTranslation ? t("common:showOriginal") : t("common:translate")}
        </button>
      )}
    </div>
  );
}
