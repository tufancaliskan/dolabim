import { router, useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";

import { ApiError, endpoints } from "@/lib/api";
import { DIETS, UNIT_LABEL } from "@/lib/labels";
import type { DietFilter, RecipeCard, Revision } from "@/lib/types";

function getDishEmoji(title: string): string {
  const t = title.toLowerCase();
  if (t.includes("köfte") || t.includes("et") || t.includes("kıyma") || t.includes("kebap")) return "🍲";
  if (t.includes("tavuk") || t.includes("piliç")) return "🍗";
  if (t.includes("balık") || t.includes("somon") || t.includes("ton")) return "🐟";
  if (t.includes("menemen") || t.includes("yumurta") || t.includes("omlet")) return "🍳";
  if (t.includes("makarna") || t.includes("spagetti") || t.includes("erişte")) return "🍝";
  if (t.includes("çorba")) return "🥣";
  if (t.includes("salata")) return "🥗";
  if (t.includes("pilav") || t.includes("bulgur")) return "🍚";
  if (t.includes("tava") || t.includes("sote") || t.includes("sebze")) return "🥘";
  if (t.includes("tatlı") || t.includes("kek") || t.includes("sütlaç")) return "🍮";
  return "🍽️";
}

function splitInstructions(text: string): string[] {
  const cleaned = text.trim();
  if (!cleaned) return [];

  const byLines = cleaned
    .split(/\r?\n+/)
    .map((line) => line.replace(/^\d+[\.\)\-]\s*/, "").trim())
    .filter(Boolean);

  if (byLines.length > 1) return byLines;

  return cleaned
    .split(/(?<=[.!?])\s+/)
    .map((sentence) => sentence.replace(/^\d+[\.\)\-]\s*/, "").trim())
    .filter(Boolean);
}

function getRecipeMeta(recipe: RecipeCard, stepCount: number) {
  const raw = recipe as unknown as Record<string, unknown>;
  const duration =
    typeof raw.prep_time === "string" || typeof raw.prep_time === "number"
      ? `${raw.prep_time} dakika`
      : stepCount <= 2
        ? "15 dakika"
        : stepCount <= 4
          ? "25 dakika"
          : "35 dakika";

  const servings =
    typeof raw.servings === "string" || typeof raw.servings === "number"
      ? `${raw.servings} kişilik`
      : "2-4 kişilik";

  const difficulty =
    typeof raw.difficulty === "string"
      ? raw.difficulty
      : recipe.ingredients.length <= 5
        ? "Kolay"
        : "Orta";

  return { duration, servings, difficulty };
}

