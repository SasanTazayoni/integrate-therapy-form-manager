import cron from "node-cron";
import { deleteInactiveClientsOlderThanOneYear } from "./deleteInactiveClients";
import { deleteExpiredRevokedSessions } from "../../utils/revokedSessions";

export const DEFAULT_CRON_SCHEDULE = "0 0 * * 0";

const CRON_ENABLED = process.env.CRON_ENABLED !== "false";
const CRON_SCHEDULE = process.env.CRON_SCHEDULE || DEFAULT_CRON_SCHEDULE;

export async function runCleanup(): Promise<void> {
  try {
    await deleteInactiveClientsOlderThanOneYear();
  } catch (error) {
    console.error("[cron] Inactive-client cleanup failed:", error);
  }

  try {
    const count = await deleteExpiredRevokedSessions();
    console.log(`[cleanup] Deleted ${count} expired revoked session(s)`);
  } catch (error) {
    console.error("[cron] Revoked-session cleanup failed:", error);
  }
}

if (CRON_ENABLED) {
  cron.schedule(CRON_SCHEDULE, () => {
    console.log(`[cron] Running scheduled cleanup (${CRON_SCHEDULE})...`);
    return runCleanup();
  });
  console.log(`[cron] Scheduled cleanup: ${CRON_SCHEDULE}`);

  console.log("[cron] Running startup cleanup...");
  void runCleanup();
}
