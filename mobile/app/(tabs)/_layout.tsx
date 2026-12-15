import { Tabs } from "expo-router";

const screen = {
  headerStyle: { backgroundColor: "#09090b" },
  headerTintColor: "#fafafa",
  headerShadowVisible: false,
  tabBarStyle: { backgroundColor: "#09090b", borderTopColor: "#27272a" },
  tabBarActiveTintColor: "#34d399",
  tabBarInactiveTintColor: "#a1a1aa",
};

export default function TabLayout() {
  return (
    <Tabs screenOptions={screen}>
      <Tabs.Screen name="index" options={{ title: "Dolabım" }} />
      <Tabs.Screen name="recipes" options={{ title: "Tarifler" }} />
      <Tabs.Screen name="shopping" options={{ title: "Alışveriş", headerTitle: "Alışveriş Listesi" }} />
      <Tabs.Screen name="profile" options={{ title: "Profil" }} />
    </Tabs>
  );
}
