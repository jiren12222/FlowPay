/**
 * flowpay.ts — Express routes for the FlowPay AI payment agent.
 *
 * GET  /         — Server status + active rule count
 * POST /api/create-rule — Parse a natural language command and create a rule
 * GET  /api/rules       — List all active payment rules
 * GET  /api/rules/:id   — Get a single rule by id
 * DELETE /api/rules/:id — Delete a rule
 */

import { Router, type IRouter } from "express";
import { parseCommand } from "../flowpay/ai";
import { addRule, getAllRules, getRuleById, deleteRule } from "../flowpay/scheduler";
import { verifyApiKey } from "../flowpay/payments";

const router: IRouter = Router();

/**
 * GET /api/verify-key — Check whether the configured Bags API key is valid
 */
router.get("/verify-key", async (_req, res) => {
  const result = await verifyApiKey();
  res.status(result.valid ? 200 : 400).json({
    success: result.valid,
    bagsApiConfigured: !!process.env["BAGS_API_KEY"],
    ...result,
    note: result.valid
      ? "API key accepted. Note: bags.fm is a Solana token-launch platform — direct payment transfers require an on-chain signing wallet."
      : "API key rejected or unreachable. Payments will run in simulation mode until a valid key is provided.",
  });
});

/**
 * GET /api/status — FlowPay server status (proxy-accessible version of GET /)
 */
router.get("/status", (_req, res) => {
  const allRules = getAllRules();
  res.json({
    service: "FlowPay AI Payment Agent",
    status: "running",
    version: "1.0.0",
    activeRules: allRules.length,
    supportedTokens: ["USDT", "USDC", "ETH", "SOL"],
    endpoints: {
      "POST /api/create-rule":   "Create a rule from a natural language command",
      "GET  /api/rules":         "List all active payment rules",
      "GET  /api/rules/:id":    "Get a rule by ID",
      "DELETE /api/rules/:id":  "Delete a rule",
      "GET  /api/status":       "Server status",
      "GET  /api/healthz":      "Health check",
    },
    timestamp: new Date().toISOString(),
  });
});

/**
 * POST /api/create-rule
 * Body: { command: "Send 5 USDT to 0x123 weekly" }
 */
router.post("/create-rule", (req, res) => {
  const { command } = req.body as { command?: string };

  if (!command || typeof command !== "string" || !command.trim()) {
    res.status(400).json({
      success: false,
      error: 'Missing or invalid "command" field. Provide a natural language payment instruction.',
    });
    return;
  }

  let parsed;
  try {
    parsed = parseCommand(command);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to parse command";
    req.log.warn({ command, error: message }, "[FlowPay] Command parse error");
    res.status(422).json({ success: false, error: message });
    return;
  }

  const rule = addRule(parsed);
  req.log.info(
    { ruleId: rule.id, token: parsed.token, amount: parsed.amount, frequency: parsed.frequency },
    "[FlowPay] Rule created"
  );

  res.status(201).json({
    success: true,
    rule: {
      id: rule.id,
      token: parsed.token,
      amount: parsed.amount,
      recipient: parsed.recipient,
      frequency: parsed.frequency,
      rawCommand: parsed.rawCommand,
      createdAt: rule.createdAt,
      nextRunAt: rule.nextRunAt,
    },
  });
});

/**
 * GET /api/rules
 * Returns all active payment rules.
 */
router.get("/rules", (_req, res) => {
  const allRules = getAllRules();
  res.json({
    success: true,
    count: allRules.length,
    rules: allRules.map((r) => ({
      id: r.id,
      token: r.rule.token,
      amount: r.rule.amount,
      recipient: r.rule.recipient,
      frequency: r.rule.frequency,
      rawCommand: r.rule.rawCommand,
      createdAt: r.createdAt,
      nextRunAt: r.nextRunAt,
      runCount: r.runCount,
      lastResult: r.lastResult ?? null,
    })),
  });
});

/**
 * GET /api/rules/:id
 */
router.get("/rules/:id", (req, res) => {
  const rule = getRuleById(req.params.id!);
  if (!rule) {
    res.status(404).json({ success: false, error: `Rule "${req.params.id}" not found.` });
    return;
  }
  res.json({ success: true, rule });
});

/**
 * DELETE /api/rules/:id
 */
router.delete("/rules/:id", (req, res) => {
  const removed = deleteRule(req.params.id!);
  if (!removed) {
    res.status(404).json({ success: false, error: `Rule "${req.params.id}" not found.` });
    return;
  }
  req.log.info({ ruleId: req.params.id }, "[FlowPay] Rule deleted");
  res.json({ success: true, message: `Rule "${req.params.id}" deleted.` });
});

export default router;
