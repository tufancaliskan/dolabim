import { useAudioRecorder, RecordingPresets, requestRecordingPermissionsAsync, setAudioModeAsync } from "expo-audio";
import * as ImagePicker from "expo-image-picker";
import { useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { Alert, Pressable, ScrollView, Text, View } from "react-native";
import Swipeable from "react-native-gesture-handler/ReanimatedSwipeable";

import { ConfirmItemsSheet } from "@/components/ConfirmItemsSheet";
import { FreshnessBadge } from "@/components/FreshnessBadge";
import { ApiError, endpoints, uploadParse } from "@/lib/api";
import { formatDay, STORAGE_LABEL, UNIT_LABEL } from "@/lib/labels";
import type { PantryItem, ParsedFood, ParseResult } from "@/lib/types";

function useClientReady() {
  const [ready, setReady] = useState(false);
  useFocusEffect(
    useCallback(() => {
      setReady(true);
    }, []),
  );
  return ready;
}

export function PantryScreen() {
  // Kayıt kancası sunucu çiziminde çalışmasın diye gövde istemcide açılır.
  const ready = useClientReady();
  if (!ready) return <View className="flex-1 bg-zinc-950" />;
  return <PantryBody />;
}

function PantryBody() {
  const recorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);
  const [items, setItems] = useState<PantryItem[]>([]);
  const [banner, setBanner] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [recording, setRecording] = useState(false);
  const [draft, setDraft] = useState<ParseResult | null>(null);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    try {
      const body = await endpoints.pantry();
      setItems(body.items);
    } catch (error) {
      setBanner(error instanceof ApiError ? error.message : "Dolap yüklenemedi");
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  async function run(action: () => Promise<void>) {
    setBusy(true);
    setBanner(null);
    try {
      await action();
    } catch (error) {
      setBanner(error instanceof ApiError ? error.message : "İşlem tamamlanamadı");
    } finally {
      setBusy(false);
    }
  }

  async function toggleRecording() {
    if (recording) {
      await run(async () => {
        await recorder.stop();
        setRecording(false);
        const uri = recorder.uri;
        if (!uri) throw new ApiError("Ses kaydı alınamadı");
        setDraft(await uploadParse("/pantry/voice", { uri, name: "voice.m4a", type: "audio/m4a" }));
      });
      return;
    }
    await run(async () => {
      const permission = await requestRecordingPermissionsAsync();
      if (!permission.granted) throw new ApiError("Mikrofon izni verilmedi");
      await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
      await recorder.prepareToRecordAsync();
      recorder.record();
      setRecording(true);
    });
  }

  function pickReceipt(fromCamera: boolean) {
    void run(async () => {
      const permission = fromCamera
        ? await ImagePicker.requestCameraPermissionsAsync()
        : await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) throw new ApiError(fromCamera ? "Kamera izni verilmedi" : "Galeri izni verilmedi");
      const result = fromCamera
        ? await ImagePicker.launchCameraAsync({ mediaTypes: ["images"], quality: 0.6 })
        : await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"], quality: 0.6 });
      if (result.canceled || !result.assets[0]) return;
      const asset = result.assets[0];
      setDraft(
        await uploadParse("/pantry/receipt", {
          uri: asset.uri,
          name: asset.fileName ?? "fis.jpg",
          type: asset.mimeType ?? "image/jpeg",
        }),
      );
    });
  }

  function openReceipt() {
    Alert.alert("Fiş tara", "Fotoğrafı nereden alalım?", [
      { text: "Kamera", onPress: () => pickReceipt(true) },
      { text: "Galeri", onPress: () => pickReceipt(false) },
      { text: "Vazgeç", style: "cancel" },
    ]);
  }

  async function confirm(rows: ParsedFood[]) {
    setSaving(true);
    setBanner(null);
    try {
      await endpoints.confirm(rows);
      setDraft(null);
      await load();
    } catch (error) {
      setBanner(error instanceof ApiError ? error.message : "Kayıt başarısız");
    } finally {
      setSaving(false);
    }
  }

  const urgentCount = items.filter((item) => item.freshness_status === "urgent").length;

  return (
    <View className="flex-1 bg-zinc-950">
      <ScrollView contentContainerClassName="px-4 pb-32 pt-4" keyboardShouldPersistTaps="handled">
        <Text className="text-sm text-zinc-400">
          {urgentCount > 0 ? `${urgentCount} ürün bugün tüketilmeli` : "Bugün acil ürün yok"}
        </Text>
        {banner ? <Text className="mt-2 text-sm text-red-300">{banner}</Text> : null}
        <Pressable
          className="mt-3 min-h-12 items-center justify-center rounded-2xl bg-zinc-800"
          disabled={busy}
          onPress={() =>
            void run(async () => {
              const result = await endpoints.onboarding();
              setBanner(result.skipped.length ? `Zaten dolapta: ${result.skipped.join(", ")}` : "Temel sepet eklendi");
              await load();
            })
          }
        >
          <Text className="font-semibold text-zinc-50">Temel mutfak sepetini ekle</Text>
        </Pressable>

        <View className="mt-4 gap-3">
          {items.map((item) => (
            <Swipeable
              key={item.id}
              enabled={!item.is_frozen}
              renderRightActions={() => (
                <Pressable
                  className="justify-center rounded-2xl bg-sky-600 px-4"
                  onPress={() => void run(async () => { await endpoints.freeze(item.id); await load(); })}
                >
                  <Text className="font-semibold text-white">Buzluğa At</Text>
                </Pressable>
              )}
            >
              <View className="rounded-2xl bg-zinc-900 p-4">
                <View className="flex-row items-start justify-between gap-3">
                  <View className="flex-1">
                    <Text className="text-base font-semibold text-zinc-50">{item.name}</Text>
                    <Text className="mt-1 text-sm text-zinc-400">
                      {item.quantity} {UNIT_LABEL[item.unit]} · {STORAGE_LABEL[item.storage_type]}
                    </Text>
                    <Text className="mt-1 text-xs text-zinc-500">Taze kalır: {formatDay(item.estimated_fresh_until)}</Text>
                  </View>
                  <FreshnessBadge status={item.freshness_status} />
                </View>
                {item.is_frozen ? (
                  <Text className="mt-3 text-sm text-sky-300">Buzlukta</Text>
                ) : (
                  <Pressable
                    className="mt-3 min-h-11 items-center justify-center rounded-xl bg-sky-700"
                    onPress={() => void run(async () => { await endpoints.freeze(item.id); await load(); })}
                  >
                    <Text className="font-semibold text-white">Buzluğa At</Text>
                  </Pressable>
                )}
              </View>
            </Swipeable>
          ))}
        </View>
      </ScrollView>

      <View className="absolute bottom-4 left-4 right-4 flex-row gap-3">
        <Pressable
          className={`min-h-14 flex-1 items-center justify-center rounded-full ${recording ? "bg-red-500" : "bg-emerald-500"}`}
          onPress={() => {
          if (busy && !recording) return;
          void toggleRecording();
        }}
        >
          <Text className="font-semibold text-zinc-950">{recording ? "Kaydı bitir" : "Sesli ekle"}</Text>
        </Pressable>
        <Pressable className="min-h-14 flex-1 items-center justify-center rounded-full bg-zinc-100" onPress={openReceipt}>
          <Text className="font-semibold text-zinc-950">Fiş tara</Text>
        </Pressable>
      </View>

      <ConfirmItemsSheet draft={draft} saving={saving} onClose={() => setDraft(null)} onConfirm={(rows) => void confirm(rows)} />
    </View>
  );
}
