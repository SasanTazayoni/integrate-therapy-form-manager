import cron from "node-cron";
import { deleteInactiveClientsOlderThanOneYear } from "./deleteInactiveClients";
import { deleteExpiredRevokedSessions } from "../../utils/revokedSessions";

const CRON_ENABLED = process.env.CRON_ENABLED !== "false";
const CRON_SCHEDULE = process.env.CRON_SCHEDULE || "0 0 1 * *";

if (CRON_ENABLED) {
  cron.schedule(CRON_SCHEDULE, async () => {
    console.log(`[cron] Running inactive-client cleanup (${CRON_SCHEDULE})...`);
    try {
      await deleteInactiveClientsOlderThanOneYear();
    } catch (error) {
      console.error("[cron] Cleanup failed:", error);
    }

    try {
      const count = await deleteExpiredRevokedSessions();
      console.log(`[cleanup] Deleted ${count} expired revoked session(s)`);
    } catch (error) {
      console.error("[cron] Revoked-session cleanup failed:", error);
    }
  });

  console.log(`[cron] Scheduled inactive-client cleanup: ${CRON_SCHEDULE}`);
}
