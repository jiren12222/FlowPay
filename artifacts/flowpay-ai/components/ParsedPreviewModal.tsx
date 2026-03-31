import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import React from "react";
import {
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useColors } from "@/hooks/useColors";
import { TokenBadge } from "@/components/TokenBadge";
import type { ParsedPayment } from "@/context/PaymentsContext";

interface Props {
  visible: boolean;
  parsed: ParsedPayment | null;
  rawText: string;
  onConfirm: () => void;
  onDismiss: () => void;
}

function Row({ label, value }: { label: string; value: string }) {
  const colors = useColors();
  return (
    <View style={styles.row}>
      <Text style={[styles.rowLabel, { color: colors.mutedForeground }]}>{label}</Text>
      <Text style={[styles.rowValue, { color: colors.foreground }]}>{value}</Text>
    </View>
  );
}

export function ParsedPreviewModal({ visible, parsed, rawText, onConfirm, onDismiss }: Props) {
  const colors = useColors();
  const insets = useSafeAreaInsets();

  if (!parsed) return null;

  const handleConfirm = () => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    onConfirm();
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onDismiss}
    >
      <TouchableOpacity style={styles.overlay} onPress={onDismiss} activeOpacity={1} />
      <View
        style={[
          styles.sheet,
          {
            backgroundColor: colors.card,
            paddingBottom: insets.bottom + 16,
          },
        ]}
      >
        <View style={[styles.handle, { backgroundColor: colors.border }]} />

        <View style={styles.header}>
          <TokenBadge token={parsed.token} size="lg" />
          <View style={styles.headerText}>
            <Text style={[styles.bigAmount, { color: colors.foreground }]}>
              {parsed.amount} {parsed.token}
            </Text>
            <Text style={[styles.headerSub, { color: colors.mutedForeground }]}>
              AI-parsed payment
            </Text>
          </View>
        </View>

        <View style={[styles.divider, { backgroundColor: colors.border }]} />

        <ScrollView style={styles.details} showsVerticalScrollIndicator={false}>
          <Row
            label="Recipient"
            value={
              parsed.recipientLabel
                ? `${parsed.recipientLabel} (${parsed.recipient.slice(0, 10)}...)`
                : parsed.recipient
            }
          />
          {parsed.note && <Row label="Note" value={parsed.note} />}
          {parsed.network && <Row label="Network" value={parsed.network} />}
          {parsed.isRecurring && (
            <Row
              label="Recurring"
              value={`Every ${parsed.recurringInterval}`}
            />
          )}
          {parsed.scheduledAt && (
            <Row
              label={parsed.isRecurring ? "First run" : "Scheduled"}
              value={new Date(parsed.scheduledAt).toLocaleString()}
            />
          )}

          <View style={[styles.rawBox, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <Text style={[styles.rawLabel, { color: colors.mutedForeground }]}>Original text</Text>
            <Text style={[styles.rawText, { color: colors.surfaceForeground }]}>{rawText}</Text>
          </View>
        </ScrollView>

        <View style={styles.btns}>
          <TouchableOpacity
            onPress={onDismiss}
            style={[styles.btn, { backgroundColor: colors.surface }]}
          >
            <Text style={[styles.btnLabel, { color: colors.foreground }]}>Edit</Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={handleConfirm}
            style={[styles.btn, styles.primaryBtn, { backgroundColor: colors.primary }]}
          >
            <Feather name="check" size={16} color={colors.primaryForeground} />
            <Text style={[styles.btnLabel, { color: colors.primaryForeground }]}>Confirm</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: "#00000066",
  },
  sheet: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 20,
    gap: 16,
  },
  handle: {
    width: 36,
    height: 4,
    borderRadius: 2,
    alignSelf: "center",
    marginBottom: 4,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: 16,
  },
  headerText: { gap: 2 },
  bigAmount: {
    fontSize: 28,
    fontFamily: "Inter_700Bold",
  },
  headerSub: {
    fontSize: 13,
    fontFamily: "Inter_400Regular",
  },
  divider: { height: 1 },
  details: { maxHeight: 260 },
  row: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingVertical: 10,
    gap: 16,
  },
  rowLabel: {
    fontSize: 14,
    fontFamily: "Inter_400Regular",
  },
  rowValue: {
    fontSize: 14,
    fontFamily: "Inter_500Medium",
    flex: 1,
    textAlign: "right",
  },
  rawBox: {
    borderRadius: 10,
    borderWidth: 1,
    padding: 12,
    marginTop: 8,
    gap: 4,
  },
  rawLabel: {
    fontSize: 11,
    fontFamily: "Inter_500Medium",
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  rawText: {
    fontSize: 13,
    fontFamily: "Inter_400Regular",
    fontStyle: "italic",
  },
  btns: {
    flexDirection: "row",
    gap: 10,
  },
  btn: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    flexDirection: "row",
    gap: 6,
  },
  primaryBtn: {},
  btnLabel: {
    fontSize: 16,
    fontFamily: "Inter_600SemiBold",
  },
});
