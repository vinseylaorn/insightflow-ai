import { create } from "zustand";
export const useUI = create<{
  km: boolean;
  dark: boolean;
  compact: boolean;
  toggle: (key: "km" | "dark" | "compact") => void;
}>((set) => ({
  km: false,
  dark: false,
  compact: false,
  toggle: (key) => set((state) => ({ ...state, [key]: !state[key] })),
}));
export type Translate = (en: string, km: string) => string;
export function useText(): Translate {
  const km = useUI((s) => s.km);
  return (en, kh) => (km ? kh : en);
}
