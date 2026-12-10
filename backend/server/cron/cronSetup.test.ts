import { describe, test, vi, beforeEach, afterEach, expect } from "vitest";
import cron from "node-cron";
import { deleteInactiveClientsOlderThanOneYear } from "./deleteInactiveClients";
import { deleteExpiredRevokedSessions } from "../../utils/revokedSessions";

vi.mock("./deleteInactiveClients", () => ({
  deleteInactiveClientsOlderThanOneYear: vi.fn(),
}));

vi.mock("../../utils/revokedSessions", () => ({
  deleteExpiredRevokedSessions: vi.fn(),
}));

vi.mock("node-cron", () => ({
  default: { schedule: vi.fn() },
}));

const schedule = vi.mocked(cron.schedule);
const deleteClients = vi.mocked(deleteInactiveClientsOlderThanOneYear);
const deleteSessions = vi.mocked(deleteExpiredRevokedSessions);

const loadCronSetup = async (env: Record<string, string> = {}) => {
  vi.resetModules();
  for (const [name, value] of Object.entries(env)) vi.stubEnv(name, value);
  return import("./cronSetup");
};

const scheduledJob = () => {
  const job = schedule.mock.calls[0]?.[1];
  if (typeof job !== "function") throw new Error("No job was scheduled");
  return job as unknown as () => Promise<void>;
};

beforeEach(() => {
  vi.clearAllMocks();
  deleteClients.mockResolvedValue(0);
  deleteSessions.mockResolvedValue(0);
  vi.spyOn(console, "log").mockImplementation(() => {});
  vi.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("cron setup", () => {
  test("runs the cleanup every Sunday at midnight by default", async () => {
    vi.stubEnv("CRON_SCHEDULE", "");
    const { DEFAULT_CRON_SCHEDULE } = await loadCronSetup({ CRON_ENABLED: "true" });

    expect(DEFAULT_CRON_SCHEDULE).toBe("0 0 * * 0");
    expect(schedule).toHaveBeenCalledWith("0 0 * * 0", expect.any(Function));
  });

  test("uses CRON_SCHEDULE when it is set", async () => {
    await loadCronSetup({ CRON_ENABLED: "true", CRON_SCHEDULE: "*/5 * * * *" });

    expect(schedule).toHaveBeenCalledWith("*/5 * * * *", expect.any(Function));
  });

  test("also runs the cleanup once at startup, so a restart catches up on missed runs", async () => {
    await loadCronSetup({ CRON_ENABLED: "true" });

    await vi.waitFor(() => expect(deleteSessions).toHaveBeenCalledTimes(1));
    expect(deleteClients).toHaveBeenCalledTimes(1);
  });

  test("the scheduled job deletes inactive clients and expired revoked sessions", async () => {
    await loadCronSetup({ CRON_ENABLED: "true" });
    await vi.waitFor(() => expect(deleteSessions).toHaveBeenCalledTimes(1));
    deleteSessions.mockResolvedValue(2);

    await scheduledJob()();

    expect(deleteClients).toHaveBeenCalledTimes(2);
    expect(console.log).toHaveBeenCalledWith("[cleanup] Deleted 2 expired revoked session(s)");
  });

  test("does not schedule or run anything when CRON_ENABLED is false", async () => {
    await loadCronSetup({ CRON_ENABLED: "false" });

    expect(schedule).not.toHaveBeenCalled();
    expect(deleteClients).not.toHaveBeenCalled();
    expect(deleteSessions).not.toHaveBeenCalled();
  });
});

describe("runCleanup", () => {
  test("logs a client-cleanup failure and still deletes expired revoked sessions", async () => {
    const { runCleanup } = await loadCronSetup({ CRON_ENABLED: "false" });
    const error = new Error("db down");
    deleteClients.mockRejectedValue(error);

    await runCleanup();

    expect(console.error).toHaveBeenCalledWith("[cron] Inactive-client cleanup failed:", error);
    expect(deleteSessions).toHaveBeenCalledTimes(1);
  });

  test("logs a revoked-session cleanup failure", async () => {
    const { runCleanup } = await loadCronSetup({ CRON_ENABLED: "false" });
    const error = new Error("db down");
    deleteSessions.mockRejectedValue(error);

    await expect(runCleanup()).resolves.toBeUndefined();

    expect(console.error).toHaveBeenCalledWith("[cron] Revoked-session cleanup failed:", error);
  });
});
