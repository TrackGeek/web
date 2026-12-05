import type { InlineParseContext, InlineParseResult, MarkdownExtension } from "@tanstack/markdown";

const prefix = /(?:https?:\/\/|www\.)/iy;
const boundary = /(?<=[\p{L}\p{N}\p{M}_/@<\\.])/uy;
const terminator = /[\s\p{Cc}<>"'`\\]/u;
const trailing = /[.,!?;:]/;

function parseAutolink({ source, index, options, inLink }: InlineParseContext): InlineParseResult | undefined {
  if (inLink) return;
  const angle = source[index] === "<";
  boundary.lastIndex = index;
  if (!angle && boundary.test(source)) return;

  const start = index + Number(angle);
  prefix.lastIndex = start;
  if (!prefix.test(source)) return;

  const bare = source.slice(start, start + 4).toLowerCase() === "www.";
  if (angle && bare) return;

  const minEnd = prefix.lastIndex;
  let end = minEnd;
  const depth = [0, 0, 0];
  while (end < source.length) {
    const char = source[end];
    if (terminator.test(char)) break;
    if (!angle) {
      const open = "([{".indexOf(char);
      const close = ")]}".indexOf(char);
      if (open !== -1) depth[open]++;
      if (close !== -1 && depth[close]-- === 0) break;
    }
    end++;
  }
  if (!angle) while (end > minEnd && trailing.test(source[end - 1])) end--;

  const text = source.slice(start, end);
  const url = bare ? `https://${text}` : text;
  const closed = !angle || source[end] === ">";
  const length = end + Number(angle && closed) - index;

  let valid = closed && (!bare || /^www\.[^./]+\.[^./]/i.test(text));
  if (valid)
    try {
      new URL(url);
    } catch {
      valid = false;
    }

  const href = valid ? (options.urlTransform ? options.urlTransform(url, "link", url) : url) : null;
  const label = { type: "text" as const, value: valid ? text : source.slice(index, index + length) };
  return { length, node: href ? { type: "link", href, children: [label] } : label };
}

export function autolinksExtension(): MarkdownExtension {
  return { name: "autolinks", inlineParser: { markers: "hHwW<", parse: parseAutolink } };
}
