import { Router } from "express";
import { clientIpHandler, loginHandler } from "../controllers/authController";
import { requireAuth } from "../middleware/requireAuth";

const router = Router();

router.post("/login", loginHandler);
router.get("/client-ip", requireAuth, clientIpHandler);

export default router;
