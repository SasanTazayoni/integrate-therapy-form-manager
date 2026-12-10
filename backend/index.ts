import express from "express";
import cors from "cors";
import helmet from "helmet";
import crypto from "crypto";
import clientRoutes from "./routes/clientsBackend";
import formRoutes from "./routes/formsBackend";
import authRoutes from "./routes/authBackend";
import { getFrontendBaseUrl } from "./utils/getFrontendBaseUrl";
import { parseTrustProxyHops } from "./utils/trustProxy";
import { isAllowedOrigin, originNotAllowedError } from "./utils/corsOrigin";

const app = express();

app.set("trust proxy", parseTrustProxyHops(process.env.TRUST_PROXY_HOPS));

type HttpError = Error & {
  status?: number;
};

// --- Security / middleware ---
app.use(helmet());

// --- Dynamic CORS ---
const frontendUrl = getFrontendBaseUrl();
const isDevelopment = process.env.NODE_ENV !== "production";

app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin || isAllowedOrigin(origin, frontendUrl, isDevelopment)) {
        return callback(null, true);
      }
      return callback(originNotAllowedError());
    },
  })
);

app.use(express.json());

// --- API routes ---
app.use("/auth", authRoutes);
app.use("/clients", clientRoutes);
app.use("/forms", formRoutes);

// --- API 404s ---
app.use("/clients", (_req, res) => {
  res.status(404).json({ error: "Route not found" });
});
app.use("/forms", (_req, res) => {
  res.status(404).json({ error: "Route not found" });
});

// --- Error handler ---
app.use(
  (
    error: HttpError,
    _req: express.Request,
    res: express.Response,
    _next: express.NextFunction
  ) => {
    const requestId = crypto.randomUUID();
    const statusCandidate = Number(error?.status);
    const status =
      Number.isInteger(statusCandidate) &&
      statusCandidate >= 400 &&
      statusCandidate < 600
        ? statusCandidate
        : 500;

    if (process.env.NODE_ENV === "production") {
      console.error(`[${requestId}]`, error?.message ?? error);
    } else {
      console.error(`[${requestId}]`, error);
    }

    const clientMessage =
      status === 500
        ? "Internal server error"
        : (typeof error?.message === "string" && error.message) || "Request failed";

    res.status(status).json({ error: clientMessage });
  }
);

export default app;
