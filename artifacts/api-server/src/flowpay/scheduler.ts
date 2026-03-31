/**
 * scheduler.ts — Automatically executes payment rules on their defined frequency.
 *
 * Each rule is checked every tick (default: 60 seconds).
 * When a rule's next-run time is due, sendPayment() is called and the
 * next-run timestamp is advanced by one interval.
 */

import { logger } from "../lib/logger";
import { sendPayment, type PaymentResult } from "./payments";
import type { ParsedRule, Frequency } from "./ai";

export interface PaymentRule {
  id: string;
  rule: ParsedRule;
  createdAt: string;
  nextRunAt: string;
  lastResult?: PaymentResult;
  runCount: number;
}

// In-memory rule store (keyed by id)
const rules = new Map<string, PaymentRule>();

let schedulerInterval: NodeJS.Timeout | null = null;
const TICK_MS = 60_000; // check every 60 seconds

function intervalMs(freq: Frequency): number {
  switch (freq) {
    case "hourly":  return 60 * 60 * 1000;
    case "daily":   return 24 * 60 * 60 * 1000;
    case "weekly":  return 7 * 24 * 60 * 60 * 1000;
    case "monthly": return 30 * 24 * 60 * 60 * 1000;
    case "once":    return 0;
  }
}

function nextRunDate(freq: Frequency, from: Date = new Date()): string {
  if (freq === "once") return from.toISOString();
  const ms = intervalMs(freq);
  return new Date(from.getTime() + ms).toISOString();
}

/**
 * Add a new payment rule to the scheduler.
 * Rules with frequency "once" run immediately on the next tick.
 */
export function addRule(rule: ParsedRule): PaymentRule {
  const id = Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  const entry: PaymentRule = {
    id,
    rule,
    createdAt: new Date().toISOString(),
    nextRunAt: new Date().toISOString(), // run on first tick
    runCount: 0,
  };
  rules.set(id, entry);
  logger.info(
    { id, token: rule.token, amount: rule.amount, recipient: rule.recipient, frequency: rule.frequency },
    `[FlowPay] Rule added: ${rule.amount} ${rule.token} → ${rule.recipient} (${rule.frequency})`
  );
  return entry;
}

/** Return all rules as an array. */
export function getAllRules(): PaymentRule[] {
  return Array.from(rules.values());
}

/** Return a single rule by id. */
export function getRuleById(id: string): PaymentRule | undefined {
  return rules.get(id);
}

/** Delete a rule. Returns true if it existed. */
export function deleteRule(id: string): boolean {
  return rules.delete(id);
}

async function tick() {
  const now = new Date();
  for (const entry of rules.values()) {
    if (new Date(entry.nextRunAt) > now) continue;

    logger.info(
      { id: entry.id, token: entry.rule.token, amount: entry.rule.amount },
      `[FlowPay] Scheduler tick — executing rule ${entry.id}`
    );

    const result = await sendPayment(entry.rule.token, entry.rule.amount, entry.rule.recipient);
    entry.lastResult = result;
    entry.runCount += 1;

    if (entry.rule.frequency === "once") {
      // Remove one-time rules after execution
      rules.delete(entry.id);
      logger.info({ id: entry.id }, "[FlowPay] One-time rule removed after execution");
    } else {
      // Advance to next run
      entry.nextRunAt = nextRunDate(entry.rule.frequency, now);
      logger.info(
        { id: entry.id, nextRunAt: entry.nextRunAt },
        `[FlowPay] Rule rescheduled — next run: ${entry.nextRunAt}`
      );
    }
  }
}

/** Start the scheduler. Safe to call multiple times. */
export function startScheduler() {
  if (schedulerInterval) return;
  logger.info({ tickMs: TICK_MS }, "[FlowPay] Scheduler started");
  schedulerInterval = setInterval(() => {
    tick().catch((err) => {
      logger.error({ err }, "[FlowPay] Scheduler tick error");
    });
  }, TICK_MS);
  // Run once immediately so "once" rules fire within the first tick
  tick().catch((err) => {
    logger.error({ err }, "[FlowPay] Scheduler initial tick error");
  });
}

/** Stop the scheduler. */
export function stopScheduler() {
  if (schedulerInterval) {
    clearInterval(schedulerInterval);
    schedulerInterval = null;
    logger.info("[FlowPay] Scheduler stopped");
  }
}
