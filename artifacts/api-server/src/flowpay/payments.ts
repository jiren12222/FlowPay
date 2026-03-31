/**
 * payments.ts — Executes token payments.
 *
 * Uses the inbuilt Solana wallet (wallet.ts) when WALLET_PRIVATE_KEY is set.
 * Falls back to simulation mode automatically when:
 *   - No WALLET_PRIVATE_KEY is configured, OR
 *   - The wallet has insufficient balance, OR
 *   - The transfer fails for any reason
 *
 * ETH payments are always simulated (Solana wallet cannot send ETH).
 *
 * Bags API:
 *   Base URL:    https://public-api-v2.bags.fm/api/v1/
 *   Auth header: x-api-key: <YOUR_KEY>
 *   Note: bags.fm is a Solana token-launch platform — it does not have a
 *   payment-send endpoint. Payment execution uses the inbuilt Solana wallet.
 */

import { logger } from "../lib/logger";
import type { SupportedToken } from "./ai";
import { walletSendPayment } from "./wallet";

export interface PaymentResult {
  success: boolean;
  txHash?: string;
  error?: string;
  token: SupportedToken;
  amount: number;
  recipient: string;
  executedAt: string;
  simulated: boolean;
}

const BAGS_API_BASE = "https://public-api-v2.bags.fm/api/v1";

/**
 * Verify the Bags API key is valid by calling a lightweight read endpoint.
 */
export async function verifyApiKey(): Promise<{ valid: boolean; message: string }> {
  const apiKey = process.env["BAGS_API_KEY"];
  if (!apiKey) return { valid: false, message: "BAGS_API_KEY not set" };

  try {
    const res = await fetch(`${BAGS_API_BASE}/token-launch/feed`, {
      headers: { "x-api-key": apiKey },
    });
    if (res.status === 401) {
      const body = (await res.json()) as { error?: string };
      return { valid: false, message: body.error ?? "Invalid or inactive API key" };
    }
    return { valid: true, message: "API key is valid" };
  } catch (err) {
    return { valid: false, message: err instanceof Error ? err.message : String(err) };
  }
}

/**
 * Send a token payment using the inbuilt Solana wallet.
 * Falls back to simulation automatically on any error.
 */
export async function sendPayment(
  token: SupportedToken,
  amount: number,
  recipient: string
): Promise<PaymentResult> {
  const executedAt = new Date().toISOString();
  const walletConfigured = !!process.env["WALLET_PRIVATE_KEY"];

  logger.info(
    { token, amount, recipient, walletConfigured },
    `[FlowPay] Executing payment: ${amount} ${token} → ${recipient}`
  );

  const result = await walletSendPayment(token, amount, recipient);

  return {
    success: result.success,
    txHash: result.txHash,
    error: result.error,
    token,
    amount,
    recipient,
    executedAt,
    simulated: result.simulated,
  };
}
