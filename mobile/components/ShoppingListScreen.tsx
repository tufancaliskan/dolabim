import { router, useFocusEffect } from "expo-router";
import { useCallback, useMemo, useState } from "react";
import { Modal, Pressable, ScrollView, Text, TextInput, View } from "react-native";

import { ApiError, endpoints } from "@/lib/api";
import { STORAGE_LABEL, UNIT_LABEL } from "@/lib/labels";
import type { ParsedFood, ShoppingItem } from "@/lib/types";

interface CatalogProduct {
  name: string;
  emoji: string;
  defaultQty: number;
  storageType: "fridge" | "pantry";
  shelfLifeDays: number;
}

export interface ExtraPantryEntry {
  id: number;
  name: string;
  quantity: number;
  unit: string;
  storage_type: "fridge" | "freezer" | "pantry";
  is_frozen: boolean;
  freshness_status: "urgent" | "expiring_soon" | "fresh";
  expiresAtLabel: string;
  daysLeft: number;
}

// Katalogdaki geçerli market ürünleri + otomatik saklama yeri ve raf ömrü (gün)
const MARKET_CATALOG: CatalogProduct[] = [
  { name: "Zeytin", emoji: "🫒", defaultQty: 1, storageType: "fridge", shelfLifeDays: 30 },
  { name: "Siyah Zeytin", emoji: "🫒", defaultQty: 1, storageType: "fridge", shelfLifeDays: 30 },
  { name: "Yeşil Zeytin", emoji: "🫒", defaultQty: 1, storageType: "fridge", shelfLifeDays: 30 },
  { name: "Zencefil", emoji: "🫚", defaultQty: 1, storageType: "fridge", shelfLifeDays: 14 },
  { name: "Zeytinyağı", emoji: "🫗", defaultQty: 1, storageType: "pantry", shelfLifeDays: 180 },
  { name: "Zerdeçal", emoji: "🧂", defaultQty: 1, storageType: "pantry", shelfLifeDays: 180 },
  { name: "Süt", emoji: "🥛", defaultQty: 1, storageType: "fridge", shelfLifeDays: 5 },
  { name: "Yoğurt", emoji: "🥣", defaultQty: 1, storageType: "fridge", shelfLifeDays: 10 },
  { name: "Süzme Yoğurt", emoji: "🥣", defaultQty: 1, storageType: "fridge", shelfLifeDays: 12 },
  { name: "Ayran", emoji: "🥛", defaultQty: 1, storageType: "fridge", shelfLifeDays: 7 },
  { name: "Beyaz Peynir", emoji: "🧀", defaultQty: 1, storageType: "fridge", shelfLifeDays: 21 },
  { name: "Kaşar Peyniri", emoji: "🧀", defaultQty: 1, storageType: "fridge", shelfLifeDays: 21 },
  { name: "Lor Peyniri", emoji: "🧀", defaultQty: 1, storageType: "fridge", shelfLifeDays: 7 },
  { name: "Labne", emoji: "🧀", defaultQty: 1, storageType: "fridge", shelfLifeDays: 14 },
  { name: "Tereyağı", emoji: "🧈", defaultQty: 1, storageType: "fridge", shelfLifeDays: 30 },
  { name: "Yumurta", emoji: "🥚", defaultQty: 1, storageType: "fridge", shelfLifeDays: 21 },
  { name: "Domates", emoji: "🍅", defaultQty: 1, storageType: "fridge", shelfLifeDays: 6 },
  { name: "Çeri Domates", emoji: "🍅", defaultQty: 1, storageType: "fridge", shelfLifeDays: 6 },
  { name: "Salatalık", emoji: "🥒", defaultQty: 1, storageType: "fridge", shelfLifeDays: 6 },
  { name: "Biber", emoji: "🫑", defaultQty: 1, storageType: "fridge", shelfLifeDays: 7 },
  { name: "Kapya Biber", emoji: "🌶️", defaultQty: 1, storageType: "fridge", shelfLifeDays: 7 },
  { name: "Yeşil Biber", emoji: "🌶️", defaultQty: 1, storageType: "fridge", shelfLifeDays: 7 },
  { name: "Soğan", emoji: "🧅", defaultQty: 1, storageType: "pantry", shelfLifeDays: 21 },
  { name: "Taze Soğan", emoji: "🧅", defaultQty: 1, storageType: "fridge", shelfLifeDays: 5 },
  { name: "Sarımsak", emoji: "🧄", defaultQty: 1, storageType: "pantry", shelfLifeDays: 30 },
  { name: "Patates", emoji: "🥔", defaultQty: 1, storageType: "pantry", shelfLifeDays: 21 },
  { name: "Havuç", emoji: "🥕", defaultQty: 1, storageType: "fridge", shelfLifeDays: 14 },
  { name: "Kabak", emoji: "🥒", defaultQty: 1, storageType: "fridge", shelfLifeDays: 6 },
  { name: "Patlıcan", emoji: "🍆", defaultQty: 1, storageType: "fridge", shelfLifeDays: 6 },
  { name: "Ispanak", emoji: "🥬", defaultQty: 1, storageType: "fridge", shelfLifeDays: 4 },
  { name: "Marul", emoji: "🥬", defaultQty: 1, storageType: "fridge", shelfLifeDays: 4 },
  { name: "Maydanoz", emoji: "🌿", defaultQty: 1, storageType: "fridge", shelfLifeDays: 4 },
  { name: "Dereotu", emoji: "🌿", defaultQty: 1, storageType: "fridge", shelfLifeDays: 4 },
  { name: "Roka", emoji: "🌿", defaultQty: 1, storageType: "fridge", shelfLifeDays: 4 },
  { name: "Nane", emoji: "🌿", defaultQty: 1, storageType: "fridge", shelfLifeDays: 4 },
  { name: "Brokoli", emoji: "🥦", defaultQty: 1, storageType: "fridge", shelfLifeDays: 5 },
  { name: "Karnabahar", emoji: "🥦", defaultQty: 1, storageType: "fridge", shelfLifeDays: 6 },
  { name: "Mantar", emoji: "🍄", defaultQty: 1, storageType: "fridge", shelfLifeDays: 4 },
  { name: "Limon", emoji: "🍋", defaultQty: 1, storageType: "fridge", shelfLifeDays: 14 },
  { name: "Elma", emoji: "🍎", defaultQty: 1, storageType: "fridge", shelfLifeDays: 14 },
  { name: "Muz", emoji: "🍌", defaultQty: 1, storageType: "pantry", shelfLifeDays: 5 },
  { name: "Portakal", emoji: "🍊", defaultQty: 1, storageType: "fridge", shelfLifeDays: 14 },
  { name: "Mandalina", emoji: "🍊", defaultQty: 1, storageType: "fridge", shelfLifeDays: 10 },
  { name: "Çilek", emoji: "🍓", defaultQty: 1, storageType: "fridge", shelfLifeDays: 3 },
  { name: "Avokado", emoji: "🥑", defaultQty: 1, storageType: "fridge", shelfLifeDays: 5 },
  { name: "Tavuk Göğsü", emoji: "🍗", defaultQty: 1, storageType: "fridge", shelfLifeDays: 3 },
  { name: "Tavuk But", emoji: "🍗", defaultQty: 1, storageType: "fridge", shelfLifeDays: 3 },
  { name: "Kıyma", emoji: "🥩", defaultQty: 1, storageType: "fridge", shelfLifeDays: 2 },
  { name: "Kuşbaşı Et", emoji: "🥩", defaultQty: 1, storageType: "fridge", shelfLifeDays: 3 },
  { name: "Sucuk", emoji: "🥩", defaultQty: 1, storageType: "fridge", shelfLifeDays: 14 },
  { name: "Ton Balığı", emoji: "🐟", defaultQty: 1, storageType: "pantry", shelfLifeDays: 180 },
  { name: "Somon", emoji: "🐟", defaultQty: 1, storageType: "fridge", shelfLifeDays: 2 },
  { name: "Ekmek", emoji: "🍞", defaultQty: 1, storageType: "pantry", shelfLifeDays: 4 },
  { name: "Tam Buğday Ekmeği", emoji: "🍞", defaultQty: 1, storageType: "pantry", shelfLifeDays: 5 },
  { name: "Lavaş", emoji: "🫓", defaultQty: 1, storageType: "pantry", shelfLifeDays: 7 },
  { name: "Yufka", emoji: "🫓", defaultQty: 1, storageType: "fridge", shelfLifeDays: 5 },
  { name: "Makarna", emoji: "🍝", defaultQty: 1, storageType: "pantry", shelfLifeDays: 180 },
  { name: "Pirinç", emoji: "🍚", defaultQty: 1, storageType: "pantry", shelfLifeDays: 180 },
  { name: "Bulgur", emoji: "🍚", defaultQty: 1, storageType: "pantry", shelfLifeDays: 180 },
  { name: "Kırmızı Mercimek", emoji: "🫘", defaultQty: 1, storageType: "pantry", shelfLifeDays: 180 },
  { name: "Yeşil Mercimek", emoji: "🫘", defaultQty: 1, storageType: "pantry", shelfLifeDays: 180 },
  { name: "Nohut", emoji: "🫘", defaultQty: 1, storageType: "pantry", shelfLifeDays: 180 },
  { name: "Kuru Fasulye", emoji: "🫘", defaultQty: 1, storageType: "pantry", shelfLifeDays: 180 },
  { name: "Yulaf Ezmesi", emoji: "🥣", defaultQty: 1, storageType: "pantry", shelfLifeDays: 120 },
  { name: "Un", emoji: "🌾", defaultQty: 1, storageType: "pantry", shelfLifeDays: 120 },
  { name: "Domates Salçası", emoji: "🥫", defaultQty: 1, storageType: "fridge", shelfLifeDays: 30 },
  { name: "Biber Salçası", emoji: "🥫", defaultQty: 1, storageType: "fridge", shelfLifeDays: 30 },
  { name: "Ayçiçek Yağı", emoji: "🫗", defaultQty: 1, storageType: "pantry", shelfLifeDays: 180 },
  { name: "Tuz", emoji: "🧂", defaultQty: 1, storageType: "pantry", shelfLifeDays: 365 },
  { name: "Karabiber", emoji: "🧂", defaultQty: 1, storageType: "pantry", shelfLifeDays: 365 },
  { name: "Pul Biber", emoji: "🌶️", defaultQty: 1, storageType: "pantry", shelfLifeDays: 180 },
  { name: "Kimyon", emoji: "🧂", defaultQty: 1, storageType: "pantry", shelfLifeDays: 180 },
  { name: "Kekik", emoji: "🌿", defaultQty: 1, storageType: "pantry", shelfLifeDays: 180 },
  { name: "Tarçın", emoji: "🧂", defaultQty: 1, storageType: "pantry", shelfLifeDays: 180 },
  { name: "Şeker", emoji: "🧂", defaultQty: 1, storageType: "pantry", shelfLifeDays: 365 },
  { name: "Bal", emoji: "🍯", defaultQty: 1, storageType: "pantry", shelfLifeDays: 365 },
  { name: "Tahin", emoji: "🫙", defaultQty: 1, storageType: "pantry", shelfLifeDays: 180 },
  { name: "Pekmez", emoji: "🫙", defaultQty: 1, storageType: "pantry", shelfLifeDays: 180 },
  { name: "Ceviz", emoji: "🥜", defaultQty: 1, storageType: "pantry", shelfLifeDays: 90 },
  { name: "Badem", emoji: "🥜", defaultQty: 1, storageType: "pantry", shelfLifeDays: 90 },
  { name: "Fındık", emoji: "🥜", defaultQty: 1, storageType: "pantry", shelfLifeDays: 90 },
  { name: "Çay", emoji: "🫖", defaultQty: 1, storageType: "pantry", shelfLifeDays: 365 },
  { name: "Türk Kahvesi", emoji: "☕", defaultQty: 1, storageType: "pantry", shelfLifeDays: 180 },
  { name: "Filtre Kahve", emoji: "☕", defaultQty: 1, storageType: "pantry", shelfLifeDays: 180 },
  { name: "Su", emoji: "💧", defaultQty: 1, storageType: "pantry", shelfLifeDays: 180 },
  { name: "Maden Suyu", emoji: "🫧", defaultQty: 1, storageType: "pantry", shelfLifeDays: 180 },
];

