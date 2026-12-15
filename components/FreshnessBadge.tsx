import { Text, View } from "react-native";

import type { FreshnessStatus } from "@/lib/types";

const STYLE: Record<FreshnessStatus, { wrap: string; dot: string; text: string; label: string }> = {
  urgent: {
    wrap: "bg-[#FEF2F2] border border-[#FECACA]",
    dot: "bg-[#EF4444]",
    text: "text-[#DC2626]",
    label: "BUGÜN YE!",
  },
  expiring_soon: {
    wrap: "bg-[#FFF7ED] border border-[#FED7AA]",
    dot: "bg-[#F97316]",
    text: "text-[#EA580C]",
    label: "YARIN BİTİYOR",
  },
  fresh: {
    wrap: "bg-[#FEFCE8] border border-[#FDE047]",
    dot: "bg-[#EAB308]",
    text: "text-[#A16207]",
    label: "TAZE",
  },
};

export function FreshnessBadge({ status }: { status: FreshnessStatus }) {
  const tone = STYLE[status];
  return (
    <View className={`flex-row items-center gap-1.5 rounded-full px-3 py-1 ${tone.wrap}`}>
      <View className={`h-2.5 w-2.5 rounded-full ${tone.dot}`} />
      <Text className={`text-[11px] font-extrabold tracking-wide ${tone.text}`}>{tone.label}</Text>
    </View>
  );
}