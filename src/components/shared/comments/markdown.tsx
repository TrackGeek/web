import { type MarkdownComponents, Markdown as TanStackMarkdown } from "@tanstack/markdown/react";
import { Link } from "@tanstack/react-router";
import { memo } from "react";
import { cn, safeExternalUrl } from "@/lib/utils";
import { internalAnilistPath } from "@/lib/utils/anilist-links";
import { autolinksExtension } from "@/lib/utils/markdown-autolinks";

const linkClassName = "text-primary font-medium underline underline-offset-2 hover:text-primary/80";

const extensions = [autolinksExtension()];

const components: MarkdownComponents = {
  a: ({ children, href }) => {
    const internalPath = internalAnilistPath(href);

    if (internalPath) {
      return (
        <Link to={internalPath} className={linkClassName}>
          {children}
        </Link>
      );
    }

    return (
      <a
        href={safeExternalUrl(href) ?? "#"}
        target="_blank"
        rel="noopener noreferrer nofollow"
        className={linkClassName}
      >
        {children}
      </a>
    );
  },
  p: ({ children }) => <p className="wrap-break-word whitespace-pre-wrap">{children}</p>,
  strong: ({ children }) => <strong className="font-semibold">{children}</strong>,
  em: ({ children }) => <em className="italic">{children}</em>,
  del: ({ children }) => <del className="line-through">{children}</del>,
  code: ({ children }) => <code className="bg-muted rounded px-1 py-0.5 font-mono text-xs">{children}</code>,
  pre: ({ children }) => <pre className="bg-muted rounded-md p-3 overflow-x-auto text-xs my-2">{children}</pre>,
  ul: ({ children }) => <ul className="list-disc pl-5 my-1 space-y-0.5">{children}</ul>,
  ol: ({ children }) => <ol className="list-decimal pl-5 my-1 space-y-0.5">{children}</ol>,
  li: ({ children }) => <li>{children}</li>,
  blockquote: ({ children }) => (
    <blockquote className="border-l-2 border-border pl-3 text-muted-foreground italic my-1">{children}</blockquote>
  ),
  hr: () => <hr className="border-border my-2" />,
  h1: ({ children, id }) => (
    <h1 id={id} className="text-2xl font-bold mt-4 mb-2">
      {children}
    </h1>
  ),
  h2: ({ children, id }) => (
    <h2 id={id} className="text-xl font-bold mt-4 mb-2">
      {children}
    </h2>
  ),
  h3: ({ children, id }) => (
    <h3 id={id} className="text-lg font-semibold mt-3 mb-1.5">
      {children}
    </h3>
  ),
  h4: ({ children, id }) => (
    <h4 id={id} className="text-base font-semibold mt-3 mb-1">
      {children}
    </h4>
  ),
  h5: ({ children, id }) => (
    <h5 id={id} className="text-sm font-semibold mt-2 mb-1">
      {children}
    </h5>
  ),
  h6: ({ children, id }) => (
    <h6 id={id} className="text-sm font-medium text-muted-foreground mt-2 mb-1">
      {children}
    </h6>
  ),
  img: ({ alt, src }) => (
    <img
      src={src}
      alt={alt ?? ""}
      loading="lazy"
      referrerPolicy="no-referrer"
      className="rounded-md max-h-80 max-w-full my-2 object-contain"
    />
  ),
};

export const Markdown = memo(function Markdown({ children, className }: { children: string; className?: string }) {
  return (
    <div
      className={cn(
        "text-sm text-foreground/90 leading-relaxed wrap-anywhere [&>*:first-child]:mt-0 [&>*:last-child]:mb-0",
        className,
      )}
    >
      <TanStackMarkdown extensions={extensions} components={components}>
        {children}
      </TanStackMarkdown>
    </div>
  );
});
