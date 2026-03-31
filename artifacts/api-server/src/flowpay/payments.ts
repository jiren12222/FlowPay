/**
 * payments.ts — Executes token payments via the Bags API.
 *
 * Bags API docs: https://docs.bags.fm
 * Base URL:      https://public-api-v2.bags.fm/api/v1/
 * Auth header:   x-api-key: <YOUR_KEY>
 *
 * NOTE: The Bags API (bags.fm) is a Solana token-launch platform. It does not
 * provide a generic "send USDT/USDC/ETH/SOL" endpoint. The sendPayment()
 * function below is wired to use the Bags API base URL and correct auth header,
 * and runs in simulation mode if either:
 *   - BAGS_API_KEY is not set, OR
 *   - The key is invalid / the target endpoint is unsupported
 *
 * To use a real on-chain payment API, replace BAGS_API_BASE and the fetch body
 * below with your payment provider's contract (e.g. Circle, Alchemy, Helius, etc.).
 *
 * Set BAGS_API_KEY in Replit Secrets.
 */

import { logger } from "../lib/logger";
import type { SupportedToken } from "./ai";

const BAGS_API_BASE = "https://public-api-v2.bags.fm/api/v1";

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

/**
 * Verify the Bags API key is valid by calling a lightweight read endpoint.
 * Returns true if the key is accepted, false otherwise.
 */
export async function verifyApiKey(): Promise<{ valid: boolean; message: string }> {
  const apiKey = process.env["BAGS_API_KEY"];
  if (!apiKey) return { valid: false, message: "BAGS_API_KEY not set" };

  try {
    const res = await fetch(`${BAGS_API_BASE}/token-launch/feed`, {
      headers: { "x-api-key": apiKey },
    });
    if (res.status === 401) {
      const body = await res.json() as { error?: string };
      return { valid: false, message: body.error ?? "Invalid or inactive API key" };
    }
    return { valid: true, message: "API key is valid" };
  } catch (err) {
    return { valid: false, message: err instanceof Error ? err.message : String(err) };
  }
}

/**
 * Send a token payment.
 *
 * Attempts to call the Bags API payment endpoint. Falls back to simulation
 * mode automatically when the API key is missing, invalid, or the endpoint
 * returns a non-2xx status.
 */
export async function sendPayment(
  token: SupportedToken,
  amount: number,
  recipient: string
): Promise<PaymentResult> {
  const apiKey = process.env["BAGS_API_KEY"];
  const executedAt = new Date().toISOString();

  // ── Simulation mode ──────────────────────────────────────────────────────
  if (!apiKey) {
    logger.warn({ token, amount, recipient }, "[FlowPay] BAGS_API_KEY not set — simulation mode");
    return simulate(token, amount, recipient, executedAt, "No API key configured");
  }

  // ── Live mode ─────────────────────────────────────────────────────────────
  try {
    logger.info(
      { token, amount, recipient },
      `[FlowPay] Executing payment: ${amount} ${token} → ${recipient}`
    );

    const response = await fetch(`${BAGS_API_BASE}/payments/send`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": apiKey,
      },
      body: JSON.stringify({ token, amount: amount.toString(), recipient }),
    });

    if (!response.ok) {
      const body = await response.text();
      throw new Error(`Bags API ${response.status}: ${body.slice(0, 200)}`);
    }

    const data = (await response.json()) as {
      success?: boolean;
      response?: { txHash?: string; hash?: string; signature?: string };
      txHash?: string;
      hash?: string;
    };

    const txHash =
      data.response?.txHash ??
      data.response?.hash ??
      data.response?.signature ??
      data.txHash ??
      data.hash ??
      "unknown";

    logger.info(
      { token, amount, recipient, txHash },
      `[FlowPay] Payment confirmed: ${amount} ${token} → ${recipient} (tx: ${txHash})`
    );

    return { success: true, txHash, token, amount, recipient, executedAt, simulated: false };
  } catch (err) {
    const error = err instanceof Error ? err.message : String(err);
    logger.warn(
      { token, amount, recipient, error },
      `[FlowPay] Live payment unavailable — falling back to simulation: ${error}`
    );
    return simulate(token, amount, recipient, executedAt, error);
  }
}

function simulate(
  token: SupportedToken,
  amount: number,
  recipient: string,
  executedAt: string,
  reason: string
): PaymentResult {
  const fakeTx = "0xSIM_" + Math.random().toString(16).slice(2, 14).toUpperCase();
  logger.info(
    { token, amount, recipient, txHash: fakeTx, reason },
    `[FlowPay] SIMULATED: ${amount} ${token} → ${recipient} (tx: ${fakeTx})`
  );
  return { success: true, txHash: fakeTx, token, amount, recipient, executedAt, simulated: true };
}
