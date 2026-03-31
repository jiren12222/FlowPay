import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { useColors } from "@/hooks/useColors";
import type { PaymentStatus } from "@/context/PaymentsContext";

interface Props {
  status: PaymentStatus;
}

export function StatusBadge({ status }: Props) {
  const colors = useColors();

  const config: Record<PaymentStatus, { label: string; color: string; bg: string }> = {
    pending: { label: "Pending", color: colors.warning, bg: colors.warning + "22" },
    scheduled: { label: "Scheduled", color: colors.accent, bg: colors.accent + "22" },
    completed: { label: "Completed", color: colors.success, bg: colors.success + "22" },
    failed: { label: "Failed", color: colors.destructive, bg: colors.destructive + "22" },
    cancelled: { label: "Cancelled", color: colors.mutedForeground, bg: colors.muted },
  };

  const { label, color, bg } = config[status];

  return (
    <View style={[styles.badge, { backgroundColor: bg }]}>
      <Text style={[styles.label, { color }]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    alignSelf: "flex-start",
  },
  label: {
    fontSize: 11,
    fontFamily: "Inter_600SemiBold",
    letterSpacing: 0.3,
  },
});
