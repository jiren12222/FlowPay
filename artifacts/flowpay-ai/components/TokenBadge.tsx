import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { useColors } from "@/hooks/useColors";
import type { TokenType } from "@/context/PaymentsContext";

interface Props {
  token: TokenType;
  size?: "sm" | "md" | "lg";
}

const TOKEN_SYMBOLS: Record<TokenType, string> = {
  USDT: "₮",
  USDC: "$",
  ETH: "Ξ",
  SOL: "◎",
};

export function TokenBadge({ token, size = "md" }: Props) {
  const colors = useColors();

  const tokenColor: Record<TokenType, string> = {
    USDT: colors.usdt,
    USDC: colors.usdc,
    ETH: colors.eth,
    SOL: colors.sol,
  };

  const sizeMap = { sm: 28, md: 36, lg: 48 };
  const fontSizeMap = { sm: 13, md: 16, lg: 22 };
  const dim = sizeMap[size];
  const fontSize = fontSizeMap[size];

  return (
    <View
      style={[
        styles.badge,
        {
          width: dim,
          height: dim,
          borderRadius: dim / 2,
          backgroundColor: tokenColor[token] + "22",
          borderColor: tokenColor[token] + "55",
        },
      ]}
    >
      <Text style={[styles.symbol, { fontSize, color: tokenColor[token] }]}>
        {TOKEN_SYMBOLS[token]}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
  },
  symbol: {
    fontFamily: "Inter_700Bold",
  },
});