export function RecipesScreen() {
  const [diet, setDiet] = useState<DietFilter>("none");
  const [recipes, setRecipes] = useState<RecipeCard[]>([]);
  const [urgent, setUrgent] = useState<string[]>([]);
  const [banner, setBanner] = useState<string | null>(null);
  const [revision, setRevision] = useState<Revision | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async (nextDiet: DietFilter, generate = false) => {
    setBusy(true);
    setBanner(null);
    try {
      const body = await endpoints.suggestions(nextDiet, generate);
      setRecipes(body.recipes);
      setUrgent(body.urgent_items);
      if (generate) setBanner("Yeni AI tarifleri listeye eklendi");
    } catch (error) {
      setBanner(error instanceof ApiError ? error.message : "Tarifler yüklenemedi");
    } finally {
      setBusy(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void load(diet);
    }, [diet, load]),
  );

  async function calculate(recipe: RecipeCard) {
    setBusy(true);
    setBanner(null);
    try {
      const result = await endpoints.calculate(recipe.id);
      if (result.added.length === 0) {
        setBanner("Eksik malzeme yok, dolaptaki miktar yeterli");
        return;
      }
      router.navigate("/(tabs)/shopping");
    } catch (error) {
      setBanner(error instanceof ApiError ? error.message : "Liste hesaplanamadı");
    } finally {
      setBusy(false);
    }
  }

  async function revise(recipe: RecipeCard) {
    if (diet === "none") {
      setBanner("Uyarlamak için önce yukarıdan bir beslenme filtresi seçin");
      return;
    }
    setBusy(true);
    try {
      setRevision(await endpoints.revise(recipe.id, diet));
    } catch (error) {
      setBanner(error instanceof ApiError ? error.message : "Tarif uyarlanamadı");
    } finally {
      setBusy(false);
    }
  }

  return (
    <ScrollView className="flex-1 bg-[#FBF7F0]" contentContainerClassName="pb-12">
      {/* Yatay Beslenme Filtreleri */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ gap: 8, paddingHorizontal: 16, paddingVertical: 14 }}
      >
        {DIETS.map((option) => {
          const active = option.id === diet;
          return (
            <Pressable
              key={option.id}
              className={`min-h-10 justify-center rounded-full px-4 ${
                active ? "bg-[#3E6B48]" : "border border-[#E7E5E4] bg-white"
              }`}
              onPress={() => {
                setDiet(option.id);
                setRevision(null);
              }}
            >
              <Text className={`text-[13px] font-bold ${active ? "text-white" : "text-[#292524]"}`}>
                {option.label}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>

      <View className="px-4">
        {/* Öncelikli Ürün Bilgisi & AI Tarif Üretme */}
        <View className="rounded-2xl border border-[#E7E5E4] bg-white p-3.5">
          <Text className="text-[13px] font-medium text-[#57534E]">
            {urgent.length
              ? `🔥 Önce tüketilmesi gerekenler: ${urgent.join(", ")}`
              : "🌿 Dolabındaki malzemelere göre hazırlanan tarifler"}
          </Text>

          {banner ? (
            <View className="mt-2.5 rounded-xl border border-[#C8DBC5] bg-[#EDF3EC] px-3 py-2">
              <Text className="text-xs font-bold text-[#2D5236]">{banner}</Text>
            </View>
          ) : null}

          <Pressable
            className="mt-3 min-h-11 flex-row items-center justify-center gap-2 rounded-xl border border-[#C8DBC5] bg-[#EDF3EC] active:opacity-80"
            disabled={busy}
            onPress={() => void load(diet, true)}
          >
            <Text className="text-[14px] font-extrabold text-[#2D5236]">
              {busy ? "⏳ Tarifler hazırlanıyor..." : "✨ AI ile yeni tarif üret"}
            </Text>
          </Pressable>
        </View>

        {/* Tarif Kartları */}
        <View className="mt-4 gap-5">
          {recipes.map((recipe) => {
            const steps = splitInstructions(recipe.instructions);
            const meta = getRecipeMeta(recipe, steps.length);

            return (
              <View
                key={recipe.id}
                className="overflow-hidden rounded-3xl border border-[#E7E5E4] bg-white p-4"
                style={{
                  shadowColor: "#1C1917",
                  shadowOpacity: 0.05,
                  shadowRadius: 10,
                  shadowOffset: { width: 0, height: 3 },
                  elevation: 2,
                }}
              >
                {/* Pastel Yeşil Başlık & Özet Kutusu */}
                <View className="items-center rounded-2xl bg-[#EDF3EC] px-4 py-5">
                  {recipe.uses_urgent ? (
                    <View className="mb-2.5 rounded-full border border-[#FECACA] bg-[#FEF2F2] px-3 py-1">
                      <Text className="text-[11px] font-extrabold tracking-wide text-[#DC2626]">
                        🔥 ACİL TÜKETİLMESİ GEREKENLERLE
                      </Text>
                    </View>
                  ) : null}

                  <View className="h-16 w-16 items-center justify-center rounded-full border border-[#DCE8DA] bg-white shadow-sm">
                    <Text className="text-3xl">{getDishEmoji(recipe.title)}</Text>
                  </View>

                  <Text className="mt-3 text-center text-[20px] font-extrabold text-[#1C1917]">
                    {recipe.title}
                  </Text>

                  <Text className="mt-1.5 text-center text-[13px] leading-5 text-[#57534E]">
                    {recipe.description}
                  </Text>

                  {/* Süre / Kişilik / Zorluk Rozetleri */}
                  <View className="mt-4 flex-row flex-wrap justify-center gap-2">
                    <View className="flex-row items-center gap-1 rounded-full bg-white px-3 py-1.5">
                      <Text className="text-xs">🕒</Text>
                      <Text className="text-xs font-bold text-[#292524]">{meta.duration}</Text>
                    </View>
                    <View className="flex-row items-center gap-1 rounded-full bg-white px-3 py-1.5">
                      <Text className="text-xs">👥</Text>
                      <Text className="text-xs font-bold text-[#292524]">{meta.servings}</Text>
                    </View>
                    <View className="flex-row items-center gap-1 rounded-full bg-white px-3 py-1.5">
                      <Text className="text-xs">📊</Text>
                      <Text className="text-xs font-bold text-[#292524]">{meta.difficulty}</Text>
                    </View>
                  </View>

                  {recipe.matched_urgent_ingredients.length ? (
                    <Text className="mt-3 text-xs font-bold text-[#DC2626]">
                      Acil malzeme: {recipe.matched_urgent_ingredients.join(", ")}
                    </Text>
                  ) : null}
                  {recipe.matched_expiring_ingredients.length ? (
                    <Text className="mt-1 text-xs font-bold text-[#EA580C]">
                      Yakında bitiyor: {recipe.matched_expiring_ingredients.join(", ")}
                    </Text>
                  ) : null}
                </View>

                {/* Malzemeler Bölümü */}
                <View className="mt-4 rounded-2xl border border-[#F0EFEA] bg-[#FAF9F6] p-4">
                  <View className="flex-row items-center gap-2">
                    <Text className="text-base">🛒</Text>
                    <Text className="text-[16px] font-extrabold text-[#1C1917]">Malzemeler</Text>
                  </View>

                  <View className="mt-2.5">
                    {recipe.ingredients.map((item, idx) => (
                      <View
                        key={`${recipe.id}-ing-${idx}`}
                        className={`flex-row items-center gap-2.5 py-2.5 ${
                          idx < recipe.ingredients.length - 1 ? "border-b border-[#ECEAE4]" : ""
                        }`}
                      >
                        <View className="h-2 w-2 rounded-full bg-[#3E6B48]" />
                        <Text className="flex-1 text-[14px] font-medium text-[#292524]">
                          {item.name}{" "}
                          <Text className="font-bold text-[#57534E]">
                            ({item.quantity} {UNIT_LABEL[item.unit]})
                          </Text>
                        </Text>
                      </View>
                    ))}
                  </View>

                  <Pressable
                    className="mt-3 min-h-12 flex-row items-center justify-center gap-2 rounded-xl bg-[#3E6B48] active:opacity-90"
                    disabled={busy}
                    onPress={() => void calculate(recipe)}
                  >
                    <Text className="text-sm text-white">🛒</Text>
                    <Text className="text-[14px] font-extrabold text-white">
                      Alışveriş listesine ekle
                    </Text>
                  </Pressable>
                </View>

                {/* Hazırlanışı Bölümü */}
                <View className="mt-3.5 rounded-2xl border border-[#F0EFEA] bg-[#FAF9F6] p-4">
                  <View className="flex-row items-center gap-2">
                    <Text className="text-base">👨‍🍳</Text>
                    <Text className="text-[16px] font-extrabold text-[#1C1917]">Hazırlanışı</Text>
                  </View>

                  <View className="mt-3 gap-3.5">
                    {steps.map((step, idx) => (
                      <View key={`${recipe.id}-step-${idx}`} className="flex-row items-start gap-3">
                        <View className="mt-0.5 h-6 w-6 items-center justify-center rounded-full bg-[#3E6B48]">
                          <Text className="text-xs font-extrabold text-white">{idx + 1}</Text>
                        </View>
                        <Text className="flex-1 text-[14px] leading-5 text-[#292524]">{step}</Text>
                      </View>
                    ))}
                  </View>
                </View>

                {/* Filtreye Göre Uyarla Butonu */}
                <Pressable
                  className="mt-3 min-h-11 items-center justify-center rounded-xl border border-[#E7E5E4] bg-white active:opacity-80"
                  disabled={busy}
                  onPress={() => void revise(recipe)}
                >
                  <Text className="text-[13px] font-bold text-[#3E6B48]">
                    ✨ Seçili diyete göre uyarla
                  </Text>
                </Pressable>
              </View>
            );
          })}
        </View>

        {/* Uyarlanmış Tarif Sonucu */}
        {revision ? (
          <View className="mt-5 rounded-3xl border border-[#C8DBC5] bg-[#EDF3EC] p-4">
            <Text className="text-xs font-extrabold uppercase tracking-wider text-[#2D5236]">
              ✨ Uyarlanmış Tarif
            </Text>
            <Text className="mt-1 text-[18px] font-extrabold text-[#1C1917]">{revision.title}</Text>
            <Text className="mt-2 text-[13px] font-medium text-[#3E6B48]">{revision.notes}</Text>
            <View className="mt-3 rounded-2xl bg-white p-3.5">
              <Text className="text-[14px] leading-5 text-[#292524]">{revision.instructions}</Text>
            </View>
          </View>
        ) : null}
      </View>
    </ScrollView>
  );
}