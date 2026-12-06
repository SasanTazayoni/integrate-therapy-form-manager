export type DatabaseConnection = { connectionString: string; schema?: string };

export function parseDatabaseUrl(url: string | undefined): DatabaseConnection {
  if (!url) return { connectionString: "" };

  const parsed = new URL(url);
  const schema = parsed.searchParams.get("schema") || undefined;
  parsed.searchParams.delete("schema");

  return schema ? { connectionString: parsed.toString(), schema } : { connectionString: url };
}
