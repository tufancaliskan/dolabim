import "react-native-gesture-handler";
import "../global.css";

import { useFonts } from "expo-font";
import { Stack } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { useEffect, useState } from "react";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { SafeAreaProvider } from "react-native-safe-area-context";

import { FridgeIntroAnimation } from "@/components/FridgeIntroAnimation";
import { LoginScreen } from "@/components/LoginScreen";
import { AuthProvider, useAuth } from "@/lib/auth";

export { ErrorBoundary } from "expo-router";

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const [loaded, error] = useFonts({
    SpaceMono: require("../assets/fonts/SpaceMono-Regular.ttf"),
  });

  useEffect(() => {
    if (error) throw error;
  }, [error]);

  if (!loaded) return null;

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <AuthProvider>
          <RootGate />
        </AuthProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

function RootGate() {
  const { ready, user } = useAuth();
  const [introDone, setIntroDone] = useState(false);

  useEffect(() => {
    if (ready) SplashScreen.hideAsync();
  }, [ready]);

  if (!ready) return null;

  // Uygulama ilk açıldığında önce çift kapılı buzdolabı animasyonu oynar
  if (!introDone) {
    return (
      <>
        <StatusBar style="light" />
        <FridgeIntroAnimation onFinish={() => setIntroDone(true)} />
      </>
    );
  }

  if (!user) return <LoginScreen />;

  return (
    <>
      <StatusBar style="dark" />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: "#FFFDF7" } }}>
        <Stack.Screen name="(tabs)" />
      </Stack>
    </>
  );
}