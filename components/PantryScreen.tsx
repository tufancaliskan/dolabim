import { useAudioRecorder, RecordingPresets, requestRecordingPermissionsAsync, setAudioModeAsync } from "expo-audio";
import * as ImagePicker from "expo-image-picker";
import { useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { Alert, Pressable, ScrollView, Text, View } from "react-native";
import Swipeable from "react-native-gesture-handler/ReanimatedSwipeable";
import { SafeAreaView } from "react-native-safe-area-context";

import { ConfirmItemsSheet } from "@/components/ConfirmItemsSheet";
import { FreshnessBadge } from "@/components/FreshnessBadge";
import { ApiError, endpoints, uploadParse } from "@/lib/api";
import { STORAGE_LABEL, UNIT_LABEL } from "@/lib/labels";
import type { PantryItem, ParsedFood, ParseResult } from "@/lib/types";

type StorageFilter = "all" | "fridge" | "freezer" | "pantry";

function getFoodEmoji(name: string): string {
  const n = name.toLowerCase();
  if (n.includes("tavuk") || n.includes("piliç")) return "🍗";
  if (n.includes("et") || n.includes("kıyma") || n.includes("köfte") || n.includes("sucuk")) return "🥩";
  if (n.includes("balık") || n.includes("ton")) return "🐟";
  if (n.includes("süt")) return "🥛";
  if (n.includes("yoğurt") || n.includes("ayran")) return "🥣";
  if (n.includes("peynir") || n.includes("kaşar")) return "🧀";
  if (n.includes("yumurta")) return "🥚";
  if (n.includes("domates")) return "🍅";
  if (n.includes("salatalık")) return "🥒";
  if (n.includes("biber")) return "🌶️";
  if (n.includes("patates")) return "🥔";
  if (n.includes("soğan") || n.includes("sarımsak")) return "🧅";
  if (n.includes("havuç")) return "🥕";
  if (n.includes("elma")) return "🍎";
  if (n.includes("muz")) return "🍌";
  if (n.includes("limon") || n.includes("portakal")) return "🍋";
  if (n.includes("ekmek") || n.includes("simit")) return "🍞";
  if (n.includes("makarna") || n.includes("erişte")) return "🍝";
  if (n.includes("pirinç") || n.includes("bulgur")) return "🍚";
  if (n.includes("salça")) return "🥫";
  if (n.includes("yağ") || n.includes("tereyağ")) return "🧈";
  if (n.includes("zeytin")) return "🫒";
  if (n.includes("tuz") || n.includes("şeker") || n.includes("baharat")) return "🧂";
  return "🥘";
}

function MicVectorIcon() {
  return (
    <View style={{ width: 22, height: 22, alignItems: "center", justifyContent: "center" }}>
      <View style={{ width: 8, height: 12, borderRadius: 4, borderWidth: 2, borderColor: "#FFFFFF" }} />
      <View style={{ width: 14, height: 7, borderBottomLeftRadius: 7, borderBottomRightRadius: 7, borderWidth: 2, borderTopWidth: 0, borderColor: "#FFFFFF", marginTop: -4 }} />
      <View style={{ width: 2, height: 3, backgroundColor: "#FFFFFF" }} />
    </View>
  );
}

function CameraVectorIcon() {
  return (
    <View style={{ width: 22, height: 22, alignItems: "center", justifyContent: "center" }}>
      <View style={{ width: 8, height: 3, backgroundColor: "#FFFFFF", borderTopLeftRadius: 2, borderTopRightRadius: 2 }} />
      <View style={{ width: 20, height: 14, borderRadius: 4, borderWidth: 2, borderColor: "#FFFFFF", alignItems: "center", justifyContent: "center" }}>
        <View style={{ width: 6, height: 6, borderRadius: 3, borderWidth: 1.8, borderColor: "#FFFFFF" }} />
      </View>
    </View>
  );
}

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
  const ready = useClientReady();
  if (!ready) return <View className="flex-1 bg-[#FBF7F0]" />;
  return <PantryBody />;
}

