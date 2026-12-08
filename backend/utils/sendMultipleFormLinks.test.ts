import { describe, test, expect, vi, beforeEach, type Mock } from "vitest";
import { sendMultipleFormLinks } from "./sendMultipleFormLinks";
import { THERAPIST_SIGNATURE } from "./therapistSignature";

vi.mock("./requiredEnv", () => ({
  getEnvVar: vi.fn((key: string) => {
    if (key === "RESEND_API_KEY") return "test-api-key";
    if (key === "FROM_EMAIL") return "from@test.com";
    throw new Error(`Unknown getEnvVar key: ${key}`);
  }),
}));

vi.mock("./getFrontendBaseUrl", () => ({
  getFrontendBaseUrl: vi.fn(() => "https://test.com"),
}));

vi.mock("resend", () => {
  const sendMock = vi.fn();
  return {
    Resend: vi.fn(function () { return ({
      emails: { send: sendMock },
    }); }),
    __sendMock: sendMock,
  };
});

describe("sendMultipleFormLinks", () => {
  let sendMock: Mock;

  beforeEach(async () => {
    const resendModule = await import("resend") as unknown as { __sendMock: Mock };
    sendMock = resendModule.__sendMock;
    sendMock.mockReset();
    sendMock.mockResolvedValue({ data: { id: "test-email-id" }, error: null });
  });

  test("sends an email with multiple forms", async () => {
    const links = [
      { formType: "YSQ" as const, token: "token1" },
      { formType: "SMI" as const, token: "token2" },
    ];

    await sendMultipleFormLinks({
      email: "test@example.com",
      clientName: "Alice",
      links,
    });

    expect(sendMock).toHaveBeenCalledTimes(1);
    const callArgs = sendMock.mock.calls[0]![0];
    expect(callArgs.to).toBe("test@example.com");
    expect(callArgs.from).toBe("from@test.com");
    expect(callArgs.subject).toContain("Your forms from Integrate Therapy");
    expect(callArgs.html).toContain("Dear Alice");
    expect(callArgs.html).toContain("YSQ");
    expect(callArgs.html).toContain("SMI");
    expect(callArgs.html).toContain("https://test.com/YSQ/token1");
    expect(callArgs.html).toContain("https://test.com/SMI/token2");
    expect(callArgs.html).toContain(THERAPIST_SIGNATURE);
  });

  test("throws Email delivery failed if Resend returns an error", async () => {
    const links = [{ formType: "YSQ" as const, token: "token1" }];
    sendMock.mockResolvedValueOnce({
      data: null,
      error: { message: "API key is invalid", name: "validation_error", statusCode: 401 },
    });

    await expect(
      sendMultipleFormLinks({
        email: "fail@example.com",
        clientName: "Bob",
        links,
      })
    ).rejects.toThrow("Email delivery failed");
  });

  test("preserves original Resend error as cause", async () => {
    const resendError = { message: "API key is invalid", name: "validation_error", statusCode: 401 };
    const links = [{ formType: "SMI" as const, token: "token2" }];
    sendMock.mockResolvedValueOnce({ data: null, error: resendError });

    const error = await sendMultipleFormLinks({
      email: "fail@example.com",
      clientName: "Carol",
      links,
    }).catch((error) => error);

    expect(error.message).toBe("Email delivery failed");
    expect(error.cause).toBe(resendError);
  });

  test("does nothing if there are no links", async () => {
    await sendMultipleFormLinks({
      email: "test@example.com",
      links: [],
    });

    expect(sendMock).not.toHaveBeenCalled();
  });

  test("uses 'Sir/Madam' if clientName is undefined", async () => {
    const links = [{ formType: "YSQ" as const, token: "token1" }];

    await sendMultipleFormLinks({
      email: "test@example.com",
      links,
    });

    const callArgs = sendMock.mock.calls[0]![0];
    expect(callArgs.html).toContain("Dear Sir/Madam");
  });

  test("HTML-encodes clientName in email body", async () => {
    const links = [{ formType: "YSQ" as const, token: "token1" }];

    await sendMultipleFormLinks({
      email: "test@example.com",
      clientName: '<script>alert("xss")</script>',
      links,
    });

    const callArgs = sendMock.mock.calls[0]![0];
    expect(callArgs.html).toContain("&lt;script&gt;alert(&quot;xss&quot;)&lt;/script&gt;");
    expect(callArgs.html).not.toContain("<script>");
  });
});
