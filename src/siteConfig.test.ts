import { describe, test, expect } from "vitest";
import indexHtmlSource from "../index.html?raw";
import manifestSource from "../public/site.webmanifest?raw";

const indexHtml = new DOMParser().parseFromString(indexHtmlSource, "text/html");
const manifest = JSON.parse(manifestSource);

const meta = (name: string) =>
  indexHtml.querySelector(`meta[name="${name}"]`)?.getAttribute("content");

describe("index.html", () => {
  test("tells search engines not to index or follow any page, including form links", () => {
    expect(meta("robots")).toBe("noindex, nofollow");
  });

  test("never sends the page address, which can contain a form token, to other sites", () => {
    expect(meta("referrer")).toBe("no-referrer");
  });
});

describe("site.webmanifest", () => {
  test("opens installed copies of the app on the dashboard, whatever the base path", () => {
    expect(manifest).toMatchObject({ id: "./", start_url: "./", scope: "./" });
  });

  test("finds its icons next to it, whatever the base path", () => {
    const iconPaths: string[] = manifest.icons.map((icon: { src: string }) => icon.src);

    expect(iconPaths).toEqual(["android-chrome-192x192.png", "android-chrome-512x512.png"]);
  });
});

describe("index.html manifest link", () => {
  test("points at the copy in public/, so Vite adds the base path", () => {
    expect(indexHtml.querySelector('link[rel="manifest"]')?.getAttribute("href")).toBe(
      "/site.webmanifest"
    );
  });
});
