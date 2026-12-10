import { describe, test, expect, vi, beforeEach } from "vitest";
import * as clientsRepo from "./clientsRepository";
import { getClientFormsStatus, createClient, DUPLICATE_CLIENT } from "./clientsService";
import { Prisma } from "../generated/prisma/client";
import { BadRequestError, CLIENT_NOT_FOUND, ConflictError, NotFoundError } from "../utils/httpErrors";
import { INVALID_DOB } from "../utils/dates";
import { EMAIL_REQUIRED, INVALID_EMAIL, INVALID_NAME, NAME_TOO_LONG } from "../utils/clientInput";
import { FORM_TYPES } from "../data/formTypes";
import { YSQ_SCHEMAS } from "../data/ysqSchemaCodes";
import getBecksScoreCategory, { BECKS_NORMAL_MAX, BECKS_MILD_MAX } from "../utils/becksScoreUtils";
import getBurnsScoreCategory, { BURNS_BORDERLINE_MAX } from "../utils/burnsScoreUtils";
import { getYsqScoreCategory } from "../utils/YSQScoreUtils";
import { classifySmiScore } from "../utils/classifySmiScore";
import { SMI_BOUNDARIES, SMI_SCORE_KEYS } from "../data/smiModes";

vi.mock("./clientsRepository");

type Fixture = Record<string, unknown> & {
  form_type: string;
  token_sent_at: Date;
  submitted_at: Date | null;
};
type ResultKey = "bdiResult" | "baiResult" | "ysqResult" | "smiResult";

const newestBy = (forms: Fixture[], date: (form: Fixture) => Date | null) =>
  [...forms].sort((first, second) => (date(second)?.getTime() ?? 0) - (date(first)?.getTime() ?? 0))[0] ?? null;

const latestResult = (forms: Fixture[], key: ResultKey) => {
  const form = newestBy(
    forms.filter((form) => form[key] !== null),
    (form) => form.submitted_at
  );
  return form ? { ...(form[key] as object), form: { submitted_at: form.submitted_at } } : null;
};

const asDashboardData = (forms: Fixture[]) =>
  ({
    latestForms: Object.fromEntries(
      FORM_TYPES.map((type) => [
        type,
        newestBy(
          forms.filter((form) => form.form_type === type),
          (form) => form.token_sent_at
        ),
      ])
    ),
    latestResults: {
      bdi: latestResult(forms, "bdiResult"),
      bai: latestResult(forms, "baiResult"),
      ysq: latestResult(forms, "ysqResult"),
      smi: latestResult(forms, "smiResult"),
    },
  }) as unknown as clientsRepo.ClientDashboardData;

const now = new Date();
const inFuture = new Date(now.getTime() + 100_000);
const inPast = new Date(now.getTime() - 100_000);

const makeForm = (overrides: Record<string, unknown>) => ({
  id: "f",
  form_type: "BECKS",
  status: "pending",
  submitted_at: null,
  token_sent_at: now,
  token_expires_at: inFuture,
  revoked_at: null,
  bdiResult: null,
  baiResult: null,
  ysqResult: null,
  smiResult: null,
  ...overrides,
});

const setup = (forms: Record<string, unknown>[], client: Record<string, unknown> = {}) => {
  vi.mocked(clientsRepo.findClientByEmail).mockResolvedValue({
    id: "1",
    email: "test@example.com",
    name: "Alice",
    dob: new Date("1990-01-01"),
    status: "active",
    inactivated_at: null,
    ...client,
  } as unknown as Awaited<ReturnType<typeof clientsRepo.findClientByEmail>>);
  vi.mocked(clientsRepo.getClientDashboardData).mockResolvedValue(asDashboardData(forms as Fixture[]));
};

