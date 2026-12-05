import { useEffect } from "react";
import { useTranslation } from "react-i18next";
import { useSession } from "@/lib/auth/client";
import { isSupportedLanguage, LANGUAGE_TOKEN, setLanguageCookie } from "@/lib/i18n/config";

export function useAccountLanguage() {
  const { i18n } = useTranslation();
  const session = useSession();
  const accountLanguage = session.data?.user?.profile?.language;

  useEffect(() => {
    if (!isSupportedLanguage(accountLanguage) || accountLanguage === i18n.language) {
      return;
    }

    setLanguageCookie(accountLanguage);
    window.localStorage.setItem(LANGUAGE_TOKEN, accountLanguage);
    i18n.changeLanguage(accountLanguage);
  }, [accountLanguage, i18n]);
}
