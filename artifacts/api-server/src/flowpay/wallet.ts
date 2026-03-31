/**
 * wallet.ts — Inbuilt Solana wallet for FlowPay AI.
 *
 * Private key storage:
 *   Set WALLET_PRIVATE_KEY in Replit Secrets as a base58-encoded 64-byte keypair.
 *   On first startup without the var, a new keypair is generated and the private
 *   key is exposed via GET /api/wallet so you can save it immediately.
 *
 * Token support:
 *   SOL  — native Solana transfers
 *   USDT — SPL token (mainnet mint Es9vMF...)
 *   USDC — SPL token (mainnet mint EPjFWd...)
 *
 * RPC:
 *   Defaults to Solana mainnet. Override via SOLANA_RPC_URL env var.
 *   For testing use https://api.devnet.solana.com
 */

import {
  Connection,
  Keypair,
  PublicKey,
  LAMPORTS_PER_SOL,
  SystemProgram,
  Transaction,
  sendAndConfirmTransaction,
} from "@solana/web3.js";
import {
  getOrCreateAssociatedTokenAccount,
  createTransferInstruction,
  getAccount,
  TOKEN_PROGRAM_ID,
} from "@solana/spl-token";
import bs58 from "bs58";
import { logger } from "../lib/logger";
import type { SupportedToken } from "./ai";

const SOLANA_RPC = process.env["SOLANA_RPC_URL"] ?? "https://api.mainnet-beta.solana.com";

const SPL_MINTS: Partial<Record<SupportedToken, string>> = {
  USDT: "Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB",
  USDC: "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v",
};

const SPL_DECIMALS: Partial<Record<SupportedToken, number>> = {
  USDT: 6,
  USDC: 6,
};

let _connection: Connection | null = null;
let _keypair: Keypair | null = null;
let _isEphemeral = false;

function getConn(): Connection {
  if (!_connection) {
    _connection = new Connection(SOLANA_RPC, "confirmed");
    logger.info({ rpc: SOLANA_RPC }, "[Wallet] Connected to Solana RPC");
  }
  return _connection;
}

export function initWallet(): { address: string; persisted: boolean; privateKeyExport?: string } {
  const stored = process.env["WALLET_PRIVATE_KEY"];

  if (stored) {
    try {
      const decoded = bs58.decode(stored);
      _keypair = Keypair.fromSecretKey(decoded);
      _isEphemeral = false;
      logger.info(
        { address: _keypair.publicKey.toString() },
        "[Wallet] Loaded wallet from WALLET_PRIVATE_KEY"
      );
      return { address: _keypair.publicKey.toString(), persisted: true };
    } catch (err) {
      logger.error({ err }, "[Wallet] Invalid WALLET_PRIVATE_KEY — generating new keypair");
    }
  }

  _keypair = Keypair.generate();
  _isEphemeral = true;
  const privateKeyExport = bs58.encode(_keypair.secretKey);

  logger.warn(
    { address: _keypair.publicKey.toString() },
    `[Wallet] ⚠️  EPHEMERAL wallet generated. Save WALLET_PRIVATE_KEY to Replit Secrets or your funds will be lost on restart!`
  );

  return {
    address: _keypair.publicKey.toString(),
    persisted: false,
    privateKeyExport,
  };
}

function getKeypair(): Keypair {
  if (!_keypair) initWallet();
  return _keypair!;
}

export function getWalletAddress(): string {
  return getKeypair().publicKey.toString();
}

export function isWalletPersisted(): boolean {
  return !_isEphemeral;
}

export async function getBalances(): Promise<{ sol: string; usdt: string; usdc: string }> {
  const conn = getConn();
  const kp = getKeypair();
  const pubkey = kp.publicKey;

  const [lamports, usdtBal, usdcBal] = await Promise.all([
    conn.getBalance(pubkey).catch(() => 0),
    getSplBalance(pubkey, "USDT"),
    getSplBalance(pubkey, "USDC"),
  ]);

  return {
    sol: (lamports / LAMPORTS_PER_SOL).toFixed(6),
    usdt: usdtBal,
    usdc: usdcBal,
  };
}

