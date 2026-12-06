import "../env";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../generated/prisma/client";
import { parseDatabaseUrl } from "../utils/databaseUrl";

const { connectionString, schema } = parseDatabaseUrl(process.env.DATABASE_URL);

const adapter = new PrismaPg({ connectionString, connectionTimeoutMillis: 5_000 }, { schema });

const prisma = new PrismaClient({ adapter });

export default prisma;
