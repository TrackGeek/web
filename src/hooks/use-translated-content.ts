import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { isSameLanguage, translateText } from "@/utils/google-translate";

const MIN_LENGTH = 12;

export function useTranslatedContent(content: string, enabled = true) {
  const { i18n } = useTranslation();
  const target = i18n.language;
  const trimmed = content.trim();

  const query = useQuery({
    queryKey: ["translation", target, trimmed],
    queryFn: ({ signal }) => translateText(trimmed, target, signal),
    enabled: enabled && trimmed.length >= MIN_LENGTH,
    staleTime: Number.POSITIVE_INFINITY,
    gcTime: 1000 * 60 * 30,
    retry: false,
  });

  const needsTranslation =
    !!query.data?.sourceLanguage &&
    !isSameLanguage(query.data.sourceLanguage, target) &&
    query.data.text.trim() !== trimmed;

  return { translated: needsTranslation ? query.data?.text : undefined };
}