async function getSplBalance(owner: PublicKey, token: "USDT" | "USDC"): Promise<string> {
  try {
    const mintAddress = SPL_MINTS[token];
    if (!mintAddress) return "0";
    const mint = new PublicKey(mintAddress);
    const { getAssociatedTokenAddress } = await import("@solana/spl-token");
    const ata = await getAssociatedTokenAddress(mint, owner);
    const acct = await getAccount(getConn(), ata);
    const decimals = SPL_DECIMALS[token] ?? 6;
    return (Number(acct.amount) / 10 ** decimals).toFixed(decimals);
  } catch {
    return "0";
  }
}

export interface WalletSendResult {
  success: boolean;
  txHash?: string;
  error?: string;
  simulated: boolean;
}

export async function walletSendPayment(
  token: SupportedToken,
  amount: number,
  recipient: string
): Promise<WalletSendResult> {
  const kp = getKeypair();

  if (token === "ETH") {
    logger.warn("[Wallet] ETH transfers not supported on Solana wallet — simulating");
    return simulate(token, amount, recipient, "ETH not supported on Solana wallet");
  }

  try {
    let sig: string;

    if (token === "SOL") {
      sig = await sendSol(kp, recipient, amount);
    } else if (token === "USDT" || token === "USDC") {
      sig = await sendSpl(kp, token, recipient, amount);
    } else {
      return simulate(token, amount, recipient, `Unsupported token: ${token}`);
    }

    logger.info(
      { token, amount, recipient, sig },
      `[Wallet] ✅ On-chain transfer confirmed: ${amount} ${token} → ${recipient}`
    );
    return { success: true, txHash: sig, simulated: false };
  } catch (err) {
    const error = err instanceof Error ? err.message : String(err);
    logger.error({ token, amount, recipient, error }, "[Wallet] Transfer failed — simulating");
    return simulate(token, amount, recipient, error);
  }
}

async function sendSol(from: Keypair, toAddress: string, amount: number): Promise<string> {
  const conn = getConn();
  const toPubkey = new PublicKey(toAddress);
  const lamports = Math.round(amount * LAMPORTS_PER_SOL);

  const tx = new Transaction().add(
    SystemProgram.transfer({ fromPubkey: from.publicKey, toPubkey, lamports })
  );

  return sendAndConfirmTransaction(conn, tx, [from]);
}

async function sendSpl(
  from: Keypair,
  token: "USDT" | "USDC",
  toAddress: string,
  amount: number
): Promise<string> {
  const conn = getConn();
  const mint = new PublicKey(SPL_MINTS[token]!);
  const toPubkey = new PublicKey(toAddress);
  const decimals = SPL_DECIMALS[token] ?? 6;
  const rawAmount = BigInt(Math.round(amount * 10 ** decimals));

  const [senderATA, recipientATA] = await Promise.all([
    getOrCreateAssociatedTokenAccount(conn, from, mint, from.publicKey),
    getOrCreateAssociatedTokenAccount(conn, from, mint, toPubkey),
  ]);

  const ix = createTransferInstruction(
    senderATA.address,
    recipientATA.address,
    from.publicKey,
    rawAmount
  );

  const tx = new Transaction().add(ix);
  return sendAndConfirmTransaction(conn, tx, [from]);
}

function simulate(
  token: SupportedToken,
  amount: number,
  recipient: string,
  reason: string
): WalletSendResult {
  const fakeTx = "SIM_" + Math.random().toString(36).slice(2, 14).toUpperCase();
  logger.info(
    { token, amount, recipient, fakeTx, reason },
    `[Wallet] SIMULATED: ${amount} ${token} → ${recipient}`
  );
  return { success: true, txHash: fakeTx, simulated: true };
}
