import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import React, { useRef, useState } from "react";
import {
  ActivityIndicator,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { useColors } from "@/hooks/useColors";

interface Props {
  onSubmit: (text: string) => Promise<void>;
  placeholder?: string;
}

const EXAMPLES = [
  "Send 100 USDT to Alice for rent",
  "Pay 0.05 ETH to Bob weekly",
  "Transfer 250 USDC to savings tomorrow",
  "Send 10 SOL to my DeFi wallet",
];

export function AIInputBar({ onSubmit, placeholder }: Props) {
  const colors = useColors();
  const [text, setText] = useState("");
  const [loading, setLoading] = useState(false);
  const inputRef = useRef<TextInput>(null);

  const handleSubmit = async () => {
    const trimmed = text.trim();
    if (!trimmed || loading) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    setLoading(true);
    try {
      await onSubmit(trimmed);
      setText("");
    } finally {
      setLoading(false);
    }
  };

  const handleExample = (ex: string) => {
    setText(ex);
    inputRef.current?.focus();
  };

  return (
    <View style={styles.container}>
      <Text style={[styles.sectionLabel, { color: colors.mutedForeground }]}>
        Try asking:
      </Text>
      <View style={styles.examples}>
        {EXAMPLES.map((ex) => (
          <TouchableOpacity
            key={ex}
            onPress={() => handleExample(ex)}
            style={[styles.exampleChip, { backgroundColor: colors.surface, borderColor: colors.border }]}
          >
            <Text style={[styles.exampleText, { color: colors.surfaceForeground }]} numberOfLines={1}>
              {ex}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      <View style={[styles.inputRow, { backgroundColor: colors.surface, borderColor: colors.border }]}>
        <Feather name="cpu" size={18} color={colors.accent} style={{ marginLeft: 4 }} />
        <TextInput
          ref={inputRef}
          value={text}
          onChangeText={setText}
          placeholder={placeholder ?? "Describe a payment in plain English..."}
          placeholderTextColor={colors.mutedForeground}
          style={[styles.input, { color: colors.foreground }]}
          multiline
          returnKeyType="done"
          onSubmitEditing={handleSubmit}
        />
        <TouchableOpacity
          onPress={handleSubmit}
          disabled={!text.trim() || loading}
          style={[
            styles.sendBtn,
            {
              backgroundColor: text.trim() && !loading ? colors.primary : colors.muted,
            },
          ]}
        >
          {loading ? (
            <ActivityIndicator size="small" color={colors.primaryForeground} />
          ) : (
            <Feather name="send" size={16} color={colors.primaryForeground} />
          )}
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: 10 },
  sectionLabel: {
    fontSize: 12,
    fontFamily: "Inter_500Medium",
    marginLeft: 2,
  },
  examples: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
  },
  exampleChip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 20,
    borderWidth: 1,
    maxWidth: 200,
  },
  exampleText: {
    fontSize: 12,
    fontFamily: "Inter_400Regular",
  },
  inputRow: {
    flexDirection: "row",
    alignItems: "flex-end",
    borderRadius: 14,
    borderWidth: 1,
    padding: 10,
    gap: 8,
  },
  input: {
    flex: 1,
    fontSize: 15,
    fontFamily: "Inter_400Regular",
    maxHeight: 100,
    minHeight: 36,
    paddingVertical: 4,
  },
  sendBtn: {
    width: 38,
    height: 38,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
});
