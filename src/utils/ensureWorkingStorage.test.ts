import { describe, test, expect } from "vitest";
import { ensureWorkingStorage, MemoryStorage } from "./ensureWorkingStorage";

describe("ensureWorkingStorage", () => {
  test("leaves working storage untouched", () => {
    const local = new MemoryStorage();
    const session = new MemoryStorage();
    const target = { localStorage: local, sessionStorage: session };

    expect(ensureWorkingStorage([target])).toEqual([]);
    expect(target.localStorage).toBe(local);
    expect(target.sessionStorage).toBe(session);
  });

  test("replaces storage whose methods are missing, as Node's built-in web storage can be", () => {
    const target: Record<string, unknown> = { localStorage: {}, sessionStorage: {} };

    expect(ensureWorkingStorage([target])).toEqual(["localStorage", "sessionStorage"]);
    const session = target.sessionStorage as Storage;
    session.setItem("token", "abc");
    expect(session.getItem("token")).toBe("abc");
  });

  test("replaces storage whose getter throws", () => {
    const target = {};
    Object.defineProperty(target, "sessionStorage", {
      configurable: true,
      get() {
        throw new Error("web storage unavailable");
      },
    });

    ensureWorkingStorage([target]);

    expect(typeof (target as { sessionStorage: Storage }).sessionStorage.getItem).toBe("function");
  });

  test("replaces storage that throws when its methods are checked", () => {
    const throwingStorage = {};
    Object.defineProperty(throwingStorage, "getItem", {
      get() {
        throw new Error("access denied");
      },
    });
    const target: Record<string, unknown> = {
      localStorage: throwingStorage,
      sessionStorage: new MemoryStorage(),
    };

    expect(ensureWorkingStorage([target])).toEqual(["localStorage"]);
    expect(target.localStorage).toBeInstanceOf(MemoryStorage);
  });

  test("adds storage when it is missing entirely", () => {
    const target: Record<string, unknown> = {};

    ensureWorkingStorage([target]);

    expect(target.localStorage).toBeInstanceOf(MemoryStorage);
    expect(target.sessionStorage).toBeInstanceOf(MemoryStorage);
  });

  test("handles the same object passed twice only once", () => {
    const target: Record<string, unknown> = {};

    expect(ensureWorkingStorage([target, target])).toEqual(["localStorage", "sessionStorage"]);
  });
});

describe("MemoryStorage", () => {
  test("behaves like the Web Storage API", () => {
    const storage = new MemoryStorage();

    storage.setItem("a", "1");
    storage.setItem("b", "2");
    expect(storage.length).toBe(2);
    expect(storage.key(0)).toBe("a");
    expect(storage.key(5)).toBeNull();
    expect(storage.getItem("missing")).toBeNull();

    storage.removeItem("a");
    expect(storage.getItem("a")).toBeNull();
    expect(storage.length).toBe(1);

    storage.clear();
    expect(storage.length).toBe(0);
  });

  test("stores values as strings", () => {
    const storage = new MemoryStorage();

    storage.setItem("n", 5 as unknown as string);

    expect(storage.getItem("n")).toBe("5");
  });
});
