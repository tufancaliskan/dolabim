import { useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";

import { ApiError, endpoints } from "@/lib/api";
import { UNIT_LABEL } from "@/lib/labels";
import type { ShoppingItem } from "@/lib/types";

export function ShoppingListScreen() {
  const [items, setItems] = useState<ShoppingItem[]>([]);
  const [banner, setBanner] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const body = await endpoints.shopping();
      setItems(body.items);
    } catch (error) {
      setBanner(error instanceof ApiError ? error.message : "Liste yüklenemedi");
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  async function toggle(item: ShoppingItem) {
    setBanner(null);
    try {
      const updated = await endpoints.check(item.id, !item.checked);
      setItems((current) => current.map((row) => (row.id === updated.id ? updated : row)));
    } catch (error) {
      setBanner(error instanceof ApiError ? error.message : "İşaret kaydedilemedi");
    }
  }

  return (
    <ScrollView className="flex-1 bg-zinc-950" contentContainerClassName="px-4 pb-10 pt-4">
      <Text className="text-sm text-zinc-400">Markette tek dokunuşla işaretleyin. Eksikler tarif hesabından gelir.</Text>
      {banner ? <Text className="mt-2 text-sm text-red-300">{banner}</Text> : null}
      {items.length === 0 ? (
        <Text className="mt-8 text-center text-zinc-500">Liste boş. Bir tariften eksikleri hesaplayın.</Text>
      ) : (
        <View className="mt-4 gap-2">
          {items.map((item) => (
            <Pressable
              key={item.id}
              className="min-h-16 flex-row items-center gap-3 rounded-2xl bg-zinc-900 px-4"
              onPress={() => void toggle(item)}
            >
              <View className={`h-7 w-7 items-center justify-center rounded-md border ${item.checked ? "border-emerald-400 bg-emerald-500" : "border-zinc-600"}`}>
                {item.checked ? <Text className="font-bold text-zinc-950">✓</Text> : null}
              </View>
              <View className="flex-1">
                <Text className={`text-base ${item.checked ? "text-zinc-500 line-through" : "text-zinc-50"}`}>{item.name}</Text>
                <Text className="text-sm text-zinc-400">
                  {item.quantity} {UNIT_LABEL[item.unit]}
                </Text>
              </View>
            </Pressable>
          ))}
        </View>
      )}
    </ScrollView>
  );
}
