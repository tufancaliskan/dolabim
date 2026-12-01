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
    <SafeAreaView className="flex-1 justify-center bg-zinc-950 px-6">
      <Text className="text-3xl font-semibold text-zinc-50">Akıllı Mutfak</Text>
      <Text className="mt-2 text-base text-zinc-400">Dolabındakini bitir, israf etme.</Text>
      {banner ? <Text className="mt-4 text-sm text-red-300">{banner}</Text> : null}
      <TextInput
        value={email}
        onChangeText={setEmail}
        autoCapitalize="none"
        keyboardType="email-address"
        className="mt-8 min-h-12 rounded-2xl bg-zinc-900 px-4 text-base text-zinc-50"
        placeholder="E-posta"
        placeholderTextColor="#a1a1aa"
      />
      <TextInput
        value={password}
        onChangeText={setPassword}
        secureTextEntry
        className="mt-3 min-h-12 rounded-2xl bg-zinc-900 px-4 text-base text-zinc-50"
        placeholder="Parola"
        placeholderTextColor="#a1a1aa"
      />
      <View className="mt-4 flex-row items-center justify-between">
        <Text className="text-zinc-200">Beni hatırla</Text>
        <Switch value={remember} onValueChange={setRemember} trackColor={{ true: "#34d399", false: "#3f3f46" }} />
      </View>
      <Pressable
        className="mt-6 min-h-12 items-center justify-center rounded-2xl bg-emerald-500"
        disabled={busy}
        onPress={() => void submit()}
      >
        <Text className="font-semibold text-zinc-950">{busy ? "Giriliyor" : "Giriş yap"}</Text>
      </Pressable>
      <Text className="mt-4 text-center text-xs text-zinc-500">Deneme hesabı alanlara yazılıdır.</Text>
    </SafeAreaView>
  );
}
