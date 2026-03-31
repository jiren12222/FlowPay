import AsyncStorage from "@react-native-async-storage/async-storage";
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";

export type TokenType = "USDT" | "USDC" | "ETH" | "SOL";

export type PaymentStatus =
  | "pending"
  | "scheduled"
  | "completed"
  | "failed"
  | "cancelled";

export interface Payment {
  id: string;
  description: string;
  amount: string;
  token: TokenType;
  recipient: string;
  recipientLabel?: string;
  scheduledAt?: string;
  isRecurring: boolean;
  recurringInterval?: "daily" | "weekly" | "monthly";
  status: PaymentStatus;
  createdAt: string;
  completedAt?: string;
  note?: string;
  network?: string;
}

export interface ParsedPayment {
  amount: string;
  token: TokenType;
  recipient: string;
  recipientLabel?: string;
  scheduledAt?: string;
  isRecurring: boolean;
  recurringInterval?: "daily" | "weekly" | "monthly";
  note?: string;
  network?: string;
}

interface PaymentsContextValue {
  payments: Payment[];
  addPayment: (parsed: ParsedPayment, rawDescription: string) => Promise<Payment>;
  updatePayment: (id: string, updates: Partial<Payment>) => Promise<void>;
  deletePayment: (id: string) => Promise<void>;
  completePayment: (id: string) => Promise<void>;
  cancelPayment: (id: string) => Promise<void>;
  getPaymentsByStatus: (status: PaymentStatus) => Payment[];
  totalSentByToken: (token: TokenType) => string;
  recentActivity: Payment[];
}

const PaymentsContext = createContext<PaymentsContextValue | null>(null);

const STORAGE_KEY = "@flowpay_payments";

function generateId(): string {
  return Date.now().toString() + Math.random().toString(36).substr(2, 9);
}

const SEED_PAYMENTS: Payment[] = [
  {
    id: "seed1",
    description: "Send 100 USDT to Alice for freelance work",
    amount: "100",
    token: "USDT",
    recipient: "0xAlice...3f2a",
    recipientLabel: "Alice",
    isRecurring: false,
    status: "completed",
    createdAt: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString(),
    completedAt: new Date(Date.now() - 6 * 24 * 60 * 60 * 1000).toISOString(),
    note: "Freelance work payment",
  },
  {
    id: "seed2",
    description: "Weekly 50 USDC to savings wallet every Monday",
    amount: "50",
    token: "USDC",
    recipient: "0xSavings...7c9d",
    recipientLabel: "Savings Wallet",
    isRecurring: true,
    recurringInterval: "weekly",
    scheduledAt: new Date(Date.now() + 2 * 24 * 60 * 60 * 1000).toISOString(),
    status: "scheduled",
    createdAt: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000).toISOString(),
    note: "Weekly savings automation",
  },
  {
    id: "seed3",
    description: "Transfer 0.05 ETH to Bob for lunch",
    amount: "0.05",
    token: "ETH",
    recipient: "0xBob...1a4b",
    recipientLabel: "Bob",
    isRecurring: false,
    status: "pending",
    createdAt: new Date(Date.now() - 1 * 60 * 60 * 1000).toISOString(),
    note: "Lunch split",
  },
];

export function PaymentsProvider({ children }: { children: React.ReactNode }) {
  const [payments, setPayments] = useState<Payment[]>([]);

  useEffect(() => {
    (async () => {
      try {
        const raw = await AsyncStorage.getItem(STORAGE_KEY);
        if (raw) {
          setPayments(JSON.parse(raw));
        } else {
          setPayments(SEED_PAYMENTS);
          await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(SEED_PAYMENTS));
        }
      } catch {
        setPayments(SEED_PAYMENTS);
      }
    })();
  }, []);

  const persist = useCallback(async (list: Payment[]) => {
    try {
      await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(list));
    } catch {}
  }, []);

  const addPayment = useCallback(
    async (parsed: ParsedPayment, rawDescription: string): Promise<Payment> => {
      const payment: Payment = {
        id: generateId(),
        description: rawDescription,
        amount: parsed.amount,
        token: parsed.token,
        recipient: parsed.recipient,
        recipientLabel: parsed.recipientLabel,
        scheduledAt: parsed.scheduledAt,
        isRecurring: parsed.isRecurring,
        recurringInterval: parsed.recurringInterval,
        status: parsed.scheduledAt ? "scheduled" : "pending",
        createdAt: new Date().toISOString(),
        note: parsed.note,
        network: parsed.network,
      };
      const next = [payment, ...payments];
      setPayments(next);
      await persist(next);
      return payment;
    },
    [payments, persist]
  );

  const updatePayment = useCallback(
    async (id: string, updates: Partial<Payment>) => {
      const next = payments.map((p) => (p.id === id ? { ...p, ...updates } : p));
      setPayments(next);
      await persist(next);
    },
    [payments, persist]
  );

  const deletePayment = useCallback(
    async (id: string) => {
      const next = payments.filter((p) => p.id !== id);
      setPayments(next);
      await persist(next);
    },
    [payments, persist]
  );

  const completePayment = useCallback(
    async (id: string) => {
      const next = payments.map((p) =>
        p.id === id
          ? { ...p, status: "completed" as PaymentStatus, completedAt: new Date().toISOString() }
          : p
      );
      setPayments(next);
      await persist(next);
    },
    [payments, persist]
  );

  const cancelPayment = useCallback(
    async (id: string) => {
      const next = payments.map((p) =>
        p.id === id ? { ...p, status: "cancelled" as PaymentStatus } : p
      );
      setPayments(next);
      await persist(next);
    },
    [payments, persist]
  );

  const getPaymentsByStatus = useCallback(
    (status: PaymentStatus) => payments.filter((p) => p.status === status),
    [payments]
  );

  const totalSentByToken = useCallback(
    (token: TokenType): string => {
      const total = payments
        .filter((p) => p.token === token && p.status === "completed")
        .reduce((acc, p) => acc + parseFloat(p.amount || "0"), 0);
      return total.toFixed(token === "ETH" || token === "SOL" ? 4 : 2);
    },
    [payments]
  );

  const recentActivity = payments.slice(0, 10);

  return (
    <PaymentsContext.Provider
      value={{
        payments,
        addPayment,
        updatePayment,
        deletePayment,
        completePayment,
        cancelPayment,
        getPaymentsByStatus,
        totalSentByToken,
        recentActivity,
      }}
    >
      {children}
    </PaymentsContext.Provider>
  );
}

export function usePayments() {
  const ctx = useContext(PaymentsContext);
  if (!ctx) throw new Error("usePayments must be used within PaymentsProvider");
  return ctx;
}
