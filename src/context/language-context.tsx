"use client";

import React, {
  createContext,
  useContext,
  useEffect,
  useSyncExternalStore,
  ReactNode,
} from "react";

export type Language = "en" | "ar" | "ur";

interface LanguageContextType {
  language: Language;
  setLanguage: (lang: Language) => void;
  isRTL: boolean;
  dir: "ltr" | "rtl";
  isMounted: boolean;
}

const LanguageContext = createContext<LanguageContextType | undefined>(undefined);

const STORAGE_KEY = "alnoor-language";
const RTL_LANGUAGES: Language[] = ["ar", "ur"];
const VALID_LANGUAGES: Language[] = ["en", "ar", "ur"];

const listeners = new Set<() => void>();
let memoryLanguage: Language | null = null;

function readStoredLanguage(): Language {
  if (memoryLanguage) return memoryLanguage;
  if (typeof window === "undefined") return "en";
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY) as Language | null;
    if (stored && VALID_LANGUAGES.includes(stored)) {
      return stored;
    }
  } catch {
    // Ignore storage access errors
  }
  return "en";
}

function getServerLanguage(): Language {
  return "en";
}

function subscribeLanguage(callback: () => void): () => void {
  listeners.add(callback);
  const handleStorage = (event: StorageEvent) => {
    if (event.key === STORAGE_KEY || event.key === null) {
      memoryLanguage = null;
      callback();
    }
  };
  if (typeof window !== "undefined") {
    window.addEventListener("storage", handleStorage);
  }
  return () => {
    listeners.delete(callback);
    if (typeof window !== "undefined") {
      window.removeEventListener("storage", handleStorage);
    }
  };
}

function setStoredLanguage(lang: Language) {
  if (!VALID_LANGUAGES.includes(lang)) return;
  memoryLanguage = lang;
  try {
    window.localStorage.setItem(STORAGE_KEY, lang);
  } catch {
    // Ignore storage access errors
  }
  document.documentElement.lang = lang;
  document.documentElement.dir = RTL_LANGUAGES.includes(lang) ? "rtl" : "ltr";
  listeners.forEach((listener) => listener());
}

const emptySubscribe = () => () => {};
const getClientMounted = () => true;
const getServerMounted = () => false;

interface LanguageProviderProps {
  children: ReactNode;
}

export function LanguageProvider({ children }: LanguageProviderProps) {
  const language = useSyncExternalStore(
    subscribeLanguage,
    readStoredLanguage,
    getServerLanguage
  );
  const isMounted = useSyncExternalStore(
    emptySubscribe,
    getClientMounted,
    getServerMounted
  );

  const isRTL = RTL_LANGUAGES.includes(language);
  const dir = isRTL ? "rtl" : "ltr";

  useEffect(() => {
    document.documentElement.lang = language;
    document.documentElement.dir = dir;
  }, [language, dir]);

  return (
    <LanguageContext.Provider
      value={{ language, setLanguage: setStoredLanguage, isRTL, dir, isMounted }}
    >
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage(): LanguageContextType {
  const context = useContext(LanguageContext);
  if (context === undefined) {
    throw new Error("useLanguage must be used within a LanguageProvider");
  }

  // Subscribe per-component so streaming/Suspense child boundaries also
  // hydrate with the server snapshot ("en") before switching to stored language.
  const language = useSyncExternalStore(
    subscribeLanguage,
    readStoredLanguage,
    getServerLanguage
  );
  const isMounted = useSyncExternalStore(
    emptySubscribe,
    getClientMounted,
    getServerMounted
  );
  const isRTL = RTL_LANGUAGES.includes(language);
  const dir = isRTL ? "rtl" : "ltr";

  return { language, setLanguage: setStoredLanguage, isRTL, dir, isMounted };
}
