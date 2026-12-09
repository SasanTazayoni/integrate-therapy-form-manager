import { describe, test, expect, vi, beforeEach, type Mock } from "vitest";
import { sendFormLink, sendMultipleFormLinks } from "./formEmails";
import { THERAPIST_SIGNATURE } from "./therapistSignature";
import { DATA_NOTICE, PRIVACY_CONTACT_EMAIL, PRIVACY_POLICY_URL } from "./dataNotice";
import { RETENTION_YEARS } from "../server/cron/deleteInactiveClients";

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

let sendMock: Mock;

beforeEach(async () => {
  const resendModule = await import("resend") as unknown as { __sendMock: Mock };
  sendMock = resendModule.__sendMock;
  sendMock.mockReset();
  sendMock.mockResolvedValue({ data: { id: "test-email-id" }, error: null });
});

const sentEmail = () => sendMock.mock.calls[0]![0];

const expectDataNoticeBeforeSignature = (html: string, lastLink: string) => {
  expect(html.indexOf(lastLink)).toBeLessThan(html.indexOf(DATA_NOTICE));
  expect(html.indexOf(DATA_NOTICE)).toBeLessThan(html.indexOf(THERAPIST_SIGNATURE));
};

describe("sendFormLink", () => {
  test("sends one form's link to the client", async () => {
    await sendFormLink({
      to: "test@example.com",
      token: "abc123",
      formType: "YSQ",
      clientName: "Alice",
    });

    expect(sendMock).toHaveBeenCalledTimes(1);
    const email = sentEmail();
    expect(email.to).toBe("test@example.com");
    expect(email.from).toBe("from@test.com");
    expect(email.subject).toBe("Your Young Schema Questionnaire (YSQ)");
    expect(email.html).toContain("Dear Alice");
    expect(email.html).toContain("<strong>Young Schema Questionnaire (YSQ)</strong>");
    expect(email.html).toContain('href="https://test.com/YSQ/abc123"');
    expect(email.html).toContain(THERAPIST_SIGNATURE);
    expectDataNoticeBeforeSignature(email.html, "https://test.com/YSQ/abc123");
  });

  test("uses 'Sir/Madam' if clientName is undefined", async () => {
    await sendFormLink({ to: "test@example.com", token: "abc123", formType: "SMI" });

    expect(sentEmail().html).toContain("Dear Sir/Madam");
  });

  test("HTML-encodes clientName in email body", async () => {
    await sendFormLink({
      to: "test@example.com",
      token: "abc123",
      formType: "YSQ",
      clientName: '<script>alert("xss")</script>',
    });

    expect(sentEmail().html).toContain("&lt;script&gt;alert(&quot;xss&quot;)&lt;/script&gt;");
    expect(sentEmail().html).not.toContain("<script>");
  });

  test("throws Email delivery failed with the Resend error as cause", async () => {
    const resendError = { message: "API key is invalid", name: "validation_error", statusCode: 401 };
    sendMock.mockResolvedValueOnce({ data: null, error: resendError });

    const error = await sendFormLink({
      to: "fail@example.com",
      token: "abc123",
      formType: "YSQ",
    }).catch((error) => error);

    expect(error.message).toBe("Email delivery failed");
    expect(error.cause).toBe(resendError);
  });
});

describe("data notice", () => {
  test("tells the client how long the links last, who processes their data, and how to contact the practice", () => {
    expect(DATA_NOTICE).toContain("expire after 14 days");
    expect(RETENTION_YEARS).toBe(1);
    expect(DATA_NOTICE).toContain("deleted automatically one year after");
    for (const service of ["Render", "Neon", "Resend"]) expect(DATA_NOTICE).toContain(service);
    expect(DATA_NOTICE).toContain(`href="mailto:${PRIVACY_CONTACT_EMAIL}"`);
    expect(DATA_NOTICE).toContain(`href="${PRIVACY_POLICY_URL}"`);
  });
});

describe("sendMultipleFormLinks", () => {
  test("sends every form's link in one email", async () => {
    await sendMultipleFormLinks({
      email: "test@example.com",
      clientName: "Alice",
      links: [
        { formType: "YSQ", token: "token1" },
        { formType: "SMI", token: "token2" },
      ],
    });

    expect(sendMock).toHaveBeenCalledTimes(1);
    const email = sentEmail();
    expect(email.to).toBe("test@example.com");
    expect(email.from).toBe("from@test.com");
    expect(email.subject).toBe("Your forms from Integrate Therapy");
    expect(email.html).toContain("Dear Alice");
    expect(email.html).toContain("<strong>Young Schema Questionnaire (YSQ)</strong>");
    expect(email.html).toContain('href="https://test.com/YSQ/token1"');
    expect(email.html).toContain('href="https://test.com/SMI/token2"');
    expect(email.html).toContain(THERAPIST_SIGNATURE);
    expectDataNoticeBeforeSignature(email.html, "https://test.com/SMI/token2");
  });

  test("does nothing if there are no links", async () => {
    await sendMultipleFormLinks({ email: "test@example.com", links: [] });

    expect(sendMock).not.toHaveBeenCalled();
  });

  test("throws Email delivery failed if Resend returns an error", async () => {
    sendMock.mockResolvedValueOnce({
      data: null,
      error: { message: "API key is invalid", name: "validation_error", statusCode: 401 },
    });

    await expect(
      sendMultipleFormLinks({ email: "fail@example.com", links: [{ formType: "SMI", token: "token2" }] })
    ).rejects.toThrow("Email delivery failed");
  });
});
