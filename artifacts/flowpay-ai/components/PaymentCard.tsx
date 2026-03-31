import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import React from "react";
import {
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { useColors } from "@/hooks/useColors";
import { StatusBadge } from "@/components/StatusBadge";
import { TokenBadge } from "@/components/TokenBadge";
import type { Payment } from "@/context/PaymentsContext";

interface Props {
  payment: Payment;
  onPress?: () => void;
  onComplete?: () => void;
  onCancel?: () => void;
}

function formatDate(iso: string) {
  const d = new Date(iso);
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });
}

export function PaymentCard({ payment, onPress, onComplete, onCancel }: Props) {
  const colors = useColors();

  const handleComplete = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    onComplete?.();
  };

  const handleCancel = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    onCancel?.();
  };

  return (
    <TouchableOpacity
      activeOpacity={0.8}
      onPress={onPress}
      style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}
    >
      <View style={styles.row}>
        <TokenBadge token={payment.token} size="md" />
        <View style={styles.info}>
          <View style={styles.topRow}>
            <Text style={[styles.amount, { color: colors.foreground }]}>
              {payment.amount} {payment.token}
            </Text>
            <StatusBadge status={payment.status} />
          </View>
          <Text style={[styles.recipient, { color: colors.mutedForeground }]} numberOfLines={1}>
            {payment.recipientLabel
              ? `To ${payment.recipientLabel}`
              : `To ${payment.recipient.slice(0, 12)}...`}
          </Text>
          {payment.note && (
            <Text style={[styles.note, { color: colors.surfaceForeground }]} numberOfLines={1}>
              {payment.note}
            </Text>
          )}
          <View style={styles.metaRow}>
            {payment.isRecurring && (
              <View style={[styles.chip, { backgroundColor: colors.primary + "22" }]}>
                <Feather name="repeat" size={10} color={colors.primary} />
                <Text style={[styles.chipText, { color: colors.primary }]}>
                  {payment.recurringInterval}
                </Text>
              </View>
            )}
            {payment.scheduledAt && payment.status === "scheduled" && (
              <Text style={[styles.date, { color: colors.mutedForeground }]}>
                {formatDate(payment.scheduledAt)}
              </Text>
            )}
          </View>
        </View>
      </View>

      {(payment.status === "pending" || payment.status === "scheduled") && (
        <View style={[styles.actions, { borderTopColor: colors.border }]}>
          <TouchableOpacity
            style={[styles.actionBtn, { backgroundColor: colors.success + "1A" }]}
            onPress={handleComplete}
          >
            <Feather name="check" size={14} color={colors.success} />
            <Text style={[styles.actionLabel, { color: colors.success }]}>Send</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.actionBtn, { backgroundColor: colors.destructive + "1A" }]}
            onPress={handleCancel}
          >
            <Feather name="x" size={14} color={colors.destructive} />
            <Text style={[styles.actionLabel, { color: colors.destructive }]}>Cancel</Text>
          </TouchableOpacity>
        </View>
      )}
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 14,
    borderWidth: 1,
    marginHorizontal: 16,
    marginVertical: 5,
    overflow: "hidden",
  },
  row: {
    flexDirection: "row",
    alignItems: "flex-start",
    padding: 14,
    gap: 12,
  },
  info: { flex: 1, gap: 3 },
  topRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  amount: {
    fontSize: 17,
    fontFamily: "Inter_700Bold",
  },
  recipient: {
    fontSize: 13,
    fontFamily: "Inter_400Regular",
  },
  note: {
    fontSize: 12,
    fontFamily: "Inter_400Regular",
  },
  metaRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginTop: 4,
  },
  chip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 6,
  },
  chipText: {
    fontSize: 11,
    fontFamily: "Inter_500Medium",
    textTransform: "capitalize",
  },
  date: {
    fontSize: 11,
    fontFamily: "Inter_400Regular",
  },
  actions: {
    flexDirection: "row",
    borderTopWidth: 1,
    padding: 8,
    gap: 8,
  },
  actionBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 5,
    paddingVertical: 8,
    borderRadius: 8,
  },
  actionLabel: {
    fontSize: 13,
    fontFamily: "Inter_600SemiBold",
  },
});
