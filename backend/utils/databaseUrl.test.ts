import { describe, test, expect } from "vitest";
import { parseDatabaseUrl } from "./databaseUrl";

describe("parseDatabaseUrl", () => {
  test("returns the URL unchanged and no schema when none is given", () => {
    const url = "postgresql://user:pass@host/db?sslmode=require";

    expect(parseDatabaseUrl(url)).toEqual({ connectionString: url });
  });

  test("moves the schema parameter out of the URL and into its own field", () => {
    const result = parseDatabaseUrl("postgresql://user:pass@host/db?sslmode=require&schema=part8_check");

    expect(result.schema).toBe("part8_check");
    expect(result.connectionString).toBe("postgresql://user:pass@host/db?sslmode=require");
  });

  test("ignores an empty schema parameter", () => {
    const result = parseDatabaseUrl("postgresql://user:pass@host/db?schema=");

    expect(result.schema).toBeUndefined();
  });

  test("returns an empty connection string when the URL is missing", () => {
    expect(parseDatabaseUrl(undefined)).toEqual({ connectionString: "" });
  });
});
