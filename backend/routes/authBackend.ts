import { Router } from "express";
import { clientIpHandler, loginHandler, logoutHandler } from "../controllers/authController";
import { requireAuth } from "../middleware/requireAuth";

const router = Router();

router.post("/login", loginHandler);
router.post("/logout", requireAuth, logoutHandler);
router.get("/client-ip", requireAuth, clientIpHandler);

export default router;