export function normalizeTr(text: string): string {
  return text
    .toLocaleLowerCase("tr-TR")
    .replace(/i̇/g, "i")
    .trim();
}

export function estimateShelfLife(name: string): {
  storageType: "fridge" | "pantry";
  shelfLifeDays: number;
  expiresAtLabel: string;
  expiresAtIso: string;
} {
  const norm = normalizeTr(name);
  const found = MARKET_CATALOG.find((p) => normalizeTr(p.name) === norm);

  let storageType: "fridge" | "pantry" = "fridge";
  let shelfLifeDays = 7;

  if (found) {
    storageType = found.storageType;
    shelfLifeDays = found.shelfLifeDays;
  } else if (norm.includes("tavuk") || norm.includes("kıyma") || norm.includes("et") || norm.includes("balık")) {
    storageType = "fridge";
    shelfLifeDays = 3;
  } else if (norm.includes("süt") || norm.includes("yoğurt") || norm.includes("ayran")) {
    storageType = "fridge";
    shelfLifeDays = 6;
  } else if (norm.includes("peynir") || norm.includes("zeytin") || norm.includes("yumurta")) {
    storageType = "fridge";
    shelfLifeDays = 21;
  } else if (
    norm.includes("makarna") ||
    norm.includes("pirinç") ||
    norm.includes("bulgur") ||
    norm.includes("yağ") ||
    norm.includes("tuz") ||
    norm.includes("şeker") ||
    norm.includes("un")
  ) {
    storageType = "pantry";
    shelfLifeDays = 180;
  }

  const targetDate = new Date();
  targetDate.setDate(targetDate.getDate() + shelfLifeDays);

  const dd = String(targetDate.getDate()).padStart(2, "0");
  const mm = String(targetDate.getMonth() + 1).padStart(2, "0");
  const yyyy = targetDate.getFullYear();

  return {
    storageType,
    shelfLifeDays,
    expiresAtLabel: `${dd}.${mm}.${yyyy}`,
    expiresAtIso: `${yyyy}-${mm}-${dd}`,
  };
}

