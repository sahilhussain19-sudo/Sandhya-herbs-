import { defineConfig } from 'drizzle-kit';
import * as dotenv from 'dotenv';

dotenv.config();

const sqlHost = process.env.SQL_HOST;
const sqlDbName = process.env.SQL_DB_NAME;
const user = process.env.SQL_ADMIN_USER || process.env.SQL_USER;
const password = process.env.SQL_ADMIN_PASSWORD || process.env.SQL_PASSWORD;
const port = process.env.SQL_PORT ? Number(process.env.SQL_PORT) : undefined;
const databaseUrl = process.env.DATABASE_URL;

if (!databaseUrl && (!sqlHost || !sqlDbName || !user || !password)) {
  throw new Error('Set SQL_HOST, SQL_DB_NAME, SQL_USER/SQL_ADMIN_USER, and SQL_PASSWORD/SQL_ADMIN_PASSWORD (or DATABASE_URL).');
}

console.log(`Using user: ${user || 'DATABASE_URL'} to connect to database.`);

export default defineConfig({
  schema: './src/db/schema.ts',
  out: './drizzle',
  dialect: 'postgresql',
  schemaFilter: ['public'],
  dbCredentials: databaseUrl && !sqlHost
    ? { url: databaseUrl }
    : {
        host: sqlHost!,
        port,
        user: user!,
        password: password!,
        database: sqlDbName!,
        ssl: false,
      },
  verbose: true,
});
