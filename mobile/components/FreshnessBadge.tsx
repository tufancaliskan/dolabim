import { Text, View } from "react-native";

import { FRESHNESS_LABEL } from "@/lib/labels";
import type { FreshnessStatus } from "@/lib/types";

const STYLE: Record<FreshnessStatus, { wrap: string; text: string }> = {
  fresh: { wrap: "bg-emerald-500/15", text: "text-emerald-300" },
  expiring_soon: { wrap: "bg-amber-400/15", text: "text-amber-200" },
  urgent: { wrap: "bg-red-500/15", text: "text-red-300" },
};

export function FreshnessBadge({ status }: { status: FreshnessStatus }) {
  const tone = STYLE[status];
  return (
    <View className={`rounded-full px-2.5 py-1 ${tone.wrap}`}>
      <Text className={`text-xs font-semibold ${tone.text}`}>{FRESHNESS_LABEL[status]}</Text>
    </View>
  );
}
