import { describe, test, expect, vi, beforeEach, type Mock } from "vitest";
import { AxiosError, type AxiosResponse } from "axios";
import api from "./api";
import * as getErrorDisplayModule from "../utils/getErrorDisplay";
import {
  sendFormToken,
  sendMultipleFormTokens,
  validateFormToken,
  revokeFormToken,
  submitBecksForm,
  submitBurnsForm,
  submitYSQForm,
  submitSMIForm,
  updateClientInfo,
  fetchAllSmiForms,
} from "./formsFrontend";

vi.mock("./api", () => ({
  default: {
    get: vi.fn(),
    post: vi.fn(),
  },
}));

const mockedApi = api as unknown as {
  get: Mock;
  post: Mock;
};

function makeAxiosError(responseData: unknown): AxiosError {
  const error = new AxiosError("Request failed");
  error.response = { data: responseData } as unknown as AxiosResponse;
  return error;
}

describe("sendFormToken", () => {
  const email = "test@example.com";
  const formType = "ysq";

  beforeEach(() => vi.clearAllMocks());

  test("returns ok true on success", async () => {
    const mockData = { token: "12345" };
    mockedApi.post.mockResolvedValueOnce({ data: mockData });

    const result = await sendFormToken(email, formType);

    expect(mockedApi.post).toHaveBeenCalledWith(
      `/forms/send-token/${formType}`,
      { email }
    );
    expect(result).toEqual({ ok: true, data: mockData });
  });

  test("returns ok false with getErrorDisplay on axios error", async () => {
    mockedApi.post.mockRejectedValueOnce(makeAxiosError({}));
    vi.spyOn(getErrorDisplayModule, "getErrorDisplay").mockReturnValue(
      "Mocked error display"
    );

    const result = await sendFormToken(email, formType);
    expect(result).toEqual({
      ok: false,
      data: { error: "Mocked error display" },
    });
  });

  test("returns ok false with generic error for non-axios error", async () => {
    mockedApi.post.mockRejectedValueOnce(new Error("Unexpected error"));
    const result = await sendFormToken(email, formType);
    expect(result).toEqual({
      ok: false,
      data: { error: "Unexpected error occurred." },
    });
  });
});

describe("validateFormToken", () => {
  const token = "12345";

  beforeEach(() => vi.clearAllMocks());

  test("returns ok true on success", async () => {
    const mockData = { valid: true };
    mockedApi.get.mockResolvedValueOnce({ data: mockData });

    const result = await validateFormToken(token);
    expect(mockedApi.get).toHaveBeenCalledWith("/forms/validate-token", {
      params: { token },
    });
    expect(result).toEqual({ ok: true, data: mockData });
  });

  test("returns ok false with getErrorDisplay on axios error", async () => {
    mockedApi.get.mockRejectedValueOnce(makeAxiosError({}));
    vi.spyOn(getErrorDisplayModule, "getErrorDisplay").mockReturnValue(
      "Mocked error display"
    );

    const result = await validateFormToken(token);
    expect(result).toEqual({ ok: false, data: { error: "Mocked error display" } });
  });

  test("returns ok false with generic error for non-axios error", async () => {
    mockedApi.get.mockRejectedValueOnce(new Error("Unexpected error"));
    const result = await validateFormToken(token);
    expect(result).toEqual({ ok: false, data: { error: "Unexpected error occurred." } });
  });
});

describe("revokeFormToken", () => {
  const email = "test@example.com";
  const formType = "ysq";

  beforeEach(() => vi.clearAllMocks());

  test("returns ok true on success", async () => {
    const mockData = { revoked: true };
    mockedApi.post.mockResolvedValueOnce({ data: mockData });

    const result = await revokeFormToken(email, formType);
    expect(mockedApi.post).toHaveBeenCalledWith(
      `/forms/revoke-token/${formType}`,
      { email }
    );
    expect(result).toEqual({ ok: true, data: mockData });
  });

  test("returns ok false with getErrorDisplay on axios error", async () => {
    mockedApi.post.mockRejectedValueOnce(makeAxiosError({}));
    vi.spyOn(getErrorDisplayModule, "getErrorDisplay").mockReturnValue(
      "Mocked revoke error"
    );

    const result = await revokeFormToken(email, formType);
    expect(result).toEqual({
      ok: false,
      data: { error: "Mocked revoke error" },
    });
  });

  test("returns ok false with generic error for non-axios error", async () => {
    mockedApi.post.mockRejectedValueOnce(new Error("Unexpected error"));
    const result = await revokeFormToken(email, formType);
    expect(result).toEqual({
      ok: false,
      data: { error: "Unexpected error occurred." },
    });
  });
});

type FormEntry = {
  submit: (args: never) => Promise<{ ok: boolean; error?: string; code?: unknown }>;
  path: string;
  args: unknown;
  name: string;
};

