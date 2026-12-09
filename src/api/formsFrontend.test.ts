import { describe, test, expect, vi, beforeEach, type Mock } from "vitest";
import { AxiosError, type AxiosResponse } from "axios";
import api from "./api";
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

const mockedApi = api as unknown as Record<"get" | "post", Mock>;
const email = "test@example.com";
const answers = { token: "t", answers: { 1: 2 } };
const details = { token: "t", name: "John", dob: "2000-01-01" };

describe.each([
  ["sendFormToken", () => sendFormToken(email, "YSQ"), "post", ["/forms/send-token/YSQ", { email }], "Network error while sending form token."],
  ["sendMultipleFormTokens", () => sendMultipleFormTokens(email), "post", ["/forms/send-multiple", { email }], "Network error while sending multiple form tokens."],
  ["validateFormToken", () => validateFormToken("abc"), "get", ["/forms/validate-token", { params: { token: "abc" } }], "Unknown error validating token"],
  ["revokeFormToken", () => revokeFormToken(email, "SMI"), "post", ["/forms/revoke-token/SMI", { email }], "Network error while revoking form token."],
  ["submitBecksForm", () => submitBecksForm(answers), "post", ["/forms/submit/becks", answers], "Network error while submitting form."],
  ["submitBurnsForm", () => submitBurnsForm(answers), "post", ["/forms/submit/burns", answers], "Network error while submitting form."],
  ["submitYSQForm", () => submitYSQForm(answers), "post", ["/forms/submit/ysq", answers], "Network error while submitting form."],
  ["submitSMIForm", () => submitSMIForm(answers), "post", ["/forms/submit/smi", answers], "Network error while submitting form."],
  ["updateClientInfo", () => updateClientInfo(details), "post", ["/forms/update-client-info", details], "Unknown error updating client info"],
  ["fetchAllSmiForms", () => fetchAllSmiForms(email), "get", ["/forms/smi/all", { params: { email } }], "Network error while fetching SMI forms."],
] as const)("%s", (_name, call, method, args, fallback) => {
  beforeEach(() => vi.clearAllMocks());

  test("sends the request and returns the response data", async () => {
    mockedApi[method].mockResolvedValueOnce({ data: { message: "done" } });

    const result = await call();

    expect(mockedApi[method]).toHaveBeenCalledWith(...args);
    expect(result).toEqual({ ok: true, data: { message: "done" } });
  });

  test("returns its own fallback message when the server sends none", async () => {
    const error = new AxiosError("Request failed");
    error.response = { status: 500, data: {} } as AxiosResponse;
    mockedApi[method].mockRejectedValueOnce(error);

    expect(await call()).toMatchObject({ ok: false, error: fallback, status: 500 });
  });
});
