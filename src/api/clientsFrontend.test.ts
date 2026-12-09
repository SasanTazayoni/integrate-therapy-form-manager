import { describe, test, expect, vi, beforeEach, type Mock } from "vitest";
import { AxiosError, type AxiosResponse } from "axios";
import api from "./api";
import {
  fetchClientStatus,
  addClient,
  deleteClient,
  deactivateClient,
  activateClient,
} from "./clientsFrontend";

vi.mock("./api", () => ({
  default: {
    get: vi.fn(),
    post: vi.fn(),
    delete: vi.fn(),
    patch: vi.fn(),
  },
}));

const mockedApi = api as unknown as Record<"get" | "post" | "delete" | "patch", Mock>;
const email = "test@example.com";

describe.each([
  ["fetchClientStatus", () => fetchClientStatus(email), "get", ["/clients/form-status", { params: { email } }], "Network error while fetching client status."],
  ["addClient", () => addClient(email), "post", ["/clients/add", { email }], "Network error while adding client."],
  ["deleteClient", () => deleteClient(email), "delete", ["/clients/by-email", { params: { email } }], "Network error while deleting client."],
  ["deactivateClient", () => deactivateClient(email), "patch", ["/clients/deactivate", null, { params: { email } }], "Network error while deactivating client."],
  ["activateClient", () => activateClient(email), "patch", ["/clients/activate", null, { params: { email } }], "Network error while activating client."],
] as const)("%s", (_name, call, method, args, fallback) => {
  beforeEach(() => vi.clearAllMocks());

  test("sends the request and returns the response data", async () => {
    mockedApi[method].mockResolvedValueOnce({ data: { message: "done" } });

    const result = await call();

    expect(mockedApi[method]).toHaveBeenCalledWith(...args);
    expect(result).toEqual({ ok: true, data: { message: "done" } });
  });

  test("returns the server's error, or its own fallback message", async () => {
    const error = new AxiosError("Request failed");
    error.response = { status: 500, data: {} } as AxiosResponse;
    mockedApi[method].mockRejectedValueOnce(error);

    expect(await call()).toMatchObject({ ok: false, error: fallback, status: 500 });
  });
});
