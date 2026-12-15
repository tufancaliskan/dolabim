import { useState } from "react";
import { Pressable, Switch, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { useAuth } from "@/lib/auth";
import { ApiError } from "@/lib/api";

export function LoginScreen() {
  const { signIn } = useAuth();
  const [email, setEmail] = useState("demo@akilli.mutfak");
  const [password, setPassword] = useState("demo123");
  const [remember, setRemember] = useState(true);
  const [banner, setBanner] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit() {
    setBusy(true);
    setBanner(null);
    try {
      await signIn(email, password, remember);
    } catch (error) {
      setBanner(error instanceof ApiError ? error.message : "Giriş yapılamadı");
    } finally {
      setBusy(false);
    }
  }

  return (
    <SafeAreaView className="flex-1 justify-center bg-[#FBF7F0] px-6">
      <View className="rounded-3xl border border-[#E7E5E4] bg-white p-6">
        <View className="h-14 w-14 items-center justify-center rounded-2xl bg-[#EDF3EC]">
          <Text className="text-3xl">🍳</Text>
        </View>
        <Text className="mt-4 text-3xl font-extrabold text-[#1C1917]">Akıllı Mutfak</Text>
        <Text className="mt-1.5 text-sm font-medium text-[#78716C]">
          Dolabındakini bitir, israf etme.
        </Text>

        {banner ? (
          <View className="mt-4 rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-3.5 py-2.5">
            <Text className="text-xs font-bold text-[#DC2626]">{banner}</Text>
          </View>
        ) : null}

        <TextInput
          value={email}
          onChangeText={setEmail}
          autoCapitalize="none"
          keyboardType="email-address"
          className="mt-6 min-h-12 rounded-xl border border-[#E7E5E4] bg-[#FAF9F6] px-4 text-base text-[#1C1917]"
          placeholder="E-posta"
          placeholderTextColor="#A8A29E"
        />
        <TextInput
          value={password}
          onChangeText={setPassword}
          secureTextEntry
          className="mt-3 min-h-12 rounded-xl border border-[#E7E5E4] bg-[#FAF9F6] px-4 text-base text-[#1C1917]"
          placeholder="Parola"
          placeholderTextColor="#A8A29E"
        />

        <View className="mt-4 flex-row items-center justify-between">
          <Text className="font-semibold text-[#292524]">Beni hatırla</Text>
          <Switch
            value={remember}
            onValueChange={setRemember}
            trackColor={{ true: "#3E6B48", false: "#D6D3D1" }}
          />
        </View>

        <Pressable
          className="mt-6 min-h-12 items-center justify-center rounded-xl bg-[#3E6B48] active:opacity-90"
          disabled={busy}
          onPress={() => void submit()}
        >
          <Text className="font-extrabold text-white">{busy ? "Giriliyor..." : "Giriş yap"}</Text>
        </Pressable>

        <Text className="mt-4 text-center text-xs text-[#78716C]">
          Deneme hesabı alanlara yazılıdır.
        </Text>
      </View>
    </SafeAreaView>
  );
}