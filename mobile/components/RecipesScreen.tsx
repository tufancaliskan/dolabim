import { router, useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";

import { ApiError, endpoints } from "@/lib/api";
import { DIETS, UNIT_LABEL } from "@/lib/labels";
import type { DietFilter, RecipeCard, Revision } from "@/lib/types";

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
      if (generate) setBanner("AI tarifleri listeye eklendi");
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
        setBanner("Eksik yok, dolaptaki miktar yetiyor");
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
      setBanner("Uyarlamak için önce bir beslenme filtresi seçin");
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
    <ScrollView className="flex-1 bg-zinc-950" contentContainerClassName="pb-10">
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerClassName="gap-2 px-4 py-4">
        {DIETS.map((option) => {
          const active = option.id === diet;
          return (
            <Pressable
              key={option.id}
              className={`min-h-11 justify-center rounded-full px-4 ${active ? "bg-emerald-500" : "bg-zinc-800"}`}
              onPress={() => {
                setDiet(option.id);
                setRevision(null);
              }}
            >
              <Text className={active ? "font-semibold text-zinc-950" : "text-zinc-100"}>{option.label}</Text>
            </Pressable>
          );
        })}
      </ScrollView>

      <View className="px-4">
        <Text className="text-sm text-zinc-400">
          {urgent.length ? `Önce şunlar bitmeli: ${urgent.join(", ")}` : "Acil ürün yok. Dolaptakilerle tariflere bakın."}
        </Text>
        {banner ? <Text className="mt-2 text-sm text-amber-200">{banner}</Text> : null}
        <Pressable
          className="mt-3 min-h-11 items-center justify-center rounded-2xl bg-zinc-800"
          disabled={busy}
          onPress={() => void load(diet, true)}
        >
          <Text className="font-semibold text-zinc-100">{busy ? "Hazırlanıyor" : "AI ile tarif üret"}</Text>
        </Pressable>

        <View className="mt-4 gap-3">
          {recipes.map((recipe) => (
            <View
              key={recipe.id}
              className={`rounded-2xl bg-zinc-900 p-4 ${recipe.uses_urgent ? "border border-red-400/70" : ""}`}
            >
              {recipe.uses_urgent ? (
                <Text className="mb-2 text-xs font-semibold uppercase tracking-wide text-red-300">
                  Acil tüketilmesi gerekenlerle
                </Text>
              ) : null}
              <Text className="text-lg font-semibold text-zinc-50">{recipe.title}</Text>
              <Text className="mt-1 text-sm text-zinc-400">{recipe.description}</Text>
              {recipe.matched_urgent_ingredients.length ? (
                <Text className="mt-2 text-sm text-red-200">Acil: {recipe.matched_urgent_ingredients.join(", ")}</Text>
              ) : null}
              {recipe.matched_expiring_ingredients.length ? (
                <Text className="mt-1 text-sm text-amber-200">Yakında: {recipe.matched_expiring_ingredients.join(", ")}</Text>
              ) : null}
              <Text className="mt-3 text-sm text-zinc-300">
                {recipe.ingredients.map((item) => `${item.name} ${item.quantity} ${UNIT_LABEL[item.unit]}`).join(" · ")}
              </Text>
              <Text className="mt-2 text-sm leading-5 text-zinc-400">{recipe.instructions}</Text>
              <View className="mt-3 flex-row gap-2">
                <Pressable
                  className="min-h-11 flex-1 items-center justify-center rounded-xl bg-emerald-500"
                  disabled={busy}
                  onPress={() => void calculate(recipe)}
                >
                  <Text className="font-semibold text-zinc-950">Eksikleri listele</Text>
                </Pressable>
                <Pressable
                  className="min-h-11 flex-1 items-center justify-center rounded-xl bg-zinc-800"
                  disabled={busy}
                  onPress={() => void revise(recipe)}
                >
                  <Text className="font-semibold text-zinc-100">Uyarla</Text>
                </Pressable>
              </View>
            </View>
          ))}
        </View>

        {revision ? (
          <View className="mt-4 rounded-2xl border border-emerald-500/40 bg-zinc-900 p-4">
            <Text className="text-xs font-semibold uppercase text-emerald-300">Uyarlanmış tarif</Text>
            <Text className="mt-1 text-lg font-semibold text-zinc-50">{revision.title}</Text>
            <Text className="mt-2 text-sm text-zinc-300">{revision.notes}</Text>
            <Text className="mt-2 text-sm leading-5 text-zinc-400">{revision.instructions}</Text>
          </View>
        ) : null}
      </View>
    </ScrollView>
  );
}