function PantryBody() {
  const recorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);
  const [items, setItems] = useState<PantryItem[]>([]);
  const [filter, setFilter] = useState<StorageFilter>("all");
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

  async function finishItem(item: PantryItem) {
    setItems((current) => current.filter((row) => row.id !== item.id));
    try {
      const apiAny = endpoints as Record<string, unknown>;
      if (typeof apiAny.consume === "function") {
        await (apiAny.consume as (id: number) => Promise<unknown>)(item.id);
      } else if (typeof apiAny.deleteItem === "function") {
        await (apiAny.deleteItem as (id: number) => Promise<unknown>)(item.id);
      } else if (typeof apiAny.remove === "function") {
        await (apiAny.remove as (id: number) => Promise<unknown>)(item.id);
      }
    } catch {
      // Yerel listeden kaldırıldı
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
    Alert.alert("📸 Fiş Tara", "Fotoğrafı nereden alalım?", [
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

  const urgentItems = items.filter((item) => item.freshness_status === "urgent");
  const urgentCount = urgentItems.length;
  const urgentPreview = urgentItems.map((i) => i.name).join(", ");

  const visibleItems = items.filter((item) => {
    if (filter === "all") return true;
    if (filter === "freezer") return item.is_frozen || item.storage_type === "freezer";
    if (filter === "fridge") return !item.is_frozen && item.storage_type === "fridge";
    if (filter === "pantry") return !item.is_frozen && item.storage_type === "pantry";
    return true;
  });

  return (
    <SafeAreaView edges={["top"]} className="flex-1 bg-[#FBF7F0]">
      <ScrollView contentContainerClassName="px-4 pb-32 pt-2" keyboardShouldPersistTaps="handled">
        {/* Üst Başlık ve Hazır Rozeti */}
        <View className="flex-row items-start justify-between">
          <View>
            <Text className="text-[26px] font-extrabold tracking-tight text-[#1C1917]">
              Akıllı Mutfak 🍳
            </Text>
            <Text className="mt-0.5 text-[13px] font-medium text-[#78716C]">
              Dolabındakini bitir, israf etme
            </Text>
          </View>

          <View className="mt-1 flex-row items-center gap-1.5 rounded-full border border-[#FDE047] bg-[#FEF9C3] px-3.5 py-1.5">
            <View className="h-2.5 w-2.5 rounded-full bg-[#22C55E]" />
            <Text className="text-xs font-extrabold text-[#713F12]">
              {busy ? "Yükleniyor" : "Hazır"}
            </Text>
          </View>
        </View>

        {/* Acil Tüketim Uyarı Kartı */}
        {urgentCount > 0 ? (
          <View className="mt-4 flex-row items-center gap-3.5 rounded-3xl border border-[#FECACA] bg-[#FFF1EB] p-3.5">
            <View className="h-12 w-12 items-center justify-center rounded-2xl bg-[#F97316]">
              <Text className="text-2xl">🔥</Text>
            </View>
            <View className="flex-1">
              <Text className="text-[15px] font-extrabold text-[#7F1D1D]">
                {urgentCount} Ürün Bugün Yenmeli!
              </Text>
              <Text className="mt-0.5 text-xs font-semibold text-[#B91C1C]" numberOfLines={1}>
                {urgentPreview} pişir veya buzluğa at
              </Text>
            </View>
          </View>
        ) : (
          <View className="mt-4 flex-row items-center gap-3.5 rounded-3xl border border-[#FDE68A] bg-[#FEFCE8] p-3.5">
            <View className="h-12 w-12 items-center justify-center rounded-2xl bg-[#FACC15]">
              <Text className="text-2xl">☀️</Text>
            </View>
            <View className="flex-1">
              <Text className="text-[15px] font-extrabold text-[#713F12]">
                Bugün Acil Ürün Yok!
              </Text>
              <Text className="mt-0.5 text-xs font-semibold text-[#A16207]">
                Dolabındaki tüm yiyecekler taze görünüyor
              </Text>
            </View>
          </View>
        )}

        {banner ? (
          <View className="mt-3 rounded-2xl border border-[#FED7AA] bg-[#FFF7ED] px-3.5 py-2">
            <Text className="text-xs font-bold text-[#9A3412]">{banner}</Text>
          </View>
        ) : null}

        {/* Yatay Konum Filtreleri */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          className="mt-4"
          contentContainerStyle={{ gap: 8, paddingRight: 16 }}
        >
          <Pressable
            onPress={() => setFilter("all")}
            className={`flex-row items-center gap-1.5 rounded-full px-4 py-2.5 ${
              filter === "all" ? "bg-[#F59E0B]" : "border border-[#FED7AA] bg-white"
            }`}
          >
            <Text className={`text-[13px] font-extrabold ${filter === "all" ? "text-white" : "text-[#292524]"}`}>
              Tümü 🧺
            </Text>
          </Pressable>

          <Pressable
            onPress={() => setFilter("fridge")}
            className={`flex-row items-center gap-1.5 rounded-full px-4 py-2.5 ${
              filter === "fridge" ? "bg-[#F59E0B]" : "border border-[#FED7AA] bg-white"
            }`}
          >
            <Text className={`text-[13px] font-extrabold ${filter === "fridge" ? "text-white" : "text-[#292524]"}`}>
              Buzdolabı ❄️
            </Text>
          </Pressable>

          <Pressable
            onPress={() => setFilter("freezer")}
            className={`flex-row items-center gap-1.5 rounded-full px-4 py-2.5 ${
              filter === "freezer" ? "bg-[#F59E0B]" : "border border-[#FED7AA] bg-white"
            }`}
          >
            <Text className={`text-[13px] font-extrabold ${filter === "freezer" ? "text-white" : "text-[#292524]"}`}>
              Buzluk 🧊
            </Text>
          </Pressable>

          <Pressable
            onPress={() => setFilter("pantry")}
            className={`flex-row items-center gap-1.5 rounded-full px-4 py-2.5 ${
              filter === "pantry" ? "bg-[#F59E0B]" : "border border-[#FED7AA] bg-white"
            }`}
          >
            <Text className={`text-[13px] font-extrabold ${filter === "pantry" ? "text-white" : "text-[#292524]"}`}>
              Kiler 🥫
            </Text>
          </Pressable>

          <Pressable
            disabled={busy}
            onPress={() =>
              void run(async () => {
                const result = await endpoints.onboarding();
                setBanner(result.skipped.length ? `Zaten dolapta: ${result.skipped.join(", ")}` : "Temel sepet eklendi");
                await load();
              })
            }
            className="flex-row items-center gap-1.5 rounded-full border border-[#FED7AA] bg-[#FFF7ED] px-4 py-2.5"
          >
            <Text className="text-[13px] font-extrabold text-[#EA580C]">+ Temel Sepet</Text>
          </Pressable>
        </ScrollView>

        {/* Ürün Kartları */}
        <View className="mt-4 gap-3.5">
          {visibleItems.map((item) => {
            const isUrgent = item.freshness_status === "urgent";
            const isSoon = item.freshness_status === "expiring_soon";

            const cardBorder = isUrgent ? "border-[#FECACA]" : "border-[#FDE68A]";
            const iconBg = isUrgent ? "bg-[#FEE2E2]" : isSoon ? "bg-[#FFEDD5]" : "bg-[#FEF3C7]";
            const barColor = isUrgent ? "bg-[#EF4444]" : isSoon ? "bg-[#F97316]" : "bg-[#FBBF24]";
            const barWidth = isUrgent ? "w-[22%]" : isSoon ? "w-[48%]" : "w-[85%]";

            return (
              <Swipeable
                key={item.id}
                enabled={!item.is_frozen}
                renderRightActions={() => (
                  <Pressable
                    className="ml-2 justify-center rounded-3xl bg-[#0284C7] px-5"
                    onPress={() => void run(async () => { await endpoints.freeze(item.id); await load(); })}
                  >
                    <Text className="text-center text-lg">❄️</Text>
                    <Text className="font-extrabold text-white">Buzluğa</Text>
                  </Pressable>
                )}
              >
                <View
                  className={`rounded-3xl border ${cardBorder} bg-white p-4`}
                  style={{
                    shadowColor: "#EA580C",
                    shadowOpacity: 0.05,
                    shadowRadius: 8,
                    shadowOffset: { width: 0, height: 3 },
                    elevation: 2,
                  }}
                >
                  {/* Üst Bilgi Satırı */}
                  <View className="flex-row items-start gap-3.5">
                    <View className={`h-14 w-14 items-center justify-center rounded-2xl ${iconBg}`}>
                      <Text className="text-3xl">{getFoodEmoji(item.name)}</Text>
                    </View>

                    <View className="flex-1 pt-0.5">
                      <Text className="text-[17px] font-extrabold text-[#1C1917]">{item.name}</Text>
                      <Text className="mt-0.5 text-[13px] font-semibold text-[#78716C]">
                        {item.quantity} {UNIT_LABEL[item.unit]} · {STORAGE_LABEL[item.storage_type]}
                      </Text>
                    </View>

                    <FreshnessBadge status={item.freshness_status} />
                  </View>

                  {/* Tazelik İlerleme Çubuğu */}
                  <View className="mt-3.5 h-2 w-full overflow-hidden rounded-full bg-[#F5F5F4]">
                    <View className={`h-full rounded-full ${barColor} ${barWidth}`} />
                  </View>

                  {/* Alt Butonlar: Buzluğa At & Bitti */}
                  <View className="mt-3.5 flex-row gap-2.5">
                    {item.is_frozen ? (
                      <View className="flex-1 flex-row items-center justify-center gap-1.5 rounded-2xl border border-[#BAE6FD] bg-[#F0F9FF] py-2.5">
                        <Text className="text-[13px] font-extrabold text-[#0284C7]">❄️ Buzlukta</Text>
                      </View>
                    ) : (
                      <Pressable
                        className="flex-1 flex-row items-center justify-center gap-1.5 rounded-2xl border border-[#FED7AA] bg-[#FFF7ED] py-2.5 active:opacity-80"
                        onPress={() => void run(async () => { await endpoints.freeze(item.id); await load(); })}
                      >
                        <Text className="text-[13px] font-extrabold text-[#EA580C]">❄️ Buzluğa At</Text>
                      </Pressable>
                    )}

                    <Pressable
                      className="flex-row items-center justify-center gap-1.5 rounded-2xl border border-[#FECACA] bg-[#FEF2F2] px-4 py-2.5 active:opacity-80"
                      onPress={() => void finishItem(item)}
                    >
                      <Text className="text-[13px] font-extrabold text-[#DC2626]">🗑️ Bitti</Text>
                    </Pressable>
                  </View>
                </View>
              </Swipeable>
            );
          })}
        </View>
      </ScrollView>

      {/* Yüzen Alt Butonlar: Sesli Ekle & Fiş Tara */}
      <View className="absolute bottom-3 left-4 right-4 flex-row gap-3">
        <Pressable
          className={`flex-1 flex-row items-center gap-2.5 rounded-3xl p-3 active:opacity-90 ${
            recording ? "bg-[#B91C1C]" : "bg-[#F04E37]"
          }`}
          style={{
            shadowColor: "#F04E37",
            shadowOpacity: 0.35,
            shadowRadius: 10,
            shadowOffset: { width: 0, height: 4 },
            elevation: 6,
          }}
          onPress={() => {
            if (busy && !recording) return;
            void toggleRecording();
          }}
        >
          <View className="h-11 w-11 items-center justify-center rounded-2xl bg-white/20">
            <MicVectorIcon />
          </View>
          <View className="flex-1">
            <Text className="text-[15px] font-extrabold leading-tight text-white">
              {recording ? "⏹️ Bitir" : "🎙️ Sesli Ekle"}
            </Text>
            <Text className="mt-0.5 text-[11px] font-semibold text-white/90">
              {recording ? "Dinliyorum..." : "Konuş & Ekle"}
            </Text>
          </View>
        </Pressable>

        <Pressable
          className="flex-1 flex-row items-center gap-2.5 rounded-3xl bg-[#F5820D] p-3 active:opacity-90"
          style={{
            shadowColor: "#F5820D",
            shadowOpacity: 0.35,
            shadowRadius: 10,
            shadowOffset: { width: 0, height: 4 },
            elevation: 6,
          }}
          onPress={openReceipt}
        >
          <View className="h-11 w-11 items-center justify-center rounded-2xl bg-white/20">
            <CameraVectorIcon />
          </View>
          <View className="flex-1">
            <Text className="text-[15px] font-extrabold leading-tight text-white">📷 Fiş Tara</Text>
            <Text className="mt-0.5 text-[11px] font-semibold text-white/90">Kamerayla Okut</Text>
          </View>
        </Pressable>
      </View>

      <ConfirmItemsSheet draft={draft} saving={saving} onClose={() => setDraft(null)} onConfirm={(rows) => void confirm(rows)} />
    </SafeAreaView>
  );
}