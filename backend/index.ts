import express from "express";
import cors from "cors";
import helmet from "helmet";
import path from "path";
import crypto from "crypto";
import clientRoutes from "./routes/clientsBackend";
import formRoutes from "./routes/formsBackend";
import authRoutes from "./routes/authBackend";
import { getFrontendBaseUrl } from "./utils/getFrontendBaseUrl";
import { parseTrustProxyHops } from "./utils/trustProxy";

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
const allowedOrigins = isDevelopment
  ? [frontendUrl, "http://localhost:5173"]
  : [frontendUrl];

app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin) return callback(null, true);

      if (allowedOrigins.includes(origin)) {
        return callback(null, true);
      } else {
        return callback(new Error("Not allowed by CORS"));
      }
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

// --- SPA static + fallback (production only) ---
if (process.env.NODE_ENV === "production") {
  const frontendDir = path.join(__dirname, "frontend");

  app.use(express.static(frontendDir));

  app.get(/^\/(?!clients|forms).*$/, (_req, res) => {
    res.sendFile(path.join(frontendDir, "index.html"));
  });
}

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
