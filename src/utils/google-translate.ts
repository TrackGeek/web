const ENDPOINT = "https://translate.googleapis.com/translate_a/single";

const FULL_TAG_TARGETS = new Set(["zh-CN", "zh-TW"]);

export interface TranslationResult {
  text: string;
  sourceLanguage: string;
}

export function toGoogleLanguage(language: string) {
  return FULL_TAG_TARGETS.has(language) ? language : language.split("-")[0].toLowerCase();
}

export function isSameLanguage(source: string, target: string) {
  return source.split("-")[0].toLowerCase() === target.split("-")[0].toLowerCase();
}

export async function translateText(text: string, targetLanguage: string, signal?: AbortSignal) {
  const params = new URLSearchParams({ client: "gtx", sl: "auto", tl: toGoogleLanguage(targetLanguage), dt: "t" });
  const response = await fetch(`${ENDPOINT}?${params}`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded;charset=UTF-8" },
    body: new URLSearchParams({ q: text }),
    signal,
  });

  if (!response.ok) throw new Error(`Translation failed: ${response.status}`);

  const data = (await response.json()) as [Array<[string | null]> | null, unknown, string | undefined];
  const translated = (data[0] ?? []).map((segment) => segment[0] ?? "").join("");

  return { text: translated, sourceLanguage: data[2] ?? "" } satisfies TranslationResult;
}
