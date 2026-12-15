import React, { useEffect, useRef, useState } from "react";
import {
  Animated,
  Easing,
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

interface FridgeIntroAnimationProps {
  onFinish: () => void;
}

export function FridgeIntroAnimation({ onFinish }: FridgeIntroAnimationProps) {
  const { width: screenWidth } = useWindowDimensions();
  const insets = useSafeAreaInsets();

  // 0 = Kapalı, 1 = Tam Açık
  const doorAnim = useRef(new Animated.Value(0)).current;
  // İç aydınlatma ve sahne yakınlaşma animasyonu
  const glowAnim = useRef(new Animated.Value(0)).current;
  const zoomAnim = useRef(new Animated.Value(1)).current;
  const fadeOutAnim = useRef(new Animated.Value(1)).current;

  const [isOpening, setIsOpening] = useState(false);

  const triggerOpen = () => {
    if (isOpening) return;
    setIsOpening(true);

    Animated.sequence([
      // 1. Aşama: Kapaklar iki yana 3D olarak açılırken iç ışık parlar
      Animated.parallel([
        Animated.timing(doorAnim, {
          toValue: 1,
          duration: 1350,
          easing: Easing.bezier(0.22, 1, 0.36, 1),
          useNativeDriver: true,
        }),
        Animated.timing(glowAnim, {
          toValue: 1,
          duration: 900,
          easing: Easing.out(Easing.quad),
          useNativeDriver: true,
        }),
      ]),
      // 2. Aşama: Açılan dolabın içine doğru hafif sinematik yakınlaşma
      Animated.parallel([
        Animated.timing(zoomAnim, {
          toValue: 1.14,
          duration: 650,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.timing(fadeOutAnim, {
          toValue: 0,
          duration: 550,
          delay: 150,
          useNativeDriver: true,
        }),
      ]),
    ]).start(() => {
      onFinish();
    });
  };

  useEffect(() => {
    // Uygulama açıldıktan 650ms sonra otomatik açılmayı başlatır
    const timer = setTimeout(() => {
      triggerOpen();
    }, 650);
    return () => clearTimeout(timer);
  }, []);

  const halfWidth = screenWidth / 2;

  // Sol Kapak Menteşe Dönüşü (Sol kenardan dışa doğru açılır)
  const leftDoorRotate = doorAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ["0deg", "-108deg"],
  });

  // Sağ Kapak Menteşe Dönüşü (Sağ kenardan dışa doğru açılır)
  const rightDoorRotate = doorAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ["0deg", "108deg"],
  });

  // Kapak açıldıkça yüzeydeki metalik gölge koyulaşır (3D derinlik hissi)
  const doorShadowOpacity = doorAnim.interpolate({
    inputRange: [0, 0.5, 1],
    outputRange: [0, 0.35, 0.65],
  });

  // İç rafların hafif öne gelme efekti
  const interiorScale = doorAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0.94, 1],
  });

  return (
    <Animated.View
      style={[
        styles.container,
        {
          opacity: fadeOutAnim,
          transform: [{ scale: zoomAnim }],
        },
      ]}
    >
      {/* ==================== BUZDOLABI İÇ KABİNİ (RAFLAR) ==================== */}
      <Animated.View
        style={[
          styles.interiorContainer,
          {
            paddingTop: Math.max(insets.top + 16, 52),
            paddingBottom: Math.max(insets.bottom + 14, 24),
            transform: [{ scale: interiorScale }],
          },
        ]}
      >
        {/* Üst Soğuk LED Işık Paneli */}
        <Animated.View
          style={[
            styles.topLedBar,
            { top: insets.top, opacity: glowAnim },
          ]}
        />
        <Animated.View style={[styles.ambientGlow, { opacity: glowAnim }]} />

        {/* Kabin Üst Başlık */}
        <View style={styles.interiorHeader}>
          <Text style={styles.interiorBrand}>AKILLI MUTFAK</Text>
          <Text style={styles.interiorTemp}>+4°C  •  TAZE BÖLGE</Text>
        </View>

        {/* Raf 1: Üst Cam Raf */}
        <View style={styles.shelfRow}>
          <View style={styles.shelfItemsPlaceholder}>
            <View style={[styles.itemJar, { backgroundColor: "#38bdf8", width: 34, height: 42 }]} />
            <View style={[styles.itemJar, { backgroundColor: "#fbbf24", width: 46, height: 36 }]} />
            <View style={[styles.itemJar, { backgroundColor: "#34d399", width: 38, height: 44 }]} />
          </View>
          <View style={styles.glassShelf}>
            <View style={styles.glassShelfEdge} />
          </View>
        </View>

        {/* Raf 2: Orta Cam Raf */}
        <View style={styles.shelfRow}>
          <View style={styles.shelfItemsPlaceholder}>
            <View style={[styles.itemJar, { backgroundColor: "#f87171", width: 52, height: 34 }]} />
            <View style={[styles.itemJar, { backgroundColor: "#a78bfa", width: 40, height: 46 }]} />
            <View style={[styles.itemJar, { backgroundColor: "#fb923c", width: 44, height: 38 }]} />
          </View>
          <View style={styles.glassShelf}>
            <View style={styles.glassShelfEdge} />
          </View>
        </View>

        {/* Raf 3: Alt Cam Raf */}
        <View style={styles.shelfRow}>
          <View style={styles.shelfItemsPlaceholder}>
            <View style={[styles.itemJar, { backgroundColor: "#4ade80", width: 58, height: 32 }]} />
            <View style={[styles.itemJar, { backgroundColor: "#60a5fa", width: 36, height: 48 }]} />
          </View>
          <View style={styles.glassShelf}>
            <View style={styles.glassShelfEdge} />
          </View>
        </View>

        {/* Alt Sebzelik Çekmeceleri (Çift Bölme) */}
        <View style={styles.crisperRow}>
          <View style={styles.crisperDrawer}>
            <View style={styles.crisperHandle} />
            <Text style={styles.crisperLabel}>SEBZELİK</Text>
          </View>
          <View style={styles.crisperDrawer}>
            <View style={styles.crisperHandle} />
            <Text style={styles.crisperLabel}>KAHVALTILIK</Text>
          </View>
        </View>
      </Animated.View>

      {/* ==================== ÖN ÇİFT ÇELİK KAPAKLAR ==================== */}
      <View pointerEvents="box-none" style={styles.doorsOverlay}>
        <Pressable onPress={triggerOpen} style={styles.doorsPressable}>
          {/* SOL KAPAK (Su Sebili & Dijital Ekranlı) */}
          <Animated.View
            style={[
              styles.doorBase,
              styles.leftDoor,
              {
                width: halfWidth - 1.5,
                transform: [
                  { perspective: 1400 },
                  { translateX: -(halfWidth - 1.5) / 2 },
                  { rotateY: leftDoorRotate },
                  { translateX: (halfWidth - 1.5) / 2 },
                ],
              },
            ]}
          >
            {/* Fırçalanmış Çelik Işık Yansıması */}
            <View style={styles.steelSheenLeft} />

            {/* Dijital Su & Buz Sebili Paneli */}
            <View style={styles.dispenserUnit}>
              <View style={styles.digitalDisplay}>
                <Text style={styles.digitalTempText}>04°C</Text>
                <Text style={styles.digitalSubText}>ECO • FRESH</Text>
              </View>
              <View style={styles.dispenserButtonsRow}>
                <View style={styles.dispBtn} />
                <View style={styles.dispBtn} />
                <View style={styles.dispBtn} />
              </View>
              <View style={styles.dispenserRecess}>
                <View style={styles.waterNozzle} />
                <View style={styles.dispenserLed} />
              </View>
            </View>

            {/* Sol Kapak Dikey Metal Kulp */}
            <View style={styles.leftHandle}>
              <View style={styles.handleHighlight} />
            </View>

            {/* Açılma Esnasında 3D Gölge */}
            <Animated.View
              pointerEvents="none"
              style={[styles.doorDynamicShadow, { opacity: doorShadowOpacity }]}
            />
          </Animated.View>

          {/* SAĞ KAPAK (Siyah Cam InstaView Vitrinli) */}
          <Animated.View
            style={[
              styles.doorBase,
              styles.rightDoor,
              {
                width: halfWidth - 1.5,
                transform: [
                  { perspective: 1400 },
                  { translateX: (halfWidth - 1.5) / 2 },
                  { rotateY: rightDoorRotate },
                  { translateX: -(halfWidth - 1.5) / 2 },
                ],
              },
            ]}
          >
            {/* Fırçalanmış Çelik Işık Yansıması */}
            <View style={styles.steelSheenRight} />

            {/* Sağ Kapak Dikey Metal Kulp */}
            <View style={styles.rightHandle}>
              <View style={styles.handleHighlight} />
            </View>

            {/* InstaView Siyah Çerçeveli Cam Vitrin */}
            <View style={styles.instaViewFrame}>
              <View style={styles.instaViewGlass}>
                <Text style={styles.instaViewLogo}>AKILLI DOLAP</Text>
                {/* Camın arkasından görünen iç raflar silüeti */}
                <View style={styles.miniGlassShelf}>
                  <View style={[styles.miniItem, { backgroundColor: "#38bdf8" }]} />
                  <View style={[styles.miniItem, { backgroundColor: "#fbbf24" }]} />
                </View>
                <View style={styles.miniGlassShelf}>
                  <View style={[styles.miniItem, { backgroundColor: "#f87171", width: 28 }]} />
                  <View style={[styles.miniItem, { backgroundColor: "#34d399" }]} />
                </View>
                <View style={styles.miniGlassShelf}>
                  <View style={[styles.miniItem, { backgroundColor: "#a78bfa", width: 24 }]} />
                  <View style={[styles.miniItem, { backgroundColor: "#fb923c", width: 26 }]} />
                </View>
              </View>
            </View>

            {/* Açılma Esnasında 3D Gölge */}
            <Animated.View
              pointerEvents="none"
              style={[styles.doorDynamicShadow, { opacity: doorShadowOpacity }]}
            />
          </Animated.View>
        </Pressable>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#090d16",
    overflow: "hidden",
  },
  /* --- İÇ KABİN STİLLERİ --- */
  interiorContainer: {
    flex: 1,
    backgroundColor: "#131c2e",
    borderWidth: 10,
    borderColor: "#1e293b",
    paddingHorizontal: 16,
    justifyContent: "space-between",
  },
  topLedBar: {
    position: "absolute",
    left: 20,
    right: 20,
    height: 6,
    backgroundColor: "#e0f2fe",
    borderBottomLeftRadius: 8,
    borderBottomRightRadius: 8,
    shadowColor: "#38bdf8",
    shadowOpacity: 1,
    shadowRadius: 18,
    elevation: 12,
  },
  ambientGlow: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(186, 230, 253, 0.08)",
  },
  interiorHeader: {
    alignItems: "center",
    marginBottom: 8,
  },
  interiorBrand: {
    color: "#e2e8f0",
    fontSize: 13,
    fontWeight: "700",
    letterSpacing: 3,
  },
  interiorTemp: {
    color: "#38bdf8",
    fontSize: 11,
    fontWeight: "600",
    marginTop: 2,
    letterSpacing: 1,
  },
  shelfRow: {
    flex: 1,
    justifyContent: "flex-end",
    marginBottom: 10,
  },
  shelfItemsPlaceholder: {
    flexDirection: "row",
    alignItems: "flex-end",
    justifyContent: "space-around",
    paddingHorizontal: 16,
    marginBottom: 2,
  },
  itemJar: {
    borderTopLeftRadius: 8,
    borderTopRightRadius: 8,
    opacity: 0.85,
  },
  glassShelf: {
    height: 8,
    backgroundColor: "rgba(224, 242, 254, 0.25)",
    borderRadius: 4,
    borderTopWidth: 1.5,
    borderTopColor: "rgba(255, 255, 255, 0.7)",
  },
  glassShelfEdge: {
    height: 3,
    backgroundColor: "rgba(56, 189, 248, 0.45)",
    marginTop: 3,
  },
  crisperRow: {
    flexDirection: "row",
    gap: 10,
    height: 115,
    marginTop: 6,
  },
  crisperDrawer: {
    flex: 1,
    backgroundColor: "rgba(30, 58, 95, 0.55)",
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: "rgba(148, 163, 184, 0.4)",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 12,
  },
  crisperHandle: {
    width: "55%",
    height: 6,
    borderRadius: 3,
    backgroundColor: "rgba(226, 232, 240, 0.6)",
  },
  crisperLabel: {
    color: "#94a3b8",
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 1.5,
  },

  /* --- DIŞ ÇELİK KAPAK STİLLERİ --- */
  doorsOverlay: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 10,
  },
  doorsPressable: {
    flex: 1,
    flexDirection: "row",
    justifyContent: "space-between",
  },
  doorBase: {
    height: "100%",
    backgroundColor: "#9ca3af",
    borderTopWidth: 2,
    borderBottomWidth: 3,
    borderColor: "#d1d5db",
    justifyContent: "center",
    overflow: "hidden",
  },
  leftDoor: {
    borderRightWidth: 1,
    borderRightColor: "#4b5563",
  },
  rightDoor: {
    borderLeftWidth: 1,
    borderLeftColor: "#4b5563",
  },
  steelSheenLeft: {
    position: "absolute",
    top: 0,
    bottom: 0,
    left: "28%",
    width: "24%",
    backgroundColor: "rgba(255, 255, 255, 0.22)",
  },
  steelSheenRight: {
    position: "absolute",
    top: 0,
    bottom: 0,
    right: "28%",
    width: "24%",
    backgroundColor: "rgba(255, 255, 255, 0.22)",
  },
  doorDynamicShadow: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "#000000",
  },

  /* --- DİKEY METAL KULPLAR --- */
  leftHandle: {
    position: "absolute",
    right: 10,
    top: "14%",
    bottom: "10%",
    width: 14,
    borderRadius: 7,
    backgroundColor: "#d1d5db",
    borderWidth: 1,
    borderColor: "#6b7280",
    shadowColor: "#000",
    shadowOffset: { width: -3, height: 2 },
    shadowOpacity: 0.4,
    shadowRadius: 4,
    elevation: 6,
    overflow: "hidden",
  },
  rightHandle: {
    position: "absolute",
    left: 10,
    top: "14%",
    bottom: "10%",
    width: 14,
    borderRadius: 7,
    backgroundColor: "#d1d5db",
    borderWidth: 1,
    borderColor: "#6b7280",
    shadowColor: "#000",
    shadowOffset: { width: 3, height: 2 },
    shadowOpacity: 0.4,
    shadowRadius: 4,
    elevation: 6,
    overflow: "hidden",
  },
  handleHighlight: {
    width: 4,
    height: "100%",
    backgroundColor: "rgba(255,255,255,0.75)",
    marginLeft: 3,
  },

  /* --- SOL KAPAK SU SEBİLİ & DİJİTAL EKRAN --- */
  dispenserUnit: {
    width: "66%",
    alignSelf: "center",
    marginRight: 16,
    backgroundColor: "#78808c",
    borderRadius: 10,
    padding: 8,
    borderWidth: 1.5,
    borderColor: "#4b5563",
    shadowColor: "#000",
    shadowOpacity: 0.25,
    shadowRadius: 4,
  },
  digitalDisplay: {
    backgroundColor: "#0f172a",
    borderRadius: 6,
    paddingVertical: 8,
    paddingHorizontal: 6,
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#334155",
  },
  digitalTempText: {
    color: "#38bdf8",
    fontSize: 16,
    fontWeight: "800",
    letterSpacing: 1,
  },
  digitalSubText: {
    color: "#94a3b8",
    fontSize: 8,
    fontWeight: "600",
    marginTop: 2,
  },
  dispenserButtonsRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginVertical: 7,
    paddingHorizontal: 4,
  },
  dispBtn: {
    width: 22,
    height: 7,
    borderRadius: 3,
    backgroundColor: "#cbd5e1",
  },
  dispenserRecess: {
    height: 86,
    backgroundColor: "#374151",
    borderRadius: 6,
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 6,
    borderTopWidth: 3,
    borderTopColor: "#1f2937",
  },
  waterNozzle: {
    width: 16,
    height: 12,
    backgroundColor: "#9ca3af",
    borderBottomLeftRadius: 4,
    borderBottomRightRadius: 4,
  },
  dispenserLed: {
    width: "80%",
    height: 3,
    backgroundColor: "#e0f2fe",
    borderRadius: 2,
  },

  /* --- SAĞ KAPAK INSTAVIEW CAM VİTRİN --- */
  instaViewFrame: {
    width: "66%",
    height: "62%",
    alignSelf: "center",
    marginLeft: 18,
    backgroundColor: "#090d16",
    borderRadius: 10,
    padding: 8,
    borderWidth: 2,
    borderColor: "#1f2937",
    shadowColor: "#000",
    shadowOpacity: 0.45,
    shadowRadius: 6,
  },
  instaViewGlass: {
    flex: 1,
    backgroundColor: "#17253b",
    borderRadius: 6,
    padding: 8,
    justifyContent: "space-between",
    borderWidth: 1,
    borderColor: "rgba(125, 211, 252, 0.3)",
  },
  instaViewLogo: {
    color: "#e2e8f0",
    fontSize: 8,
    fontWeight: "700",
    alignSelf: "flex-end",
    letterSpacing: 0.8,
  },
  miniGlassShelf: {
    borderBottomWidth: 2,
    borderBottomColor: "rgba(224, 242, 254, 0.65)",
    flexDirection: "row",
    justifyContent: "space-around",
    alignItems: "flex-end",
    paddingBottom: 2,
    height: 44,
  },
  miniItem: {
    width: 20,
    height: 24,
    borderTopLeftRadius: 5,
    borderTopRightRadius: 5,
    opacity: 0.9,
  },
});