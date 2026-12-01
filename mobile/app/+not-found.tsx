import { Link, Stack } from "expo-router";
import { Text, View } from "react-native";

export default function NotFoundScreen() {
  return (
    <>
      <Stack.Screen options={{ title: "Bulunamadı" }} />
      <View className="flex-1 items-center justify-center bg-zinc-950 px-6">
        <Text className="text-lg font-semibold text-zinc-50">Bu ekran yok.</Text>
        <Link href="/" className="mt-4">
          <Text className="text-emerald-300">Dolaba dön</Text>
        </Link>
      </View>
    </>
  );
}
