import { describe, test, expect } from "vitest";
import readme from "../README.md?raw";
import { contentSecurityPolicy, securityHeaders } from "./securityHeaders";

const directives = (policy: string) =>
  Object.fromEntries(
    policy.split("; ").map((directive) => {
      const [name, ...sources] = directive.split(" ");
      return [name, sources];
    })
  );

describe("contentSecurityPolicy", () => {
  test("no other site can put the app in a frame", () => {
    expect(directives(contentSecurityPolicy())["frame-ancestors"]).toEqual(["'none'"]);
  });

  test("scripts only come from the app itself, never inline or eval", () => {
    expect(directives(contentSecurityPolicy())["script-src"]).toEqual(["'self'"]);
    expect(contentSecurityPolicy()).not.toMatch(/unsafe-inline|unsafe-eval|\*/);
  });

  test("anything not listed falls back to the app itself, and plugins are blocked", () => {
    const policy = directives(contentSecurityPolicy());
    expect(policy["default-src"]).toEqual(["'self'"]);
    expect(policy["object-src"]).toEqual(["'none'"]);
    expect(policy["base-uri"]).toEqual(["'self'"]);
    expect(policy["form-action"]).toEqual(["'self'"]);
  });

  test("allows Google Fonts, which the stylesheet imports", () => {
    const policy = directives(contentSecurityPolicy());
    expect(policy["style-src"]).toEqual(["'self'", "https://fonts.googleapis.com"]);
    expect(policy["font-src"]).toEqual(["https://fonts.gstatic.com"]);
  });

  test("lets the app call a backend on another address", () => {
    expect(directives(contentSecurityPolicy("https://api.example.com/base/"))["connect-src"]).toEqual([
      "'self'",
      "https://api.example.com",
    ]);
  });

  test.each([undefined, "", "/", "not a url", "javascript:alert(1)"])(
    "only allows the app's own address when the API URL is %j",
    (apiUrl) => {
      expect(directives(contentSecurityPolicy(apiUrl))["connect-src"]).toEqual(["'self'"]);
    }
  );
});

describe("securityHeaders", () => {
  test("sends the policy and the other protective headers", () => {
    expect(securityHeaders("https://api.example.com")).toEqual({
      "Content-Security-Policy": contentSecurityPolicy("https://api.example.com"),
      "X-Frame-Options": "DENY",
      "X-Content-Type-Options": "nosniff",
      "Referrer-Policy": "no-referrer",
      "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
      "Strict-Transport-Security": "max-age=31536000; includeSubDomains",
    });
  });
});

describe("README", () => {
  test("lists the same headers to add on Render", () => {
    for (const [name, value] of Object.entries(securityHeaders("https://your-backend.onrender.com"))) {
      expect(readme).toContain(`| \`${name}\` | \`${value}\` |`);
    }
  });
});
