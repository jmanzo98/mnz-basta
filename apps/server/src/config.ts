import { z } from 'zod';

const EnvSchema = z.object({
  PORT: z.coerce.number().int().default(3001),
  CLIENT_ORIGIN: z.string().default('http://localhost:5173'),
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent']).default('info'),
  ROOM_STORE: z.enum(['memory', 'redis']).default('memory'),
  REDIS_URL: z.string().default('redis://localhost:6379'),
  DATABASE_URL: z.string().default('file:./dev.db'),
  NODE_ENV: z.string().default('development'),
  /** 'e2e' acorta cuentas regresivas y resultados para pruebas de navegador. */
  TIMING_PRESET: z.enum(['default', 'e2e']).default('default'),
});

export type Env = z.infer<typeof EnvSchema>;

export const loadEnv = (source: NodeJS.ProcessEnv = process.env): Env => EnvSchema.parse(source);

/** Duraciones de fase. `timeScale` > 1 acelera todo (solo para pruebas). */
export interface Timing {
  countdownMs: number;
  letterDrawMs: number;
  stopGraceMs: number;
  answerToleranceMs: number;
  reconnectWindowMs: number;
  resultsMs: number;
  /** Divide las duraciones basadas en segundos de la configuración de sala. */
  timeScale: number;
}

export const defaultTiming = (): Timing => ({
  countdownMs: 3000,
  letterDrawMs: 2200,
  // Solo cubre la latencia: el cliente congela la hoja al instante del BASTA.
  stopGraceMs: 1500,
  answerToleranceMs: 500,
  reconnectWindowMs: 60_000,
  resultsMs: 20_000,
  timeScale: 1,
});

export const timingForPreset = (preset: Env['TIMING_PRESET']): Timing =>
  preset === 'e2e'
    ? {
        ...defaultTiming(),
        countdownMs: 800,
        letterDrawMs: 1200,
        resultsMs: 6000,
        reconnectWindowMs: 20_000,
      }
    : defaultTiming();
