import { Router, type IRouter } from "express";
import healthRouter from "./health";
import flowpayRouter from "./flowpay";
import walletRouter from "./wallet";

const router: IRouter = Router();

router.use(healthRouter);
router.use(flowpayRouter);
router.use(walletRouter);

export default router;
