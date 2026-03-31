/**
 * payments.ts — Executes token payments via the Bags API.
 *
 * Supported tokens: USDT, USDC, ETH, SOL
 * Bags API docs: https://docs.bags.fm
 *
 * Set BAGS_API_KEY in your environment (via .env or Replit Secrets).
 */

import { logger } from "../lib/logger";
import type { SupportedToken } from "./ai";

const BAGS_API_BASE = "https://api.bags.fm/v1";

export interface PaymentResult {
  success: boolean;
  txHash?: string;
  error?: string;
  token: SupportedToken;
  amount: number;
  recipient: string;
  executedAt: string;
}

/**
 * Send a token payment via the Bags API.
 */
export async function sendPayment(
  token: SupportedToken,
  amount: number,
  recipient: string
): Promise<PaymentResult> {
  const apiKey = process.env["BAGS_API_KEY"];
  const executedAt = new Date().toISOString();

  if (!apiKey) {
    logger.warn({ token, amount, recipient }, "[FlowPay] BAGS_API_KEY not set — running in simulation mode");
    // Simulation mode: log the payment without hitting the API
    const fakeTx = "0xSIM" + Math.random().toString(16).slice(2, 12).toUpperCase();
    logger.info(
      { token, amount, recipient, txHash: fakeTx },
      `[FlowPay] SIMULATED payment: ${amount} ${token} → ${recipient}`
    );
    return { success: true, txHash: fakeTx, token, amount, recipient, executedAt };
  }

  try {
    logger.info({ token, amount, recipient }, `[FlowPay] Executing payment: ${amount} ${token} → ${recipient}`);

    const response = await fetch(`${BAGS_API_BASE}/send`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        token,
        amount: amount.toString(),
        recipient,
      }),
    });

    if (!response.ok) {
      const body = await response.text();
      throw new Error(`Bags API error ${response.status}: ${body}`);
    }

    const data = (await response.json()) as { txHash?: string; hash?: string; id?: string };
    const txHash = data.txHash ?? data.hash ?? data.id ?? "unknown";

    logger.info(
      { token, amount, recipient, txHash },
      `[FlowPay] Payment confirmed: ${amount} ${token} → ${recipient} (tx: ${txHash})`
    );

    return { success: true, txHash, token, amount, recipient, executedAt };
  } catch (err) {
    const error = err instanceof Error ? err.message : String(err);
    logger.error({ token, amount, recipient, error }, `[FlowPay] Payment FAILED: ${amount} ${token} → ${recipient}`);
    return { success: false, error, token, amount, recipient, executedAt };
  }
}