describe.each<FormEntry>([
  {
    submit: submitBecksForm as FormEntry["submit"],
    path: "/forms/submit/becks",
    args: { token: "t", answers: { 1: 2 } },
    name: "Becks",
  },
  {
    submit: submitBurnsForm as FormEntry["submit"],
    path: "/forms/submit/burns",
    args: { token: "t", answers: { 1: 2 } },
    name: "Burns",
  },
  {
    submit: submitYSQForm as FormEntry["submit"],
    path: "/forms/submit/ysq",
    args: { token: "t", answers: { 1: 6 } },
    name: "YSQ",
  },
  {
    submit: submitSMIForm as FormEntry["submit"],
    path: "/forms/submit/smi",
    args: { token: "t", answers: { 1: 3 } },
    name: "SMI",
  },
])("$name form submission", ({ submit: callback, path, args }) => {
  beforeEach(() => vi.clearAllMocks());

  test("returns ok true on success", async () => {
    const mockData = { submitted: true };
    mockedApi.post.mockResolvedValueOnce({ data: mockData });

    const result = await callback(args as never);
    expect(mockedApi.post).toHaveBeenCalledWith(path, args);
    expect(result).toEqual({ ok: true });
  });

  test("returns ok false with code and error on axios error", async () => {
    mockedApi.post.mockRejectedValueOnce(makeAxiosError({ code: 400 }));
    vi.spyOn(getErrorDisplayModule, "getErrorDisplay").mockReturnValue(
      "Mocked submit error"
    );

    const result = await callback(args as never);
    expect(result).toEqual({ ok: false, error: "Mocked submit error", code: 400 });
  });

  test("returns ok false with generic error for non-axios error", async () => {
    mockedApi.post.mockRejectedValueOnce(new Error("Unexpected error"));

    const result = await callback(args as never);
    expect(result.ok).toBe(false);
  });
});

describe("updateClientInfo", () => {
  const args = { token: "t", name: "John", dob: "2000-01-01" };

  beforeEach(() => vi.clearAllMocks());

  test("returns ok true on success", async () => {
    mockedApi.post.mockResolvedValueOnce({});
    const result = await updateClientInfo(args);
    expect(mockedApi.post).toHaveBeenCalledWith(
      "/forms/update-client-info",
      args
    );
    expect(result).toEqual({ ok: true });
  });

  test("returns ok false with getErrorDisplay on axios error", async () => {
    mockedApi.post.mockRejectedValueOnce(makeAxiosError({}));
    vi.spyOn(getErrorDisplayModule, "getErrorDisplay").mockReturnValue(
      "Mocked update error"
    );

    const result = await updateClientInfo(args);
    expect(result).toEqual({ ok: false, error: "Mocked update error" });
  });

  test("returns ok false with generic error for non-axios error", async () => {
    mockedApi.post.mockRejectedValueOnce(new Error("Unexpected error"));
    const result = await updateClientInfo(args);
    expect(result).toEqual({ ok: false, error: "Unexpected error occurred." });
  });
});

describe("sendMultipleFormTokens", () => {
  const email = "test@example.com";

  beforeEach(() => vi.clearAllMocks());

  test("returns ok true on success", async () => {
    const data = { sent: ["YSQ", "SMI"] };
    mockedApi.post.mockResolvedValueOnce({ data });

    const result = await sendMultipleFormTokens(email);
    expect(mockedApi.post).toHaveBeenCalledWith("/forms/send-multiple", {
      email,
    });
    expect(result).toEqual({ ok: true, data });
  });

  test("returns ok false with getErrorDisplay on axios error", async () => {
    mockedApi.post.mockRejectedValueOnce(makeAxiosError({}));
    vi.spyOn(getErrorDisplayModule, "getErrorDisplay").mockReturnValue(
      "Mocked multiple send"
    );

    const result = await sendMultipleFormTokens(email);
    expect(result).toEqual({ ok: false, data: { error: "Mocked multiple send" } });
  });

  test("returns ok false with generic error for non-axios error", async () => {
    mockedApi.post.mockRejectedValueOnce(new Error("Unexpected error"));
    const result = await sendMultipleFormTokens(email);
    expect(result).toEqual({
      ok: false,
      data: { error: "Unexpected error occurred." },
    });
  });
});

describe("fetchAllSmiForms", () => {
  const email = "test@example.com";

  beforeEach(() => vi.clearAllMocks());

  test("returns ok true on success", async () => {
    const data = { clientName: "John", smiForms: [] };
    mockedApi.get.mockResolvedValueOnce({ data });

    const result = await fetchAllSmiForms(email);
    expect(mockedApi.get).toHaveBeenCalledWith("/forms/smi/all", {
      params: { email },
    });
    expect(result).toEqual({ ok: true, data });
  });

  test("returns ok false with getErrorDisplay on axios error", async () => {
    mockedApi.get.mockRejectedValueOnce(makeAxiosError({}));
    vi.spyOn(getErrorDisplayModule, "getErrorDisplay").mockReturnValue(
      "Mocked fetch SMI"
    );

    const result = await fetchAllSmiForms(email);
    expect(result).toEqual({ ok: false, data: { error: "Mocked fetch SMI" } });
  });

  test("returns ok false with generic error for non-axios error", async () => {
    mockedApi.get.mockRejectedValueOnce(new Error("Unexpected error"));
    const result = await fetchAllSmiForms(email);
    expect(result).toEqual({
      ok: false,
      data: { error: "An unexpected error occurred while fetching SMI forms." },
    });
  });
});
