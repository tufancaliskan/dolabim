import { Tabs } from "expo-router";
import { Image, View } from "react-native";

function FridgeIcon({ color }: { color: string }) {
  return (
    <View style={{ width: 18, height: 22, borderWidth: 2, borderColor: color, borderRadius: 4, justifyContent: "space-between", paddingVertical: 2, paddingHorizontal: 2 }}>
      <View style={{ height: 6, borderBottomWidth: 1.5, borderBottomColor: color, justifyContent: "center" }}>
        <View style={{ width: 2, height: 3, backgroundColor: color, borderRadius: 1 }} />
      </View>
      <View style={{ flex: 1, justifyContent: "center" }}>
        <View style={{ width: 2, height: 5, backgroundColor: color, borderRadius: 1 }} />
      </View>
    </View>
  );
}

function CartIcon({ color }: { color: string }) {
  return (
    <View style={{ width: 22, height: 22, alignItems: "center", justifyContent: "center" }}>
      <View style={{ width: 16, height: 10, borderWidth: 2, borderColor: color, borderRadius: 2 }} />
      <View style={{ flexDirection: "row", gap: 6, marginTop: 2 }}>
        <View style={{ width: 4, height: 4, borderRadius: 2, backgroundColor: color }} />
        <View style={{ width: 4, height: 4, borderRadius: 2, backgroundColor: color }} />
      </View>
    </View>
  );
}

function UserIcon({ color }: { color: string }) {
  return (
    <View style={{ width: 22, height: 22, alignItems: "center", justifyContent: "center" }}>
      <View style={{ width: 8, height: 8, borderRadius: 4, borderWidth: 2, borderColor: color }} />
      <View style={{ width: 16, height: 8, borderWidth: 2, borderColor: color, borderTopLeftRadius: 8, borderTopRightRadius: 8, borderBottomWidth: 0, marginTop: 2 }} />
    </View>
  );
}

export default function TabLayout() {
  return (
    <Tabs
      screenOptions={{
        headerStyle: { backgroundColor: "#FBF7F0" },
        headerTintColor: "#1C1917",
        headerTitleStyle: { fontWeight: "800", fontSize: 20, color: "#1C1917" },
        headerShadowVisible: false,
        tabBarStyle: {
          backgroundColor: "#FFFFFF",
          borderTopColor: "#F3E8D8",
          borderTopWidth: 1.5,
          height: 78,
          paddingBottom: 10,
          paddingTop: 8,
        },
        tabBarActiveTintColor: "#EA580C",
        tabBarInactiveTintColor: "#78716C",
        tabBarLabelStyle: { fontSize: 12, fontWeight: "800", marginTop: 3 },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: "Dolabım",
          headerShown: false,
          tabBarIcon: ({ color, focused }) => (
            <View style={{ backgroundColor: focused ? "#FFEDD5" : "transparent", paddingHorizontal: 14, paddingVertical: 5, borderRadius: 12 }}>
              <FridgeIcon color={color} />
            </View>
          ),
        }}
      />
      <Tabs.Screen
        name="recipes"
        options={{
          title: "Tarifler",
          tabBarIcon: ({ focused }) => (
            <View
              style={{
                backgroundColor: focused ? "#FFEDD5" : "transparent",
                paddingHorizontal: 10,
                paddingVertical: 3,
                borderRadius: 12,
              }}
            >
              <Image
                source={require("../../assets/fonts/tarifler-ikon.png")}
                style={{ width: 26, height: 26, borderRadius: 6, resizeMode: "contain" }}
              />
            </View>
          ),
        }}
      />
      <Tabs.Screen
        name="shopping"
        options={{
          title: "Alışveriş",
          headerTitle: "Alışveriş Listesi",
          tabBarIcon: ({ color, focused }) => (
            <View style={{ backgroundColor: focused ? "#FFEDD5" : "transparent", paddingHorizontal: 14, paddingVertical: 5, borderRadius: 12 }}>
              <CartIcon color={color} />
            </View>
          ),
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: "Profil",
          tabBarIcon: ({ color, focused }) => (
            <View style={{ backgroundColor: focused ? "#FFEDD5" : "transparent", paddingHorizontal: 14, paddingVertical: 5, borderRadius: 12 }}>
              <UserIcon color={color} />
            </View>
          ),
        }}
      />
    </Tabs>
  );
}