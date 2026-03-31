/**
 * ai.ts — Parses natural language payment commands into structured rules.
 *
 * Examples:
 *   "Send 5 USDT to 0x123 weekly"   → { token: "USDT", amount: 5, recipient: "0x123", frequency: "weekly" }
 *   "Send 2 ETH to 0xABC daily"     → { token: "ETH",  amount: 2, recipient: "0xABC", frequency: "daily" }
 */

export type SupportedToken = "USDT" | "USDC" | "ETH" | "SOL";
export type Frequency = "once" | "hourly" | "daily" | "weekly" | "monthly";

export interface ParsedRule {
  token: SupportedToken;
  amount: number;
  recipient: string;
  frequency: Frequency;
  rawCommand: string;
}

const TOKEN_PATTERNS: { pattern: RegExp; token: SupportedToken }[] = [
  { pattern: /usdt/i,     token: "USDT" },
  { pattern: /usdc/i,     token: "USDC" },
  { pattern: /\beth\b/i,  token: "ETH"  },
  { pattern: /ethereum/i, token: "ETH"  },
  { pattern: /\bsol\b/i,  token: "SOL"  },
  { pattern: /solana/i,   token: "SOL"  },
];

const FREQUENCY_PATTERNS: { pattern: RegExp; freq: Frequency }[] = [
  { pattern: /hourly|every hour/i,  freq: "hourly"  },
  { pattern: /daily|every day/i,    freq: "daily"   },
  { pattern: /weekly|every week/i,  freq: "weekly"  },
  { pattern: /monthly|every month/i,freq: "monthly" },
];

function detectToken(command: string): SupportedToken {
  for (const { pattern, token } of TOKEN_PATTERNS) {
    if (pattern.test(command)) return token;
  }
  throw new Error(
    `Could not detect a supported token (USDT, USDC, ETH, SOL) in command: "${command}"`
  );
}

function detectAmount(command: string): number {
  const match = command.match(/\b(\d+(?:\.\d+)?)\b/);
  if (!match) throw new Error(`Could not detect a numeric amount in command: "${command}"`);
  const amount = parseFloat(match[1]);
  if (isNaN(amount) || amount <= 0) throw new Error(`Invalid amount "${match[1]}"`);
  return amount;
}

function detectRecipient(command: string): string {
  // Match Ethereum-style addresses (0x...) or Solana base58 addresses
  const ethMatch = command.match(/0x[a-fA-F0-9]{3,}/);
  if (ethMatch) return ethMatch[0];

  // Solana-style: 32-44 base58 chars after "to"
  const solMatch = command.match(/\bto\s+([A-HJ-NP-Za-km-z1-9]{32,44})\b/);
  if (solMatch) return solMatch[1];

  // Fallback: anything after "to" that looks like an address
  const genericMatch = command.match(/\bto\s+([^\s,]+)/i);
  if (genericMatch) return genericMatch[1];

  throw new Error(`Could not detect a recipient address in command: "${command}"`);
}

function detectFrequency(command: string): Frequency {
  for (const { pattern, freq } of FREQUENCY_PATTERNS) {
    if (pattern.test(command)) return freq;
  }
  return "once";
}

/**
 * Parse a plain-English payment command into a structured rule.
 * Throws if required fields (token, amount, recipient) cannot be extracted.
 */
export function parseCommand(rawCommand: string): ParsedRule {
  const trimmed = rawCommand.trim();
  if (!trimmed) throw new Error("Command cannot be empty.");

  return {
    token: detectToken(trimmed),
    amount: detectAmount(trimmed),
    recipient: detectRecipient(trimmed),
    frequency: detectFrequency(trimmed),
    rawCommand: trimmed,
  };
}
