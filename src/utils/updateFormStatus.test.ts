import { describe, test, expect } from "vitest";
import { updateFormStatus } from "./updateFormStatus";
import { clientFormsStatus, formProgress } from "../testUtils/clientFormsStatus";

const status = clientFormsStatus({
  clientName: "Alice",
  forms: {
    YSQ: formProgress({ activeToken: true, tokenSentAt: "2026-12-01T00:00:00.000Z" }),
    SMI: formProgress({ submitted: true }),
    BECKS: formProgress(),
    BURNS: formProgress(),
  },
});

describe("updateFormStatus", () => {
  test("changes only the given fields of the given form", () => {
    const next = updateFormStatus("YSQ", { activeToken: false, revokedAt: "2026-12-06T10:00:00.000Z" })(status);

    expect(next!.forms.YSQ).toEqual(
      formProgress({ tokenSentAt: "2026-12-01T00:00:00.000Z", revokedAt: "2026-12-06T10:00:00.000Z" })
    );
    expect(next!.forms.SMI).toBe(status.forms.SMI);
    expect(next!.clientName).toBe("Alice");
  });

  test("does not change the status it was given", () => {
    updateFormStatus("YSQ", { activeToken: false })(status);

    expect(status.forms.YSQ.activeToken).toBe(true);
  });

  test("leaves an empty status empty instead of crashing, e.g. after Clear during a send", () => {
    expect(updateFormStatus("YSQ", { activeToken: true })(null)).toBeNull();
  });
});
