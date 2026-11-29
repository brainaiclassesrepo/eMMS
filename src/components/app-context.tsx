"use client";
import { createContext, useContext } from "react";
import type { Profile, School, Section, Subject } from "@/lib/types";

export type ClientAppContext = { profile: Profile; school: School; sections: Section[]; subjects: Subject[]; className: string };
const Ctx = createContext<ClientAppContext | null>(null);

export function AppContextProvider({ value, children }: { value: ClientAppContext; children: React.ReactNode }) {
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
export function useApp() {
  const v = useContext(Ctx);
  if (!v) throw new Error("useApp outside AppContextProvider");
  return v;
}
