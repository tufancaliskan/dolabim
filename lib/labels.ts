import type { DietFilter, FreshnessStatus, StorageType, Unit } from "@/lib/types";

export const DIETS: { id: DietFilter; label: string }[] = [
  { id: "none", label: "Tümü" },
  { id: "high_protein", label: "Yüksek protein" },
  { id: "low_fat", label: "Az yağlı" },
  { id: "low_carb", label: "Düşük karbonhidrat" },
  { id: "vegan", label: "Vegan" },
];

export const FRESHNESS_LABEL: Record<FreshnessStatus, string> = {
  fresh: "Taze",
  expiring_soon: "Yakında",
  urgent: "Bugün",
};

export const STORAGE_LABEL: Record<StorageType, string> = {
  fridge: "Buzdolabı",
  freezer: "Buzluk",
  pantry: "Kiler",
};

export const UNIT_LABEL: Record<Unit, string> = {
  adet: "adet",
  g: "g",
  kg: "kg",
  ml: "ml",
  L: "L",
  yemek_kasigi: "yemek kaşığı",
  cay_kasigi: "çay kaşığı",
};

export const UNITS: Unit[] = ["adet", "g", "kg", "ml", "L", "yemek_kasigi", "cay_kasigi"];
export const STORAGES: StorageType[] = ["fridge", "freezer", "pantry"];

export function formatDay(iso: string): string {
  const [year, month, day] = iso.slice(0, 10).split("-");
  if (!year || !month || !day) return iso;
  return `${day}.${month}.${year}`;
}

export function nextIn<T>(items: T[], current: T): T {
  const index = items.indexOf(current);
  return items[(index + 1) % items.length];
}
