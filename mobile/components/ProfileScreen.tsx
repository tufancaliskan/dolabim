import { useState } from "react";
import { Pressable, ScrollView, Switch, Text, TextInput, View } from "react-native";

import { useAuth } from "@/lib/auth";
import { ApiError } from "@/lib/api";
import { DIETS } from "@/lib/labels";
import type { DietFilter } from "@/lib/types";

export function ProfileScreen() {
  const auth = useAuth();
  const user = auth.user;
  const [name, setName] = useState(user?.name ?? "");
  const [banner, setBanner] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (!user) return null;

  const initials = (user.name || user.email || "AK")
    .split(" ")
    .map((part) => part[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);

  async function saveName() {
    setBusy(true);
    setBanner(null);
    try {
      await auth.updateUser({ name });
      setBanner("Ad güncellendi");
    } catch (error) {
      setBanner(error instanceof ApiError ? error.message : "Ad kaydedilemedi");
    } finally {
      setBusy(false);
    }
  }

  async function saveDiet(diet: DietFilter) {
    setBanner(null);
    try {
      await auth.updateUser({ default_diet: diet });
    } catch (error) {
      setBanner(error instanceof ApiError ? error.message : "Tercih kaydedilemedi");
    }
  }

  return (
    <ScrollView className="flex-1 bg-[#FBF7F0]" contentContainerClassName="px-4 pb-12 pt-4">
      {/* Kullanıcı Üst Kartı */}
      <View className="flex-row items-center gap-3.5 rounded-3xl border border-[#C8DBC5] bg-[#EDF3EC] p-4">
        <View className="h-12 w-12 items-center justify-center rounded-full bg-[#3E6B48]">
          <Text className="text-base font-extrabold text-white">{initials}</Text>
        </View>
        <View className="flex-1">
          <Text className="text-[17px] font-extrabold text-[#1C1917]">{user.name || "Kullanıcı"}</Text>
          <Text className="text-xs font-medium text-[#57534E]">{user.email}</Text>
        </View>
      </View>

      {banner ? (
        <View className="mt-3 rounded-xl border border-[#C8DBC5] bg-[#EDF3EC] px-3.5 py-2.5">
          <Text className="text-xs font-bold text-[#2D5236]">{banner}</Text>
        </View>
      ) : null}

      {/* Görünen Ad Kartı */}
      <View className="mt-4 rounded-3xl border border-[#E7E5E4] bg-white p-4">
        <Text className="text-sm font-bold text-[#1C1917]">Görünen ad</Text>
        <TextInput
          value={name}
          onChangeText={setName}
          className="mt-2 min-h-12 rounded-xl border border-[#E7E5E4] bg-[#FAF9F6] px-4 text-base text-[#1C1917]"
          placeholderTextColor="#A8A29E"
        />
        <Pressable
          className="mt-3 min-h-12 items-center justify-center rounded-xl bg-[#3E6B48] active:opacity-90"
          disabled={busy}
          onPress={() => void saveName()}
        >
          <Text className="font-extrabold text-white">{busy ? "Kaydediliyor..." : "Adı kaydet"}</Text>
        </Pressable>
      </View>

      {/* Beslenme Tercihi Kartı */}
      <View className="mt-4 rounded-3xl border border-[#E7E5E4] bg-white p-4">
        <Text className="text-sm font-bold text-[#1C1917]">Varsayılan beslenme tercihi</Text>
        <View className="mt-3 flex-row flex-wrap gap-2">
          {DIETS.map((option) => {
            const active = user.default_diet === option.id;
            return (
              <Pressable
                key={option.id}
                className={`min-h-10 justify-center rounded-full px-4 ${
                  active ? "bg-[#3E6B48]" : "border border-[#E7E5E4] bg-[#FAF9F6]"
                }`}
                onPress={() => void saveDiet(option.id)}
              >
                <Text className={`text-[13px] font-bold ${active ? "text-white" : "text-[#292524]"}`}>
                  {option.id === "none" ? "Fark etmez" : option.label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      {/* Oturum Ayarı Kartı */}
      <View className="mt-4 flex-row items-center justify-between rounded-3xl border border-[#E7E5E4] bg-white px-4 py-4">
        <View className="flex-1 pr-3">
          <Text className="font-extrabold text-[#1C1917]">Beni hatırla</Text>
          <Text className="mt-1 text-xs leading-4 text-[#78716C]">
            Açıksa oturum 30 gün bu cihazda kalır. Kapalıysa uygulama kapanınca yeniden giriş istenir.
          </Text>
        </View>
        <Switch
          value={user.remember_me}
          onValueChange={(value) => {
            void auth.setRemember(value).catch((error: unknown) => {
              setBanner(error instanceof ApiError ? error.message : "Oturum güncellenemedi");
            });
          }}
          trackColor={{ true: "#3E6B48", false: "#D6D3D1" }}
        />
      </View>

      <Pressable
        className="mt-5 min-h-12 items-center justify-center rounded-2xl border border-[#FECACA] bg-[#FEF2F2] active:opacity-80"
        onPress={() => void auth.signOut()}
      >
        <Text className="font-extrabold text-[#DC2626]">Çıkış yap</Text>
      </Pressable>
    </ScrollView>
  );
}