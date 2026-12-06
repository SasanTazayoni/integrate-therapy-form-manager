import { describe, test, expect, vi } from "vitest";
import { recordAudit } from "./audit";

describe("recordAudit", () => {
  test("writes every entry in one insert, with missing ids as null", async () => {
    const db = { auditEvent: { createMany: vi.fn() } };

    await recordAudit(db as never, [
      { event: "client_created", client_id: "c1" },
      { event: "form_sent", client_id: "c1", form_id: "f1", form_type: "YSQ" },
    ]);

    expect(db.auditEvent.createMany).toHaveBeenCalledTimes(1);
    expect(db.auditEvent.createMany).toHaveBeenCalledWith({
      data: [
        { event: "client_created", client_id: "c1", form_id: null, form_type: null },
        { event: "form_sent", client_id: "c1", form_id: "f1", form_type: "YSQ" },
      ],
    });
  });

  test("writes null for every id that is not given", async () => {
    const db = { auditEvent: { createMany: vi.fn() } };

    await recordAudit(db as never, [{ event: "client_activated" }]);

    expect(db.auditEvent.createMany).toHaveBeenCalledWith({
      data: [{ event: "client_activated", client_id: null, form_id: null, form_type: null }],
    });
  });

  test("does nothing when there is nothing to record", async () => {
    const db = { auditEvent: { createMany: vi.fn() } };
    await recordAudit(db as never, []);
    expect(db.auditEvent.createMany).not.toHaveBeenCalled();
  });
});
