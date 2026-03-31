import type { ParsedPayment, TokenType } from "@/context/PaymentsContext";

const TOKEN_PATTERNS: Record<TokenType, RegExp[]> = {
  USDT: [/usdt/i, /tether/i],
  USDC: [/usdc/i, /usd coin/i, /usd-coin/i],
  ETH: [/\beth\b/i, /ethereum/i, /ether\b/i],
  SOL: [/\bsol\b/i, /solana/i],
};

const AMOUNT_PATTERN = /(\d+(?:[.,]\d+)?)/;

const RECURRING_PATTERNS = {
  daily: [/every day/i, /daily/i, /each day/i],
  weekly: [/every week/i, /weekly/i, /each week/i, /every monday/i, /every friday/i],
  monthly: [/every month/i, /monthly/i, /each month/i],
};

const SCHEDULE_OFFSETS: Record<string, number> = {
  tomorrow: 1,
  "next week": 7,
  "next month": 30,
  "in 2 days": 2,
  "in 3 days": 3,
  "in a week": 7,
};

function detectToken(text: string): TokenType {
  for (const [token, patterns] of Object.entries(TOKEN_PATTERNS)) {
    for (const p of patterns) {
      if (p.test(text)) return token as TokenType;
    }
  }
  return "USDT";
}

function detectAmount(text: string): string {
  const match = text.match(AMOUNT_PATTERN);
  return match ? match[1].replace(",", ".") : "0";
}

function detectRecipient(text: string): { recipient: string; recipientLabel?: string } {
  const toMatch = text.match(/\bto\s+([A-Za-z0-9_.\-@]{2,})/i);
  if (toMatch) {
    const raw = toMatch[1];
    if (raw.startsWith("0x") || raw.length > 20) {
      return { recipient: raw };
    }
    return {
      recipient: `0x${raw.toLowerCase().padEnd(6, "0")}...${Math.random().toString(16).substr(2, 4)}`,
      recipientLabel: raw,
    };
  }
  return { recipient: "0xUnknown...0000" };
}

function detectSchedule(text: string): string | undefined {
  for (const [phrase, days] of Object.entries(SCHEDULE_OFFSETS)) {
    if (text.toLowerCase().includes(phrase)) {
      const d = new Date();
      d.setDate(d.getDate() + days);
      return d.toISOString();
    }
  }
  return undefined;
}

function detectRecurring(text: string): {
  isRecurring: boolean;
  recurringInterval?: "daily" | "weekly" | "monthly";
} {
  for (const [interval, patterns] of Object.entries(RECURRING_PATTERNS)) {
    for (const p of patterns) {
      if (p.test(text)) {
        return { isRecurring: true, recurringInterval: interval as "daily" | "weekly" | "monthly" };
      }
    }
  }
  return { isRecurring: false };
}

function detectNote(text: string): string | undefined {
  const forMatch = text.match(/\bfor\s+(.+?)(?:\s+to\s+|\s+every\s+|$)/i);
  if (forMatch) return forMatch[1].trim();
  return undefined;
}

function detectNetwork(text: string): string | undefined {
  if (/ethereum|erc.?20/i.test(text)) return "Ethereum";
  if (/polygon/i.test(text)) return "Polygon";
  if (/solana/i.test(text)) return "Solana";
  if (/bsc|binance/i.test(text)) return "BSC";
  if (/tron/i.test(text)) return "Tron";
  return undefined;
}

export function parsePaymentText(text: string): ParsedPayment {
  const token = detectToken(text);
  const amount = detectAmount(text);
  const { recipient, recipientLabel } = detectRecipient(text);
  const scheduledAt = detectSchedule(text);
  const { isRecurring, recurringInterval } = detectRecurring(text);
  const note = detectNote(text);
  const network = detectNetwork(text);

  return {
    amount,
    token,
    recipient,
    recipientLabel,
    scheduledAt: isRecurring
      ? new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString()
      : scheduledAt,
    isRecurring,
    recurringInterval,
    note,
    network,
  };
}
