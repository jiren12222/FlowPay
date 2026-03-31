/**
 * wallet.ts routes
 * GET  /api/wallet        — wallet info + balances
 * POST /api/wallet/send   — execute immediate payment from wallet
 */

import { Router, type IRouter } from "express";
import {
  initWallet,
  getWalletAddress,
  isWalletPersisted,
  getBalances,
  walletSendPayment,
} from "../flowpay/wallet";
import { logger } from "../lib/logger";

const router: IRouter = Router();

let _walletInit: ReturnType<typeof initWallet> | null = null;

function ensureWallet(): ReturnType<typeof initWallet> {
  if (!_walletInit) _walletInit = initWallet();
  return _walletInit;
}

router.get("/wallet", async (_req, res) => {
  try {
    const init = ensureWallet();
    const network = process.env["SOLANA_RPC_URL"]?.includes("devnet")
      ? "devnet"
      : "mainnet-beta";

    const balances = await getBalances();
    const funded =
      parseFloat(balances.sol) > 0 ||
      parseFloat(balances.usdt) > 0 ||
      parseFloat(balances.usdc) > 0;

    const payload: Record<string, unknown> = {
      address: init.address,
      network,
      balances,
      funded,
      persisted: init.persisted,
    };

    if (!init.persisted && init.privateKeyExport) {
      payload["privateKeyExport"] = init.privateKeyExport;
    }

    res.json(payload);
  } catch (err) {
    logger.error({ err }, "[Wallet] Error fetching wallet info");
    res.status(500).json({ error: "Failed to fetch wallet info" });
  }
});

router.post("/wallet/send", async (req, res) => {
  const { token, amount, recipient } = req.body as {
    token?: string;
    amount?: string;
    recipient?: string;
  };

  if (!token || !amount || !recipient) {
    return res.status(400).json({ error: "token, amount, and recipient are required" });
  }

  const numAmount = parseFloat(amount);
  if (isNaN(numAmount) || numAmount <= 0) {
    return res.status(400).json({ error: "amount must be a positive number" });
  }

  const validTokens = ["SOL", "USDT", "USDC", "ETH"];
  if (!validTokens.includes(token.toUpperCase())) {
    return res.status(400).json({ error: `token must be one of: ${validTokens.join(", ")}` });
  }

  try {
    const result = await walletSendPayment(
      token.toUpperCase() as "SOL" | "USDT" | "USDC" | "ETH",
      numAmount,
      recipient
    );

    res.json({
      ...result,
      token: token.toUpperCase(),
      amount,
      recipient,
      executedAt: new Date().toISOString(),
    });
  } catch (err) {
    logger.error({ err }, "[Wallet] Send error");
    res.status(500).json({ error: "Payment failed", details: String(err) });
  }
});

export default router;
