import { Router, type IRouter } from "express";
import healthRouter from "./health";
import authRouter from "./auth";
import productsRouter from "./products";
import customersRouter from "./customers";
import billingRouter from "./billing";
import transactionsRouter from "./transactions";
import analyticsRouter from "./analytics";
import portalRouter from "./portal";
import debugRouter from "./debug";
import adminRouter from "./admin";

const router: IRouter = Router();

router.use(healthRouter);
router.use(authRouter);
router.use(productsRouter);
router.use(customersRouter);
router.use(billingRouter);
router.use(transactionsRouter);
router.use(analyticsRouter);
router.use(portalRouter);
router.use(debugRouter);
router.use(adminRouter);

export default router;
