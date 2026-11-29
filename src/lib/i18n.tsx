"use client";
import { createContext, useCallback, useContext, useEffect, useState } from "react";
import type { Lang } from "./types";

const dict = {
  home: { en: "Home", hi: "होम" },
  library: { en: "Library", hi: "पुस्तकालय" },
  create: { en: "Create", hi: "बनाएँ" },
  materials: { en: "My Materials", hi: "मेरी सामग्री" },
  students: { en: "Students", hi: "विद्यार्थी" },
  marks: { en: "Marks & Progress", hi: "अंक और प्रगति" },
  attendance: { en: "Attendance", hi: "उपस्थिति" },
  messages: { en: "Messages", hi: "संदेश" },
  planner: { en: "Planner", hi: "योजना" },
  settings: { en: "Settings", hi: "सेटिंग्स" },
  more: { en: "More", hi: "और" },
  assistant: { en: "AI Assistant", hi: "AI सहायक" },
  signOut: { en: "Sign out", hi: "लॉग आउट" },
  goodMorning: { en: "Good morning", hi: "सुप्रभात" },
  goodAfternoon: { en: "Good afternoon", hi: "नमस्ते" },
  goodEvening: { en: "Good evening", hi: "शुभ संध्या" },
  newWorksheet: { en: "New worksheet", hi: "नई वर्कशीट" },
  newExam: { en: "New exam", hi: "नई परीक्षा" },
  explainChapter: { en: "Explain a chapter", hi: "अध्याय समझाएँ" },
  sendMessage: { en: "Send message", hi: "संदेश भेजें" },
  cheatSheet: { en: "Cheat sheet", hi: "रिवीजन शीट" },
  worksheet: { en: "Worksheet", hi: "वर्कशीट" },
  exam: { en: "Exam paper", hi: "प्रश्न पत्र" },
  explainer: { en: "Visual explainer", hi: "चित्र सहित पाठ" },
  save: { en: "Save", hi: "सहेजें" },
  cancel: { en: "Cancel", hi: "रद्द करें" },
  search: { en: "Search", hi: "खोजें" },
  all: { en: "All", hi: "सभी" },
  section: { en: "Section", hi: "अनुभाग" },
  subject: { en: "Subject", hi: "विषय" },
  chapter: { en: "Chapter", hi: "अध्याय" },
  chapters: { en: "Chapters", hi: "अध्याय" },
  present: { en: "Present", hi: "उपस्थित" },
  absent: { en: "Absent", hi: "अनुपस्थित" },
  today: { en: "Today", hi: "आज" },
  generate: { en: "Generate", hi: "बनाएँ" },
  regenerate: { en: "Regenerate", hi: "फिर से बनाएँ" },
  edit: { en: "Edit", hi: "बदलें" },
  print: { en: "Print / PDF", hi: "प्रिंट / PDF" },
  share: { en: "Share on WhatsApp", hi: "WhatsApp पर भेजें" },
} as const;

export type DictKey = keyof typeof dict;

type Ctx = { lang: Lang; setLang: (l: Lang) => void; t: (k: DictKey) => string };
const I18nContext = createContext<Ctx>({ lang: "en", setLang: () => {}, t: (k) => dict[k].en });

export function I18nProvider({ children, initial = "en" }: { children: React.ReactNode; initial?: Lang }) {
  const [lang, setLangState] = useState<Lang>(initial);
  useEffect(() => {
    try {
      const saved = localStorage.getItem("emms-lang") as Lang | null;
      // Read the saved choice after hydration so server and client HTML match.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      if (saved === "en" || saved === "hi") setLangState(saved);
    } catch {}
  }, []);
  const setLang = useCallback((l: Lang) => {
    setLangState(l);
    try {
      localStorage.setItem("emms-lang", l);
    } catch {}
    document.documentElement.lang = l;
  }, []);
  const t = useCallback((k: DictKey) => dict[k]?.[lang] ?? String(k), [lang]);
  return <I18nContext.Provider value={{ lang, setLang, t }}>{children}</I18nContext.Provider>;
}

export const useI18n = () => useContext(I18nContext);
