import React, { useCallback, useEffect, useRef } from "react";
import {
  Animated,
  Dimensions,
  Easing,
  StyleSheet,
  Text,
  View,
} from "react-native";

const { width: SCREEN_WIDTH } = Dimensions.get("window");

interface FridgeIntroAnimationProps {
  onFinish: () => void;
}

export function FridgeIntroAnimation({ onFinish }: FridgeIntroAnimationProps) {
  const doorAnim = useRef(new Animated.Value(0)).current;
  const glowAnim = useRef(new Animated.Value(0)).current;
  const zoomAnim = useRef(new Animated.Value(1)).current;
  const fadeOutAnim = useRef(new Animated.Value(1)).current;

  const startedRef = useRef(false);
  const finishedRef = useRef(false);

  const completeIntro = useCallback(() => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    onFinish();
  }, [onFinish]);

  const triggerOpen = useCallback(() => {
    if (startedRef.current) return;
    startedRef.current = true;

    Animated.sequence([
      Animated.parallel([
        Animated.timing(doorAnim, {
          toValue: 1,
          duration: 1250,
          easing: Easing.bezier(0.22, 1, 0.36, 1),
          useNativeDriver: true,
        }),
        Animated.timing(glowAnim, {
          toValue: 1,
          duration: 850,
          easing: Easing.out(Easing.quad),
          useNativeDriver: true,
        }),
      ]),
      Animated.parallel([
        Animated.timing(zoomAnim, {
          toValue: 1.12,
          duration: 550,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.timing(fadeOutAnim, {
          toValue: 0,
          duration: 450,
          delay: 100,
          useNativeDriver: true,
        }),
      ]),
    ]).start(() => {
      completeIntro();
    });
  }, [completeIntro, doorAnim, fadeOutAnim, glowAnim, zoomAnim]);

  useEffect(() => {
    const openTimer = setTimeout(() => {
      triggerOpen();
    }, 550);

    const fallbackTimer = setTimeout(() => {
      completeIntro();
    }, 3200);

    return () => {
      clearTimeout(openTimer);
      clearTimeout(fallbackTimer);
    };
  }, [completeIntro, triggerOpen]);

  const doorWidth = SCREEN_WIDTH / 2;

  const leftDoorRotate = doorAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ["0deg", "-96deg"],
  });

  const rightDoorRotate = doorAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ["0deg", "96deg"],
  });

  const leftDoorShift = doorAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0, -28],
  });

  const rightDoorShift = doorAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0, 28],
  });

  const doorOpacity = doorAnim.interpolate({
    inputRange: [0, 0.78, 1],
    outputRange: [1, 1, 0],
  });

  const doorShadowOpacity = doorAnim.interpolate({
    inputRange: [0, 0.5, 1],
    outputRange: [0, 0.3, 0.6],
  });

  const interiorScale = doorAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0.95, 1],
  });

  return (
    <Animated.View
      style={[
        styles.root,
        {
          opacity: fadeOutAnim,
          transform: [{ scale: zoomAnim }],
        },
      ]}
    >
      {/* ==================== BUZDOLABI İÇ KABİNİ ==================== */}
      <Animated.View
        style={[
          styles.interiorContainer,
          { transform: [{ scale: interiorScale }] },
        ]}
      >
        <Animated.View style={[styles.topLedBar, { opacity: glowAnim }]} />
        <Animated.View style={[styles.ambientGlow, { opacity: glowAnim }]} />

        <View style={styles.interiorHeader}>
          <Text style={styles.interiorBrand}>AKILLI MUTFAK</Text>
          <Text style={styles.interiorTemp}>+4°C  •  TAZE BÖLGE</Text>
        </View>

        <View style={styles.shelfRow}>
          <View style={styles.shelfItemsRow}>
            <View style={[styles.itemBox, { backgroundColor: "#38bdf8", width: 34, height: 42 }]} />
            <View style={[styles.itemBox, { backgroundColor: "#fbbf24", width: 46, height: 34 }]} />
            <View style={[styles.itemBox, { backgroundColor: "#34d399", width: 38, height: 46 }]} />
          </View>
          <View style={styles.glassShelf}>
            <View style={styles.glassShelfGlow} />
          </View>
        </View>

        <View style={styles.shelfRow}>
          <View style={styles.shelfItemsRow}>
            <View style={[styles.itemBox, { backgroundColor: "#f87171", width: 50, height: 34 }]} />
            <View style={[styles.itemBox, { backgroundColor: "#a78bfa", width: 38, height: 46 }]} />
            <View style={[styles.itemBox, { backgroundColor: "#fb923c", width: 44, height: 38 }]} />
          </View>
          <View style={styles.glassShelf}>
            <View style={styles.glassShelfGlow} />
          </View>
        </View>

        <View style={styles.shelfRow}>
          <View style={styles.shelfItemsRow}>
            <View style={[styles.itemBox, { backgroundColor: "#4ade80", width: 56, height: 32 }]} />
            <View style={[styles.itemBox, { backgroundColor: "#60a5fa", width: 38, height: 48 }]} />
          </View>
          <View style={styles.glassShelf}>
            <View style={styles.glassShelfGlow} />
          </View>
        </View>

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

      {/* ==================== ÇİFT ÇELİK KAPAKLAR ==================== */}
      <View
        style={styles.doorsLayer}
        onStartShouldSetResponder={() => true}
        onResponderRelease={triggerOpen}
      >
        <Animated.View
          style={[
            styles.doorBase,
            styles.leftDoor,
            {
              width: doorWidth - 1,
              opacity: doorOpacity,
              transform: [
                { perspective: 1200 },
                { translateX: leftDoorShift },
                { translateX: -(doorWidth - 1) / 2 },
                { rotateY: leftDoorRotate },
                { translateX: (doorWidth - 1) / 2 },
              ],
            },
          ]}
        >
          <View style={styles.steelSheenLeft} />

          <View style={styles.dispenserBox}>
            <View style={styles.digitalScreen}>
              <Text style={styles.digitalTemp}>04°C</Text>
              <Text style={styles.digitalMode}>ECO • FRESH</Text>
            </View>
            <View style={styles.buttonStrip}>
              <View style={styles.miniBtn} />
              <View style={styles.miniBtn} />
              <View style={styles.miniBtn} />
            </View>
            <View style={styles.waterRecess}>
              <View style={styles.nozzle} />
              <View style={styles.trayLine} />
            </View>
          </View>

          <View style={styles.leftHandle}>
            <View style={styles.handleShine} />
          </View>

          <Animated.View
            pointerEvents="none"
            style={[styles.doorShadow, { opacity: doorShadowOpacity }]}
          />
        </Animated.View>

        <Animated.View
          style={[
            styles.doorBase,
            styles.rightDoor,
            {
              width: doorWidth - 1,
              opacity: doorOpacity,
              transform: [
                { perspective: 1200 },
                { translateX: rightDoorShift },
                { translateX: (doorWidth - 1) / 2 },
                { rotateY: rightDoorRotate },
                { translateX: -(doorWidth - 1) / 2 },
              ],
            },
          ]}
        >
          <View style={styles.steelSheenRight} />

          <View style={styles.rightHandle}>
            <View style={styles.handleShine} />
          </View>

          <View style={styles.showcaseFrame}>
            <View style={styles.showcaseGlass}>
              <Text style={styles.showcaseTitle}>AKILLI DOLAP</Text>

              <View style={styles.showcaseShelf}>
                <View style={[styles.showcaseItem, { backgroundColor: "#38bdf8" }]} />
                <View style={[styles.showcaseItem, { backgroundColor: "#fbbf24" }]} />
              </View>
              <View style={styles.showcaseShelf}>
                <View style={[styles.showcaseItem, { backgroundColor: "#f87171", width: 26 }]} />
                <View style={[styles.showcaseItem, { backgroundColor: "#34d399" }]} />
              </View>
              <View style={styles.showcaseShelf}>
                <View style={[styles.showcaseItem, { backgroundColor: "#a78bfa", width: 22 }]} />
                <View style={[styles.showcaseItem, { backgroundColor: "#fb923c", width: 26 }]} />
              </View>
            </View>
          </View>

          <Animated.View
            pointerEvents="none"
            style={[styles.doorShadow, { opacity: doorShadowOpacity }]}
          />
        </Animated.View>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: "#090d16",
    overflow: "hidden",
  },
  interiorContainer: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "#131c2e",
    borderWidth: 8,
    borderColor: "#1e293b",
    paddingTop: 56,
    paddingBottom: 28,
    paddingHorizontal: 16,
    justifyContent: "space-between",
  },
  topLedBar: {
    position: "absolute",
    top: 46,
    left: 24,
    right: 24,
    height: 5,
    backgroundColor: "#e0f2fe",
    borderRadius: 4,
    shadowColor: "#38bdf8",
    shadowOpacity: 1,
    shadowRadius: 14,
    elevation: 10,
  },
  ambientGlow: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(186, 230, 253, 0.07)",
  },
  interiorHeader: {
    alignItems: "center",
    marginBottom: 4,
  },
  interiorBrand: {
    color: "#f1f5f9",
    fontSize: 13,
    fontWeight: "800",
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
    marginBottom: 8,
  },
  shelfItemsRow: {
    flexDirection: "row",
    alignItems: "flex-end",
    justifyContent: "space-around",
    paddingHorizontal: 18,
    marginBottom: 3,
  },
  itemBox: {
    borderTopLeftRadius: 8,
    borderTopRightRadius: 8,
    opacity: 0.9,
  },
  glassShelf: {
    height: 8,
    backgroundColor: "rgba(224, 242, 254, 0.25)",
    borderRadius: 4,
    borderTopWidth: 1.5,
    borderTopColor: "rgba(255, 255, 255, 0.7)",
  },
  glassShelfGlow: {
    height: 3,
    backgroundColor: "rgba(56, 189, 248, 0.45)",
    marginTop: 3,
  },
  crisperRow: {
    flexDirection: "row",
    gap: 10,
    height: 104,
    marginTop: 4,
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
    width: "52%",
    height: 5,
    borderRadius: 3,
    backgroundColor: "rgba(226, 232, 240, 0.65)",
  },
  crisperLabel: {
    color: "#94a3b8",
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 1.4,
  },
  doorsLayer: {
    ...StyleSheet.absoluteFillObject,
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
    borderRightColor: "#374151",
  },
  rightDoor: {
    borderLeftWidth: 1,
    borderLeftColor: "#374151",
  },
  steelSheenLeft: {
    position: "absolute",
    top: 0,
    bottom: 0,
    left: "24%",
    width: "22%",
    backgroundColor: "rgba(255, 255, 255, 0.2)",
  },
  steelSheenRight: {
    position: "absolute",
    top: 0,
    bottom: 0,
    right: "24%",
    width: "22%",
    backgroundColor: "rgba(255, 255, 255, 0.2)",
  },
  doorShadow: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "#000000",
  },
  leftHandle: {
    position: "absolute",
    right: 10,
    top: "16%",
    bottom: "12%",
    width: 12,
    borderRadius: 6,
    backgroundColor: "#e5e7eb",
    borderWidth: 1,
    borderColor: "#6b7280",
    overflow: "hidden",
  },
  rightHandle: {
    position: "absolute",
    left: 10,
    top: "16%",
    bottom: "12%",
    width: 12,
    borderRadius: 6,
    backgroundColor: "#e5e7eb",
    borderWidth: 1,
    borderColor: "#6b7280",
    overflow: "hidden",
  },
  handleShine: {
    width: 3,
    height: "100%",
    backgroundColor: "rgba(255, 255, 255, 0.85)",
    marginLeft: 3,
  },
  dispenserBox: {
    marginLeft: 14,
    marginRight: 30,
    backgroundColor: "#78808c",
    borderRadius: 10,
    padding: 8,
    borderWidth: 1.5,
    borderColor: "#4b5563",
  },
  digitalScreen: {
    backgroundColor: "#0f172a",
    borderRadius: 6,
    paddingVertical: 8,
    paddingHorizontal: 6,
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#334155",
  },
  digitalTemp: {
    color: "#38bdf8",
    fontSize: 15,
    fontWeight: "800",
    letterSpacing: 1,
  },
  digitalMode: {
    color: "#94a3b8",
    fontSize: 8,
    fontWeight: "600",
    marginTop: 2,
  },
  buttonStrip: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginVertical: 7,
    paddingHorizontal: 4,
  },
  miniBtn: {
    width: 20,
    height: 6,
    borderRadius: 3,
    backgroundColor: "#cbd5e1",
  },
  waterRecess: {
    height: 82,
    backgroundColor: "#374151",
    borderRadius: 6,
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 6,
    borderTopWidth: 3,
    borderTopColor: "#1f2937",
  },
  nozzle: {
    width: 14,
    height: 11,
    backgroundColor: "#9ca3af",
    borderBottomLeftRadius: 4,
    borderBottomRightRadius: 4,
  },
  trayLine: {
    width: "78%",
    height: 3,
    backgroundColor: "#e0f2fe",
    borderRadius: 2,
  },
  showcaseFrame: {
    marginLeft: 30,
    marginRight: 14,
    height: "58%",
    backgroundColor: "#090d16",
    borderRadius: 10,
    padding: 7,
    borderWidth: 2,
    borderColor: "#1f2937",
  },
  showcaseGlass: {
    flex: 1,
    backgroundColor: "#17253b",
    borderRadius: 6,
    padding: 8,
    justifyContent: "space-between",
    borderWidth: 1,
    borderColor: "rgba(125, 211, 252, 0.3)",
  },
  showcaseTitle: {
    color: "#e2e8f0",
    fontSize: 8,
    fontWeight: "700",
    alignSelf: "flex-end",
    letterSpacing: 0.8,
  },
  showcaseShelf: {
    borderBottomWidth: 2,
    borderBottomColor: "rgba(224, 242, 254, 0.65)",
    flexDirection: "row",
    justifyContent: "space-around",
    alignItems: "flex-end",
    paddingBottom: 2,
    height: 40,
  },
  showcaseItem: {
    width: 18,
    height: 22,
    borderTopLeftRadius: 5,
    borderTopRightRadius: 5,
    opacity: 0.9,
  },
});