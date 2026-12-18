import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import dayjs from "dayjs";
import "dayjs/locale/vi";
import "dayjs/locale/en";
import enUS from "antd/locale/en_US";
import viVN from "antd/locale/vi_VN";
import type { Locale } from "antd/es/locale";
import { en, vi, type MessageKey } from "./messages";

export type AppLocale = "en" | "vi";

const STORAGE_KEY = "procura-locale";

type LocaleContextValue = {
  locale: AppLocale;
  setLocale: (locale: AppLocale) => void;
  t: (key: MessageKey) => string;
  antdLocale: Locale;
};

const LocaleContext = createContext<LocaleContextValue | null>(null);

function readStoredLocale(): AppLocale {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored === "en" || stored === "vi") return stored;
  } catch {
    /* private mode */
  }
  if (
    typeof navigator !== "undefined" &&
    navigator.language.toLowerCase().startsWith("vi")
  ) {
    return "vi";
  }
  return "en";
}

export function LocaleProvider({ children }: { children: ReactNode }) {
  const [locale, setLocale] = useState<AppLocale>(readStoredLocale);
  const messages = locale === "vi" ? vi : en;

  useEffect(() => {
    document.documentElement.lang = locale === "vi" ? "vi" : "en";
    dayjs.locale(locale === "vi" ? "vi" : "en");
    try {
      localStorage.setItem(STORAGE_KEY, locale);
    } catch {
      /* ignore */
    }
  }, [locale]);

  const value = useMemo<LocaleContextValue>(
    () => ({
      locale,
      setLocale,
      t: (key) => messages[key],
      antdLocale: locale === "vi" ? viVN : enUS,
    }),
    [locale, messages],
  );

  return (
    <LocaleContext.Provider value={value}>{children}</LocaleContext.Provider>
  );
}

export function useI18n(): LocaleContextValue {
  const ctx = useContext(LocaleContext);
  if (!ctx) throw new Error("useI18n must be used within LocaleProvider");
  return ctx;
}
