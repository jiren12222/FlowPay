import express, { type Express, type Request, type Response } from "express";
import cors from "cors";
import pinoHttp from "pino-http";
import router from "./routes";
import { logger } from "./lib/logger";
import { getAllRules } from "./flowpay/scheduler";

const app: Express = express();

app.use(
  pinoHttp({
    logger,
    serializers: {
      req(req) {
        return {
          id: req.id,
          method: req.method,
          url: req.url?.split("?")[0],
        };
      },
      res(res) {
        return {
          statusCode: res.statusCode,
        };
      },
    },
  }),
);
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

/**
 * GET / — FlowPay server status (as required, at root path)
 */
app.get("/", (_req: Request, res: Response) => {
  const rules = getAllRules();
  res.json({
    service: "FlowPay AI Payment Agent",
    status: "running",
    version: "1.0.0",
    activeRules: rules.length,
    supportedTokens: ["USDT", "USDC", "ETH", "SOL"],
    endpoints: {
      "POST /api/create-rule": "Create a payment rule from a natural language command",
      "GET  /api/rules":       "List all active payment rules",
      "GET  /api/rules/:id":  "Get a rule by ID",
      "DELETE /api/rules/:id":"Delete a rule",
      "GET  /api/healthz":    "Health check",
    },
    timestamp: new Date().toISOString(),
  });
});

app.use("/api", router);

export default app;