describe("getClientFormsStatus", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  test("throws a 400 if the email is missing", async () => {
    const error = await getClientFormsStatus(undefined).catch((error) => error);
    expect(error).toBeInstanceOf(BadRequestError);
    expect(error.message).toBe("Email is required");
  });

  test("throws a 404 'Client not found' if there is no such client", async () => {
    vi.mocked(clientsRepo.findClientByEmail).mockResolvedValue(null);
    const error = await getClientFormsStatus("test@example.com").catch((error) => error);
    expect(error).toBeInstanceOf(NotFoundError);
    expect(error.message).toBe(CLIENT_NOT_FOUND);
  });

  test("returns BDI and BAI scores from their result rows", async () => {
    setup([
      makeForm({
        form_type: "BECKS",
        status: "submitted",
        submitted_at: new Date("2024-01-01"),
        bdiResult: { bdi_score: BECKS_NORMAL_MAX },
      }),
      makeForm({
        form_type: "BURNS",
        status: "submitted",
        submitted_at: new Date("2024-02-01"),
        baiResult: { bai_score: BURNS_BORDERLINE_MAX },
      }),
    ]);

    const result = await getClientFormsStatus("test@example.com");

    expect(result.clientName).toBe("Alice");
    expect(result.scores.bdi).toEqual({
      score: BECKS_NORMAL_MAX,
      label: getBecksScoreCategory(BECKS_NORMAL_MAX),
      submittedAt: "2024-01-01T00:00:00.000Z",
    });
    expect(result.scores.bai).toEqual({
      score: BURNS_BORDERLINE_MAX,
      label: getBurnsScoreCategory(BURNS_BORDERLINE_MAX),
      submittedAt: "2024-02-01T00:00:00.000Z",
    });
  });

  test("uses the most recently submitted result", async () => {
    setup([
      makeForm({ id: "old", status: "submitted", submitted_at: new Date("2024-01-01"), bdiResult: { bdi_score: 5 } }),
      makeForm({ id: "new", status: "submitted", submitted_at: new Date("2024-06-01"), bdiResult: { bdi_score: BECKS_MILD_MAX } }),
    ]);
    const result = await getClientFormsStatus("test@example.com");
    expect(result.scores.bdi).toMatchObject({ score: BECKS_MILD_MAX, label: getBecksScoreCategory(BECKS_MILD_MAX) });
  });

  test("returns null scores when nothing has been submitted", async () => {
    setup([makeForm({ form_type: "BECKS" })]);
    const result = await getClientFormsStatus("test@example.com");
    expect(result.scores).toEqual({ bdi: null, bai: null, ysq: null, smi: null });
  });

  test("YSQ raw totals are plain numbers; only 4/5/6 scores carry a label", async () => {
    const ysqResult = Object.fromEntries(
      YSQ_SCHEMAS.flatMap((code, index) => [
        [`ysq_${code}_score`, 20 + index],
        [`ysq_${code}_456`, index === 0 ? 0 : 10 + index],
      ])
    );
    setup([makeForm({ form_type: "YSQ", status: "submitted", submitted_at: now, ysqResult })]);

    const result = await getClientFormsStatus("test@example.com");

    for (const [index, code] of YSQ_SCHEMAS.entries()) {
      const score456 = index === 0 ? 0 : 10 + index;
      expect(result.scores.ysq!.raw[code]).toBe(20 + index);
      expect(result.scores.ysq!.score456[code]).toEqual({ score: score456, label: getYsqScoreCategory(code, score456) });
    }
    expect(result.scores.ysq!.submittedAt).toBe(now.toISOString());
  });

  test("SMI modes are labelled from their result row", async () => {
    const smiResult = Object.fromEntries(SMI_SCORE_KEYS.map((key) => [key, 3.25]));
    setup([makeForm({ form_type: "SMI", status: "submitted", submitted_at: new Date("2024-03-01"), smiResult })]);

    const result = await getClientFormsStatus("test@example.com");

    for (const key of SMI_SCORE_KEYS) {
      expect(result.scores.smi!.scores[key]).toEqual({ score: 3.25, label: classifySmiScore(3.25, SMI_BOUNDARIES[key]) });
    }
    expect(result.scores.smi!.submittedAt).toBe("2024-03-01T00:00:00.000Z");
  });

  test("a client with no forms has nothing completed and no active links", async () => {
    setup([]);
    const result = await getClientFormsStatus("test@example.com");
    expect(result.formsCompleted).toBe(0);
    for (const progress of Object.values(result.forms)) {
      expect(progress).toEqual({
        activeToken: false,
        submitted: false,
        submittedAt: null,
        tokenSentAt: null,
        tokenExpiresAt: null,
        revokedAt: null,
      });
    }
  });

  test("reports inactive clients from their status", async () => {
    setup([], { status: "inactive", inactivated_at: now });
    expect((await getClientFormsStatus("test@example.com")).inactive).toBe(true);

    setup([], { status: "active", inactivated_at: null });
    expect((await getClientFormsStatus("test@example.com")).inactive).toBe(false);
  });

  test("counts submitted forms and reports active links per type, with when they were sent", async () => {
    setup([
      makeForm({ id: "f1", form_type: FORM_TYPES[0], status: "submitted", submitted_at: now }),
      makeForm({ id: "f2", form_type: FORM_TYPES[1], status: "pending", token_sent_at: inPast }),
    ]);

    const result = await getClientFormsStatus("test@example.com");

    expect(result.formsCompleted).toBe(1);
    expect(result.forms[FORM_TYPES[0]].submitted).toBe(true);
    expect(result.forms[FORM_TYPES[1]].activeToken).toBe(true);
    expect(result.forms[FORM_TYPES[1]].tokenSentAt).toBe(inPast.toISOString());
  });

  test.each([
    ["an expired pending link", { status: "pending", token_expires_at: inPast }],
    ["a revoked link", { status: "revoked", revoked_at: now }],
    ["an expired-and-replaced link", { status: "expired" }],
  ])("%s is not reported as active", async (_label, overrides) => {
    setup([makeForm({ form_type: "BECKS", ...overrides })]);
    const result = await getClientFormsStatus("test@example.com");
    expect(result.forms.BECKS.activeToken).toBe(false);
  });

  test("SMI stays submitted after a new SMI link is sent", async () => {
    setup([
      makeForm({
        id: "f1",
        form_type: "SMI",
        status: "submitted",
        submitted_at: new Date(now.getTime() - 10_000),
        token_sent_at: new Date(now.getTime() - 20_000),
        smiResult: Object.fromEntries(SMI_SCORE_KEYS.map((key) => [key, 2])),
      }),
      makeForm({ id: "f2", form_type: "SMI", status: "pending", token_sent_at: now }),
    ]);

    const result = await getClientFormsStatus("test@example.com");

    expect(result.forms.SMI.submitted).toBe(true);
    expect(result.forms.SMI.activeToken).toBe(true);
  });

  test("a client with no name returns clientName as null", async () => {
    setup([], { name: null });
    expect((await getClientFormsStatus("test@example.com")).clientName).toBeNull();
  });

  test("returns the date of birth as an ISO string, or null when it is not set", async () => {
    setup([]);
    expect((await getClientFormsStatus("test@example.com")).clientDob).toBe("1990-01-01T00:00:00.000Z");

    setup([], { dob: null });
    expect((await getClientFormsStatus("test@example.com")).clientDob).toBeNull();
  });

  test("returns a null submission date for a BDI or BAI result whose form has no submitted_at", async () => {
    setup([
      makeForm({ form_type: "BECKS", status: "submitted", bdiResult: { bdi_score: 5 } }),
      makeForm({ form_type: "BURNS", status: "submitted", baiResult: { bai_score: 5 } }),
    ]);

    const result = await getClientFormsStatus("test@example.com");

    expect(result.scores.bdi!.submittedAt).toBeNull();
    expect(result.scores.bai!.submittedAt).toBeNull();
  });
});

