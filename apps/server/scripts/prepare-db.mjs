// Crea/actualiza la base SQLite local a partir del esquema de Prisma.
import { execSync } from 'node:child_process';

const env = { ...process.env, DATABASE_URL: process.env.DATABASE_URL ?? 'file:./dev.db' };
execSync('pnpm exec prisma db push --skip-generate --accept-data-loss', { stdio: 'inherit', env });