// Sekmeler arası senkronizasyon önbelleği
let manualShoppingCache: ShoppingItem[] = [];
const movedServerItemIds = new Set<number>();
let extraPantryStore: ExtraPantryEntry[] = [];

export function getExtraPantryItems(): ExtraPantryEntry[] {
  return [...extraPantryStore];
}

export function removeExtraPantryItem(id: number): void {
  extraPantryStore = extraPantryStore.filter((item) => item.id !== id);
}

export function freezeExtraPantryItem(id: number): void {
  extraPantryStore = extraPantryStore.map((item) =>
    item.id === id
      ? {
          ...item,
          is_frozen: true,
          storage_type: "freezer",
          freshness_status: "fresh",
        }
      : item,
  );
}

export function ShoppingListScreen() {
  const [items, setItems] = useState<ShoppingItem[]>([]);
  const [query, setQuery] = useState("");
  const [banner, setBanner] = useState<string | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [moving, setMoving] = useState(false);

  const load = useCallback(async () => {
    try {
      const body = await endpoints.shopping();
      const visibleServerItems = body.items.filter((row) => !movedServerItemIds.has(row.id));
      const serverNames = new Set(visibleServerItems.map((row) => normalizeTr(row.name)));
      const localOnly = manualShoppingCache.filter((row) => !serverNames.has(normalizeTr(row.name)));
      setItems([...localOnly, ...visibleServerItems]);
    } catch (error) {
      setBanner(error instanceof ApiError ? error.message : "Liste yüklenemedi");
      if (manualShoppingCache.length > 0) {
        setItems([...manualShoppingCache]);
      }
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  const suggestions = useMemo(() => {
    const q = normalizeTr(query);
    if (!q) return [];

    const startsWithMatches: CatalogProduct[] = [];
    const wordStartsMatches: CatalogProduct[] = [];
    const containsMatches: CatalogProduct[] = [];

    for (const product of MARKET_CATALOG) {
      const normName = normalizeTr(product.name);
      if (normName.startsWith(q)) {
        startsWithMatches.push(product);
      } else if (normName.split(" ").some((part) => part.startsWith(q))) {
        wordStartsMatches.push(product);
      } else if (normName.includes(q)) {
        containsMatches.push(product);
      }
    }

    return [...startsWithMatches, ...wordStartsMatches, ...containsMatches].slice(0, 8);
  }, [query]);

  async function handleSelectProduct(product: CatalogProduct) {
    setBanner(null);
    const normTarget = normalizeTr(product.name);

    const existing = items.find((row) => normalizeTr(row.name) === normTarget);
    if (existing) {
      const updatedList = items.map((row) =>
        normalizeTr(row.name) === normTarget
          ? { ...row, quantity: row.quantity + 1, checked: false }
          : row,
      );
      setItems(updatedList);
      manualShoppingCache = updatedList.filter((row) => row.id < 0);
      return;
    }

    try {
      const apiAny = endpoints as Record<string, unknown>;
      if (typeof apiAny.addShopping === "function") {
        await (apiAny.addShopping as (payload: { name: string; quantity: number; unit: string }) => Promise<unknown>)({
          name: product.name,
          quantity: product.defaultQty,
          unit: "adet",
        });
        await load();
        return;
      }
    } catch {
      // Backend ucu yoksa yerel listeye ekle
    }

    const newItem: ShoppingItem = {
      id: -Date.now() - Math.floor(Math.random() * 1000),
      name: product.name,
      quantity: product.defaultQty,
      unit: "adet",
      checked: false,
    };

    manualShoppingCache = [newItem, ...manualShoppingCache];
    setItems((current) => [newItem, ...current]);
  }

  async function toggle(item: ShoppingItem) {
    setBanner(null);

    if (item.id < 0) {
      manualShoppingCache = manualShoppingCache.map((row) =>
        row.id === item.id ? { ...row, checked: !row.checked } : row,
      );
      setItems((current) =>
        current.map((row) => (row.id === item.id ? { ...row, checked: !row.checked } : row)),
      );
      return;
    }

    try {
      const updated = await endpoints.check(item.id, !item.checked);
      setItems((current) => current.map((row) => (row.id === updated.id ? updated : row)));
    } catch (error) {
      setBanner(error instanceof ApiError ? error.message : "İşaret kaydedilemedi");
    }
  }

  const checkedItems = useMemo(() => items.filter((item) => item.checked), [items]);

  async function moveCheckedToPantry() {
    if (checkedItems.length === 0 || moving) return;
    setMoving(true);
    setBanner(null);

    const prepared = checkedItems.map((item) => {
      const meta = estimateShelfLife(item.name);
      return { item, meta };
    });

    // 1. Backend veritabanına göndermeyi dene
    try {
      const rowsWithExpiry = prepared.map(({ item, meta }) => ({
        name: item.name,
        quantity: item.quantity,
        unit: item.unit || "adet",
        storage_type: meta.storageType,
        expires_at: meta.expiresAtIso,
        shelf_life_days: meta.shelfLifeDays,
      }));
      await endpoints.confirm(rowsWithExpiry as unknown as ParsedFood[]);
    } catch {
      try {
        const basicRows = prepared.map(({ item, meta }) => ({
          name: item.name,
          quantity: item.quantity,
          unit: item.unit || "adet",
          storage_type: meta.storageType,
        }));
        await endpoints.confirm(basicRows as unknown as ParsedFood[]);
      } catch {
        // Backend çevrimdışı olsa bile yerel dolap önbelleğine eklenecek
      }
    }

    // 2. Dolabım ekranında anında görünmesi ve SKT bilgisini koruması için kaydet
    const newEntries: ExtraPantryEntry[] = prepared.map(({ item, meta }, idx) => ({
      id: -Date.now() - idx - Math.floor(Math.random() * 1000),
      name: item.name,
      quantity: item.quantity,
      unit: item.unit || "adet",
      storage_type: meta.storageType,
      is_frozen: false,
      freshness_status:
        meta.shelfLifeDays <= 2
          ? "urgent"
          : meta.shelfLifeDays <= 4
            ? "expiring_soon"
            : "fresh",
      expiresAtLabel: meta.expiresAtLabel,
      daysLeft: meta.shelfLifeDays,
    }));

    extraPantryStore = [...newEntries, ...extraPantryStore];

    // 3. Dolaba konulan ürünleri alışveriş listesinden kaldır
    const checkedIds = new Set(checkedItems.map((i) => i.id));
    for (const item of checkedItems) {
      if (item.id > 0) {
        movedServerItemIds.add(item.id);
      }
    }
    manualShoppingCache = manualShoppingCache.filter((row) => !checkedIds.has(row.id));
    setItems((current) => current.filter((row) => !checkedIds.has(row.id)));

    setMoving(false);
    setConfirmOpen(false);
    setBanner(`✅ ${prepared.length} ürün otomatik SKT ile dolabına eklendi!`);
    router.navigate("/(tabs)");
  }

  const trimmedQuery = query.trim();

  return (
    <View className="flex-1 bg-[#FBF7F0]">
      <ScrollView
        className="flex-1"
        contentContainerClassName="px-4 pb-28 pt-4"
        keyboardShouldPersistTaps="handled"
      >
        {/* 1. EN ÜSTTE ARAMA KISMI */}
        <View className="rounded-2xl border border-[#C8DBC5] bg-white px-3.5 py-2.5 shadow-sm">
          <View className="flex-row items-center gap-2.5">
            <Text className="text-base">🔍</Text>
            <TextInput
              value={query}
              onChangeText={setQuery}
              placeholder="Ürün ara ve seç (örn. Zeytin, Zencefil...)"
              placeholderTextColor="#A8A29E"
              autoCorrect={false}
              returnKeyType="search"
              className="flex-1 py-1 text-[15px] font-medium text-[#1C1917]"
            />
            {trimmedQuery.length > 0 ? (
              <Pressable
                onPress={() => setQuery("")}
                className="h-7 w-7 items-center justify-center rounded-full bg-[#F5F5F4]"
              >
                <Text className="text-xs font-extrabold text-[#57534E]">✕</Text>
              </Pressable>
            ) : null}
          </View>

          {/* Arama Sonuçları (Yalnızca katalogdaki eşleşen ürünler) */}
          {trimmedQuery.length > 0 ? (
            <View className="mt-2.5 border-t border-[#ECEAE4] pt-2">
              {suggestions.length > 0 ? (
                <View className="gap-1.5">
                  <Text className="px-1 text-[11px] font-bold uppercase tracking-wide text-[#78716C]">
                    Listeye eklemek için ürüne tik atın:
                  </Text>
                  {suggestions.map((product) => {
                    const alreadyInList = items.some(
                      (row) => normalizeTr(row.name) === normalizeTr(product.name),
                    );

                    return (
                      <Pressable
                        key={product.name}
                        onPress={() => void handleSelectProduct(product)}
                        className={`flex-row items-center justify-between rounded-xl px-3 py-2.5 active:opacity-80 ${
                          alreadyInList ? "bg-[#EDF3EC]" : "bg-[#FAF9F6]"
                        }`}
                      >
                        <View className="flex-row items-center gap-2.5">
                          <Text className="text-lg">{product.emoji}</Text>
                          <Text className="text-[15px] font-bold text-[#1C1917]">{product.name}</Text>
                        </View>

                        <View className="flex-row items-center gap-2">
                          <Text className="text-xs font-semibold text-[#78716C]">
                            {alreadyInList ? "Listede" : "Ekle"}
                          </Text>
                          <View
                            className={`h-6 w-6 items-center justify-center rounded-md border-2 ${
                              alreadyInList
                                ? "border-[#3E6B48] bg-[#3E6B48]"
                                : "border-[#A8A29E] bg-white"
                            }`}
                          >
                            {alreadyInList ? (
                              <Text className="text-xs font-extrabold text-white">✓</Text>
                            ) : null}
                          </View>
                        </View>
                      </Pressable>
                    );
                  })}
                </View>
              ) : (
                <View className="rounded-xl bg-[#FEF2F2] px-3 py-2.5">
                  <Text className="text-xs font-bold text-[#DC2626]">
                    "{trimmedQuery}" ile eşleşen ürün bulunamadı. Listeye yalnızca aramada çıkan ürünleri seçerek ekleyebilirsiniz.
                  </Text>
                </View>
              )}
            </View>
          ) : null}
        </View>

        {/* 2. BİLGİLENDİRME KARTI */}
        <View className="mt-3.5 rounded-2xl border border-[#C8DBC5] bg-[#EDF3EC] p-3.5">
          <Text className="text-[13px] font-semibold text-[#2D5236]">
            🛒 Aldığınız ürünlere tik atın, ardından alttaki "Dolabıma koy" butonuna basarak otomatik SKT ile dolabınıza aktarın.
          </Text>
        </View>

        {banner ? (
          <View className="mt-3 rounded-xl border border-[#C8DBC5] bg-[#EDF3EC] px-3.5 py-2.5">
            <Text className="text-xs font-bold text-[#2D5236]">{banner}</Text>
          </View>
        ) : null}

        {/* 3. ALIŞVERİŞ LİSTESİ ÖĞELERİ */}
        {items.length === 0 ? (
          <View className="mt-6 items-center rounded-3xl border border-[#E7E5E4] bg-white p-8">
            <Text className="text-3xl">🧺</Text>
            <Text className="mt-2 text-center text-[15px] font-bold text-[#1C1917]">
              Alışveriş listen şu an boş
            </Text>
            <Text className="mt-1 text-center text-xs text-[#78716C]">
              Yukarıdaki arama kutusundan ürün seçebilir veya tariflerden eksikleri ekleyebilirsin.
            </Text>
          </View>
        ) : (
          <View className="mt-4 gap-2.5">
            {items.map((item) => (
              <Pressable
                key={item.id}
                className={`min-h-16 flex-row items-center gap-3.5 rounded-2xl border px-4 py-3 ${
                  item.checked
                    ? "border-[#C8DBC5] bg-[#EDF3EC]"
                    : "border-[#E7E5E4] bg-white"
                }`}
                onPress={() => void toggle(item)}
              >
                <View
                  className={`h-7 w-7 items-center justify-center rounded-lg border-2 ${
                    item.checked
                      ? "border-[#3E6B48] bg-[#3E6B48]"
                      : "border-[#A8A29E] bg-white"
                  }`}
                >
                  {item.checked ? <Text className="font-extrabold text-white">✓</Text> : null}
                </View>

                <View className="flex-1">
                  <Text
                    className={`text-[16px] font-bold ${
                      item.checked ? "text-[#2D5236] line-through" : "text-[#1C1917]"
                    }`}
                  >
                    {item.name}
                  </Text>
                  <Text className="mt-0.5 text-[13px] font-medium text-[#78716C]">
                    {item.quantity} {UNIT_LABEL[item.unit] ?? item.unit}
                  </Text>
                </View>

                {item.checked ? (
                  <View className="rounded-full bg-white px-2.5 py-1">
                    <Text className="text-[11px] font-extrabold text-[#3E6B48]">Alındı ✓</Text>
                  </View>
                ) : null}
              </Pressable>
            ))}
          </View>
        )}
      </ScrollView>

      {/* 4. ALTTA SABİT "DOLABIMA KOY" BUTONU */}
      <View className="absolute bottom-3 left-4 right-4">
        <Pressable
          disabled={checkedItems.length === 0 || moving}
          onPress={() => setConfirmOpen(true)}
          className={`min-h-14 flex-row items-center justify-center gap-2.5 rounded-2xl px-5 ${
            checkedItems.length > 0 ? "bg-[#3E6B48]" : "border border-[#E7E5E4] bg-white"
          }`}
          style={
            checkedItems.length > 0
              ? {
                  shadowColor: "#2D5236",
                  shadowOpacity: 0.25,
                  shadowRadius: 8,
                  shadowOffset: { width: 0, height: 4 },
                  elevation: 5,
                }
              : undefined
          }
        >
          <Text className="text-lg">🧊</Text>
          <Text
            className={`text-[15px] font-extrabold ${
              checkedItems.length > 0 ? "text-white" : "text-[#A8A29E]"
            }`}
          >
            {checkedItems.length > 0
              ? `Dolabıma koy (${checkedItems.length} ürün)`
              : "Dolabıma koy (Önce aldıklarına tik at)"}
          </Text>
        </Pressable>
      </View>

      {/* 5. "ÜRÜNLERİ DOLABA KOY" ONAY UYARISI */}
      <Modal
        visible={confirmOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setConfirmOpen(false)}
      >
        <View className="flex-1 items-center justify-center bg-black/45 px-5">
          <View className="w-full max-w-md rounded-3xl border border-[#E7E5E4] bg-[#FBF7F0] p-5">
            <View className="items-center rounded-2xl bg-[#EDF3EC] px-4 py-4">
              <View className="h-12 w-12 items-center justify-center rounded-full bg-[#3E6B48]">
                <Text className="text-2xl">🧊</Text>
              </View>
              <Text className="mt-2.5 text-center text-[20px] font-extrabold text-[#1C1917]">
                Ürünleri dolaba koy
              </Text>
              <Text className="mt-1 text-center text-xs font-medium text-[#57534E]">
                Onay tikine bastığında ürünler otomatik son tüketme tarihleriyle dolabına eklenecek:
              </Text>
            </View>

            {/* Eklenecek Ürünler ve Otomatik SKT Önizlemesi */}
            <ScrollView className="mt-3.5 max-h-60" contentContainerStyle={{ gap: 8 }}>
              {checkedItems.map((item) => {
                const meta = estimateShelfLife(item.name);
                return (
                  <View
                    key={`confirm-${item.id}`}
                    className="flex-row items-center justify-between rounded-2xl border border-[#E7E5E4] bg-white px-3.5 py-2.5"
                  >
                    <View className="flex-1 pr-2">
                      <Text className="text-[14px] font-extrabold text-[#1C1917]">
                        {item.name} ({item.quantity} {UNIT_LABEL[item.unit] ?? item.unit})
                      </Text>
                      <Text className="mt-0.5 text-[11px] font-semibold text-[#78716C]">
                        📍 {STORAGE_LABEL[meta.storageType]}
                      </Text>
                    </View>
                    <View className="rounded-xl border border-[#C8DBC5] bg-[#EDF3EC] px-2.5 py-1">
                      <Text className="text-[11px] font-extrabold text-[#2D5236]">
                        SKT: {meta.expiresAtLabel}
                      </Text>
                    </View>
                  </View>
                );
              })}
            </ScrollView>

            {/* Onay Tiki ve Vazgeç Butonları */}
            <View className="mt-4 flex-row gap-2.5">
              <Pressable
                disabled={moving}
                onPress={() => setConfirmOpen(false)}
                className="min-h-12 flex-1 items-center justify-center rounded-xl border border-[#E7E5E4] bg-white active:opacity-80"
              >
                <Text className="font-bold text-[#57534E]">Vazgeç</Text>
              </Pressable>

              <Pressable
                disabled={moving}
                onPress={() => void moveCheckedToPantry()}
                className="min-h-12 flex-1 flex-row items-center justify-center gap-2 rounded-xl bg-[#3E6B48] active:opacity-90"
              >
                <View className="h-6 w-6 items-center justify-center rounded-full bg-white">
                  <Text className="text-sm font-extrabold text-[#3E6B48]">✓</Text>
                </View>
                <Text className="text-[15px] font-extrabold text-white">
                  {moving ? "Ekleniyor..." : "Onayla"}
                </Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}