describe("createClient", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  test("throws a 400 if the email is missing", async () => {
    const error = await createClient({ name: "Alice" }).catch((error) => error);
    expect(error).toBeInstanceOf(BadRequestError);
    expect(error.message).toBe("Email is required");
    expect(clientsRepo.createNewClient).not.toHaveBeenCalled();
  });

  test.each([
    ["an email that is not text", { email: 123 }, EMAIL_REQUIRED],
    ["a badly formed email", { email: "not-an-email" }, INVALID_EMAIL],
    ["a name that is not text", { email: "test@example.com", name: { first: "Alice" } }, INVALID_NAME],
    ["a name over 100 characters", { email: "test@example.com", name: "a".repeat(101) }, NAME_TOO_LONG],
  ])("throws a 400 for %s, without touching the database", async (_, data, message) => {
    const error = await createClient(data).catch((error) => error);
    expect(error).toBeInstanceOf(BadRequestError);
    expect(error.message).toBe(message);
    expect(clientsRepo.createNewClient).not.toHaveBeenCalled();
  });

  test("stores a trimmed name, and a blank name as no name", async () => {
    vi.mocked(clientsRepo.createNewClient).mockResolvedValue(
      {} as unknown as Awaited<ReturnType<typeof clientsRepo.createNewClient>>
    );

    await createClient({ email: "test@example.com", name: "  Alice  " });
    await createClient({ email: "other@example.com", name: "   " });

    expect(vi.mocked(clientsRepo.createNewClient).mock.calls.map(([data]) => data.name)).toEqual(["Alice", null]);
  });

  test("creates client successfully", async () => {
    const mockClient = { id: "1", email: "test@example.com", name: "Alice" };
    vi.mocked(clientsRepo.createNewClient).mockResolvedValue(
      mockClient as unknown as Awaited<ReturnType<typeof clientsRepo.createNewClient>>
    );

    const result = await createClient({ email: "TEST@EXAMPLE.COM", name: "Alice" });

    expect(clientsRepo.createNewClient).toHaveBeenCalledWith({
      email: "test@example.com",
      name: "Alice",
      dob: null,
    });
    expect(result).toEqual(mockClient);
  });

  test("converts a DOB string to a Date", async () => {
    vi.mocked(clientsRepo.createNewClient).mockResolvedValue(
      {} as unknown as Awaited<ReturnType<typeof clientsRepo.createNewClient>>
    );

    await createClient({ email: "TEST@EXAMPLE.COM", name: "Alice", dob: "1990-01-01" });

    expect(clientsRepo.createNewClient).toHaveBeenCalledWith({
      email: "test@example.com",
      name: "Alice",
      dob: new Date("1990-01-01"),
    });
  });

  test.each([
    ["not a date", "not-a-date"],
    ["an impossible date", "2023-02-30"],
    ["a date in the future", "2999-01-01"],
    ["a date before 1900", "1899-12-31"],
  ])("throws a 400 for %s as date of birth, before touching the database", async (_label, dob) => {
    const error = await createClient({ email: "test@example.com", dob }).catch((error) => error);

    expect(error).toBeInstanceOf(BadRequestError);
    expect(error.message).toBe(INVALID_DOB);
    expect(clientsRepo.createNewClient).not.toHaveBeenCalled();
  });

  test("throws a 409 when a client with the email already exists", async () => {
    vi.mocked(clientsRepo.createNewClient).mockRejectedValue(
      new Prisma.PrismaClientKnownRequestError("Unique constraint failed", { code: "P2002", clientVersion: "7" })
    );

    const error = await createClient({ email: "test@example.com" }).catch((error) => error);

    expect(error).toBeInstanceOf(ConflictError);
    expect(error.status).toBe(409);
    expect(error.message).toBe(DUPLICATE_CLIENT);
  });

  test("passes any other database error on unchanged", async () => {
    const dbError = new Error("DB Error");
    vi.mocked(clientsRepo.createNewClient).mockRejectedValue(dbError);

    await expect(createClient({ email: "test@example.com" })).rejects.toBe(dbError);
  });
});
