import { describe, test, expect, vi } from "vitest";
import { recordAudit } from "./audit";

describe("recordAudit", () => {
  test("writes every entry in one insert, with missing ids as null", async () => {
    const writer = { auditEvent: { createMany: vi.fn() } };

    await recordAudit(writer as never, [
      { event: "client_created", client_id: "c1" },
      { event: "form_sent", client_id: "c1", form_id: "f1", form_type: "YSQ" },
    ]);

    expect(writer.auditEvent.createMany).toHaveBeenCalledTimes(1);
    expect(writer.auditEvent.createMany).toHaveBeenCalledWith({
      data: [
        { event: "client_created", client_id: "c1", form_id: null, form_type: null },
        { event: "form_sent", client_id: "c1", form_id: "f1", form_type: "YSQ" },
      ],
    });
  });

  test("writes null for every id that is not given", async () => {
    const writer = { auditEvent: { createMany: vi.fn() } };

    await recordAudit(writer as never, [{ event: "client_activated" }]);

    expect(writer.auditEvent.createMany).toHaveBeenCalledWith({
      data: [{ event: "client_activated", client_id: null, form_id: null, form_type: null }],
    });
  });

  test("does nothing when there is nothing to record", async () => {
    const writer = { auditEvent: { createMany: vi.fn() } };
    await recordAudit(writer as never, []);
    expect(writer.auditEvent.createMany).not.toHaveBeenCalled();
  });

  test("adds the deleted client's id only to the entries that have one", async () => {
    const writer = { auditEvent: { createMany: vi.fn() } };

    await recordAudit(writer as never, [{ event: "client_deleted", deleted_client_id: "c1" }]);

    expect(writer.auditEvent.createMany).toHaveBeenCalledWith({
      data: [{ event: "client_deleted", client_id: null, form_id: null, form_type: null, deleted_client_id: "c1" }],
    });
  });
});
