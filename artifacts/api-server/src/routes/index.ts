import { Router, type IRouter } from "express";
import healthRouter from "./health";
import flowpayRouter from "./flowpay";

const router: IRouter = Router();

router.use(healthRouter);
router.use(flowpayRouter);

export default router;
