import { useCallback } from "react";
import { useTranslation } from "react-i18next";

export function useLoginMethodLabel() {
  const { t, i18n } = useTranslation();

  return useCallback(
    (method: string) => {
      if (method === "passkey") return t("auth:passkey");
      if (i18n.exists(`auth:providers.${method}`)) return t(`auth:providers.${method}`);
      if (i18n.exists(`admin:loginMethods.${method}`)) return t(`admin:loginMethods.${method}`);

      return method;
    },
    [t, i18n],
  );
}

const BROWSERS: [RegExp, string][] = [
  [/Edg\//, "Edge"],
  [/OPR\/|Opera/, "Opera"],
  [/Firefox\//, "Firefox"],
  [/Chrome\//, "Chrome"],
  [/Safari\//, "Safari"],
];

const SYSTEMS: [RegExp, string][] = [
  [/iPhone|iPad|iOS/, "iOS"],
  [/Android/, "Android"],
  [/Windows/, "Windows"],
  [/Mac OS X|Macintosh/, "macOS"],
  [/Linux/, "Linux"],
];

export function describeUserAgent(userAgent: string | null) {
  if (!userAgent) return null;

  const browser = BROWSERS.find(([pattern]) => pattern.test(userAgent))?.[1];
  const system = SYSTEMS.find(([pattern]) => pattern.test(userAgent))?.[1];

  return [browser, system].filter(Boolean).join(" · ") || userAgent.slice(0, 40);
}

export function percentChange(value: number, previous: number | null) {
  if (previous === null || previous === 0) return null;

  return (value - previous) / previous;
}
