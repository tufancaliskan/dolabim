import { useEffect, useState } from "react";
import { Modal, Pressable, ScrollView, Text, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { STORAGES, STORAGE_LABEL, UNIT_LABEL, UNITS, nextIn } from "@/lib/labels";
import type { ParsedFood, ParseResult } from "@/lib/types";

type Props = {
  draft: ParseResult | null;
  saving: boolean;
  onClose: () => void;
  onConfirm: (items: ParsedFood[]) => void;
};

const SOURCE_LABEL = { voice: "Sesli giriş", receipt: "Fiş taraması", text: "Metin" };

export function ConfirmItemsSheet({ draft, saving, onClose, onConfirm }: Props) {
  const [items, setItems] = useState<ParsedFood[]>([]);

  useEffect(() => {
    setItems(draft?.items ?? []);
  }, [draft]);

  function patch(index: number, next: Partial<ParsedFood>) {
    setItems((current) => current.map((item, itemIndex) => (itemIndex === index ? { ...item, ...next } : item)));
  }

  const visible = draft !== null;
  const insets = useSafeAreaInsets();

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <View className="flex-1 justify-end bg-black/60">
        <View className="max-h-[88%] rounded-t-3xl bg-zinc-900 px-4 pt-3" style={{ paddingBottom: insets.bottom + 16 }}>
          <View className="mb-3 h-1.5 w-12 self-center rounded-full bg-zinc-700" />
          <Text className="text-lg font-semibold text-zinc-50">Dolaba eklemeden önce</Text>
          <Text className="mt-1 text-sm text-zinc-400">
            {draft ? SOURCE_LABEL[draft.source] : ""}
            {draft?.transcript ? ` · ${draft.transcript}` : ""}
          </Text>

          <ScrollView className="mt-4" keyboardShouldPersistTaps="handled">
            {items.map((item, index) => (
              <View key={`${item.name}-${index}`} className="mb-3 rounded-2xl bg-zinc-950 p-3">
                <TextInput
                  value={item.name}
                  onChangeText={(name) => patch(index, { name })}
                  className="min-h-11 rounded-xl bg-zinc-800 px-3 text-base text-zinc-50"
                  placeholderTextColor="#a1a1aa"
                />
                <View className="mt-2 flex-row gap-2">
                  <TextInput
                    value={String(item.quantity)}
                    keyboardType="decimal-pad"
                    onChangeText={(value) => patch(index, { quantity: Number(value.replace(",", ".")) || 0 })}
                    className="min-h-11 w-24 rounded-xl bg-zinc-800 px-3 text-base text-zinc-50"
                  />
                  <Pressable
                    className="min-h-11 flex-1 items-center justify-center rounded-xl bg-zinc-800"
                    onPress={() => patch(index, { unit: nextIn(UNITS, item.unit) })}
                  >
                    <Text className="text-zinc-100">{UNIT_LABEL[item.unit]}</Text>
                  </Pressable>
                  <Pressable
                    className="min-h-11 flex-1 items-center justify-center rounded-xl bg-zinc-800"
                    onPress={() => patch(index, { storage_type: nextIn(STORAGES, item.storage_type) })}
                  >
                    <Text className="text-zinc-100">{STORAGE_LABEL[item.storage_type]}</Text>
                  </Pressable>
                </View>
                <Text className="mt-2 text-xs text-zinc-500">
                  Tahmini raf ömrü {item.estimated_shelf_life_days} gün
                </Text>
                <Pressable className="mt-2 self-start py-2" onPress={() => setItems((current) => current.filter((_, i) => i !== index))}>
                  <Text className="text-sm text-red-300">Listeden çıkar</Text>
                </Pressable>
              </View>
            ))}

            {items.length === 0 ? (
              <Text className="mb-4 text-sm text-zinc-400">Onaylanacak gıda kalemi kalmadı.</Text>
            ) : null}

            {draft?.rejected_items.length ? (
              <View className="mb-4">
                <Text className="mb-2 text-sm font-semibold text-zinc-300">Eklenmeyenler</Text>
                {draft.rejected_items.map((item) => (
                  <Text key={item.raw_name} className="mb-1 text-sm text-zinc-500">
                    {item.raw_name} — {item.reason}
                  </Text>
                ))}
              </View>
            ) : null}
          </ScrollView>

          <View className="mt-2 flex-row gap-3">
            <Pressable className="min-h-12 flex-1 items-center justify-center rounded-2xl bg-zinc-800" onPress={onClose}>
              <Text className="font-semibold text-zinc-100">Vazgeç</Text>
            </Pressable>
            <Pressable
              className="min-h-12 flex-1 items-center justify-center rounded-2xl bg-emerald-500"
              disabled={saving || items.length === 0 || items.some((item) => !item.name.trim() || item.quantity <= 0)}
              onPress={() => onConfirm(items.filter((item) => item.name.trim() && item.quantity > 0))}
            >
              <Text className="font-semibold text-zinc-950">{saving ? "Kaydediliyor" : "Dolaba kaydet"}</Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}
