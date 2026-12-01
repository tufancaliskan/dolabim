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
    <ScrollView className="flex-1 bg-zinc-950" contentContainerClassName="px-4 pb-10 pt-4">
      <Text className="text-sm text-zinc-400">{user.email}</Text>
      {banner ? <Text className="mt-2 text-sm text-amber-200">{banner}</Text> : null}
      <Text className="mb-2 mt-4 text-sm text-zinc-300">Görünen ad</Text>
      <TextInput
        value={name}
        onChangeText={setName}
        className="min-h-12 rounded-2xl bg-zinc-900 px-4 text-base text-zinc-50"
        placeholderTextColor="#a1a1aa"
      />
      <Pressable className="mt-3 min-h-12 items-center justify-center rounded-2xl bg-zinc-800" disabled={busy} onPress={() => void saveName()}>
        <Text className="font-semibold text-zinc-50">Adı kaydet</Text>
      </Pressable>

      <Text className="mb-2 mt-6 text-sm text-zinc-300">Varsayılan beslenme tercihi</Text>
      <View className="flex-row flex-wrap gap-2">
        {DIETS.map((option) => {
          const active = user.default_diet === option.id;
          return (
            <Pressable
              key={option.id}
              className={`min-h-11 justify-center rounded-full px-4 ${active ? "bg-emerald-500" : "bg-zinc-800"}`}
              onPress={() => void saveDiet(option.id)}
            >
              <Text className={active ? "font-semibold text-zinc-950" : "text-zinc-100"}>
                {option.id === "none" ? "Fark etmez" : option.label}
              </Text>
            </Pressable>
          );
        })}
      </View>

      <View className="mt-6 flex-row items-center justify-between rounded-2xl bg-zinc-900 px-4 py-3">
        <View className="flex-1 pr-3">
          <Text className="font-semibold text-zinc-50">Beni hatırla</Text>
          <Text className="mt-1 text-sm text-zinc-400">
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
          trackColor={{ true: "#34d399", false: "#3f3f46" }}
        />
      </View>

      <Pressable className="mt-6 min-h-12 items-center justify-center rounded-2xl bg-red-500/90" onPress={() => void auth.signOut()}>
        <Text className="font-semibold text-white">Çıkış yap</Text>
      </Pressable>
    </ScrollView>
  );
}
