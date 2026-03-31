import React, { useState, useCallback } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  RefreshControl,
  Platform,
} from "react-native";
import * as Clipboard from "expo-clipboard";
import { Feather } from "@expo/vector-icons";
import QRCode from "react-native-qrcode-svg";
import { useGetWallet } from "@workspace/api-client-react";
import { useColors } from "@/hooks/useColors";

const NETWORK_LABELS: Record<string, string> = {
  "mainnet-beta": "Mainnet",
  devnet: "Devnet",
  testnet: "Testnet",
};

export default function WalletScreen() {
  const colors = useColors();
  const queryClient = useQueryClient();
  const [refreshing, setRefreshing] = useState(false);
  const [copied, setCopied] = useState(false);
  const [keyCopied, setKeyCopied] = useState(false);

  const {
    data: wallet,
    isLoading,
    isError,
    refetch,
  } = useGetWallet({
    query: {
      refetchInterval: 30_000,
      retry: 3,
    },
  });

  const handleRefresh = useCallback(async () => {
    setRefreshing(true);
    await refetch();
    setRefreshing(false);
  }, [refetch]);

  const copyAddress = useCallback(async () => {
    if (!wallet?.address) return;
    await Clipboard.setStringAsync(wallet.address);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }, [wallet?.address]);

  const copyPrivateKey = useCallback(async () => {
    if (!wallet?.privateKeyExport) return;
    Alert.alert(
      "Copy Private Key",
      "This key controls your wallet. Save it immediately as WALLET_PRIVATE_KEY in Replit Secrets, then never share it with anyone.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Copy Key",
          style: "destructive",
          onPress: async () => {
            await Clipboard.setStringAsync(wallet.privateKeyExport!);
            setKeyCopied(true);
            setTimeout(() => setKeyCopied(false), 3000);
          },
        },
      ]
    );
  }, [wallet?.privateKeyExport]);

  const s = styles(colors);

  if (isLoading) {
    return (
      <View style={s.center}>
        <ActivityIndicator size="large" color={colors.primary} />
        <Text style={s.loadingText}>Loading wallet...</Text>
      </View>
    );
  }

  if (isError || !wallet) {
    return (
      <View style={s.center}>
        <Feather name="wifi-off" size={48} color={colors.mutedForeground} />
        <Text style={s.errorText}>Could not load wallet</Text>
        <TouchableOpacity style={s.retryBtn} onPress={() => refetch()}>
          <Text style={s.retryText}>Retry</Text>
        </TouchableOpacity>
      </View>
    );
  }

  const networkLabel = NETWORK_LABELS[wallet.network] ?? wallet.network;
  const shortAddress =
    wallet.address.length > 16
      ? `${wallet.address.slice(0, 8)}…${wallet.address.slice(-8)}`
      : wallet.address;

  return (
    <ScrollView
      style={s.container}
      contentContainerStyle={s.content}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={handleRefresh}
          tintColor={colors.primary}
        />
      }
    >
      {/* ── Ephemeral Warning ──────────────────────────────────────────── */}
      {!wallet.persisted && (
        <View style={s.warningCard}>
          <Feather name="alert-triangle" size={20} color="#F59E0B" />
          <View style={s.warningBody}>
            <Text style={s.warningTitle}>Save your private key!</Text>
            <Text style={s.warningText}>
              This wallet is temporary and will reset on server restart. Copy the
              private key and add it to Replit Secrets as{" "}
              <Text style={s.mono}>WALLET_PRIVATE_KEY</Text>.
            </Text>
            <TouchableOpacity style={s.copyKeyBtn} onPress={copyPrivateKey}>
              <Feather
                name={keyCopied ? "check" : "copy"}
                size={14}
                color={keyCopied ? "#10B981" : "#F59E0B"}
              />
              <Text style={[s.copyKeyText, keyCopied && { color: "#10B981" }]}>
                {keyCopied ? "Copied!" : "Copy private key"}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      )}

      {/* ── Balance Card ───────────────────────────────────────────────── */}
      <View style={s.balanceCard}>
        <View style={s.networkRow}>
          <View style={[s.dot, { backgroundColor: wallet.funded ? "#10B981" : "#6B7280" }]} />
          <Text style={s.networkText}>{networkLabel}</Text>
          <View style={s.spacer} />
          <TouchableOpacity onPress={handleRefresh}>
            <Feather name="refresh-cw" size={16} color={colors.mutedForeground} />
          </TouchableOpacity>
        </View>

        <Text style={s.balanceTitle}>Balances</Text>

        <View style={s.balanceRow}>
          <TokenBalance
            symbol="SOL"
            amount={wallet.balances.sol}
            color="#9945FF"
            colors={colors}
          />
          <TokenBalance
            symbol="USDT"
            amount={wallet.balances.usdt}
            color="#26A17B"
            colors={colors}
          />
          <TokenBalance
            symbol="USDC"
            amount={wallet.balances.usdc}
            color="#2775CA"
            colors={colors}
          />
        </View>
      </View>

      {/* ── QR Code ────────────────────────────────────────────────────── */}
      <View style={s.qrCard}>
        <Text style={s.sectionLabel}>Deposit Address</Text>
        <View style={s.qrWrapper}>
          <QRCode
            value={wallet.address}
            size={180}
            color="#FFFFFF"
            backgroundColor="#0A0E1A"
          />
        </View>
        <Text style={s.addressText}>{shortAddress}</Text>

        <TouchableOpacity style={s.copyBtn} onPress={copyAddress} activeOpacity={0.8}>
          <Feather name={copied ? "check" : "copy"} size={16} color="#FFFFFF" />
          <Text style={s.copyBtnText}>{copied ? "Copied!" : "Copy full address"}</Text>
        </TouchableOpacity>
      </View>

      {/* ── How to Fund ─────────────────────────────────────────────────── */}
      <View style={s.fundCard}>
        <Text style={s.sectionLabel}>How to fund your wallet</Text>

        {[
          {
            icon: "download" as const,
            title: "1. Send SOL first",
            body: "You need a small amount of SOL (≥ 0.01) to pay for transaction fees on Solana.",
          },
          {
            icon: "send" as const,
            title: "2. Send USDT or USDC",
            body: "Transfer USDT or USDC to your wallet address from any Solana-compatible exchange (Binance, Coinbase, etc.).",
          },
          {
            icon: "zap" as const,
            title: "3. Payments execute automatically",
            body: "Once funded, the scheduler will use this wallet to send real on-chain transactions every 60 seconds.",
          },
        ].map((step) => (
          <View key={step.title} style={s.stepRow}>
            <View style={s.stepIcon}>
              <Feather name={step.icon} size={18} color={colors.primary} />
            </View>
            <View style={s.stepBody}>
              <Text style={s.stepTitle}>{step.title}</Text>
              <Text style={s.stepText}>{step.body}</Text>
            </View>
          </View>
        ))}
      </View>

      {/* ── Dev Note ───────────────────────────────────────────────────── */}
      {wallet.network !== "mainnet-beta" && (
        <View style={s.devNote}>
          <Text style={s.devNoteText}>
            Running on <Text style={s.bold}>{networkLabel}</Text>. Set{" "}
            <Text style={s.mono}>SOLANA_RPC_URL</Text> to switch networks.
          </Text>
        </View>
      )}
    </ScrollView>
  );
}

function TokenBalance({
  symbol,
  amount,
  color,
  colors,
}: {
  symbol: string;
  amount: string;
  color: string;
  colors: ReturnType<typeof useColors>;
}) {
  const s = styles(colors);
  return (
    <View style={s.tokenBalance}>
      <View style={[s.tokenDot, { backgroundColor: color }]} />
      <Text style={s.tokenAmount}>{amount}</Text>
      <Text style={s.tokenSymbol}>{symbol}</Text>
    </View>
  );
}

const styles = (colors: ReturnType<typeof useColors>) =>
  StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: colors.background,
    },
    content: {
      padding: 16,
      paddingBottom: 100,
      gap: 14,
    },
    center: {
      flex: 1,
      justifyContent: "center",
      alignItems: "center",
      backgroundColor: colors.background,
      gap: 12,
    },
    loadingText: {
      color: colors.mutedForeground,
      fontSize: 15,
      marginTop: 8,
    },
    errorText: {
      color: colors.mutedForeground,
      fontSize: 15,
      marginTop: 8,
    },
    retryBtn: {
      paddingHorizontal: 24,
      paddingVertical: 10,
      backgroundColor: colors.primary,
      borderRadius: 10,
    },
    retryText: {
      color: "#FFFFFF",
      fontWeight: "600",
    },
    warningCard: {
      backgroundColor: "rgba(245,158,11,0.12)",
      borderRadius: 14,
      borderWidth: 1,
      borderColor: "rgba(245,158,11,0.3)",
      padding: 14,
      flexDirection: "row",
      gap: 12,
    },
    warningBody: {
      flex: 1,
      gap: 6,
    },
    warningTitle: {
      color: "#F59E0B",
      fontWeight: "700",
      fontSize: 14,
    },
    warningText: {
      color: colors.foreground,
      fontSize: 13,
      lineHeight: 18,
    },
    mono: {
      fontFamily: Platform.OS === "ios" ? "Courier New" : "monospace",
      fontSize: 12,
      color: "#F59E0B",
    },
    copyKeyBtn: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
      marginTop: 4,
    },
    copyKeyText: {
      color: "#F59E0B",
      fontSize: 13,
      fontWeight: "600",
    },
    balanceCard: {
      backgroundColor: colors.card,
      borderRadius: 16,
      padding: 18,
      gap: 12,
    },
    networkRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
    },
    dot: {
      width: 8,
      height: 8,
      borderRadius: 4,
    },
    networkText: {
      color: colors.mutedForeground,
      fontSize: 13,
    },
    spacer: {
      flex: 1,
    },
    balanceTitle: {
      color: colors.foreground,
      fontSize: 18,
      fontWeight: "700",
    },
    balanceRow: {
      flexDirection: "row",
      gap: 10,
    },
    tokenBalance: {
      flex: 1,
      backgroundColor: colors.background,
      borderRadius: 12,
      padding: 12,
      alignItems: "center",
      gap: 4,
    },
    tokenDot: {
      width: 10,
      height: 10,
      borderRadius: 5,
    },
    tokenAmount: {
      color: colors.foreground,
      fontSize: 16,
      fontWeight: "700",
    },
    tokenSymbol: {
      color: colors.mutedForeground,
      fontSize: 11,
      fontWeight: "600",
      textTransform: "uppercase",
    },
    qrCard: {
      backgroundColor: colors.card,
      borderRadius: 16,
      padding: 20,
      alignItems: "center",
      gap: 14,
    },
    sectionLabel: {
      color: colors.mutedForeground,
      fontSize: 12,
      fontWeight: "600",
      textTransform: "uppercase",
      letterSpacing: 0.8,
      alignSelf: "flex-start",
    },
    qrWrapper: {
      padding: 16,
      backgroundColor: "#0A0E1A",
      borderRadius: 14,
      borderWidth: 1,
      borderColor: colors.border,
    },
    addressText: {
      color: colors.foreground,
      fontSize: 15,
      fontFamily: Platform.OS === "ios" ? "Courier New" : "monospace",
    },
    copyBtn: {
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
      backgroundColor: colors.primary,
      paddingHorizontal: 20,
      paddingVertical: 10,
      borderRadius: 10,
      alignSelf: "stretch",
      justifyContent: "center",
    },
    copyBtnText: {
      color: "#FFFFFF",
      fontWeight: "600",
      fontSize: 15,
    },
    fundCard: {
      backgroundColor: colors.card,
      borderRadius: 16,
      padding: 18,
      gap: 14,
    },
    stepRow: {
      flexDirection: "row",
      gap: 12,
      alignItems: "flex-start",
    },
    stepIcon: {
      width: 36,
      height: 36,
      borderRadius: 10,
      backgroundColor: "rgba(79,142,247,0.12)",
      justifyContent: "center",
      alignItems: "center",
    },
    stepBody: {
      flex: 1,
      gap: 2,
    },
    stepTitle: {
      color: colors.foreground,
      fontWeight: "700",
      fontSize: 14,
    },
    stepText: {
      color: colors.mutedForeground,
      fontSize: 13,
      lineHeight: 18,
    },
    devNote: {
      backgroundColor: "rgba(79,142,247,0.08)",
      borderRadius: 10,
      padding: 12,
    },
    devNoteText: {
      color: colors.mutedForeground,
      fontSize: 13,
    },
    bold: {
      fontWeight: "700",
      color: colors.foreground,
    },
  });
