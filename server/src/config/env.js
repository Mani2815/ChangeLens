import { z } from 'zod';

const booleanEnvSchema = z.preprocess((value) => {
  if (typeof value === 'boolean') return value;
  if (typeof value === 'string') {
    const normalized = value.trim().toLowerCase();
    if (normalized === '' || normalized === 'false') return false;
    if (normalized === 'true') return true;
  }
  return value;
}, z.boolean().default(false));

const envSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.coerce.number().int().min(1).max(65535).default(5001),
    MONGODB_URI: z.string().trim().optional().default(''),
    TEST_MONGODB_URI: z.string().trim().optional().default(''),
    CLIENT_ORIGIN: z.string().trim().default('http://localhost:5173'),
    PUBLIC_DEMO_MODE: booleanEnvSchema,
    DEMO_ACCESS_KEY: z.string().trim().optional().default(''),
  })
  .superRefine((data, ctx) => {
    for (const key of ['MONGODB_URI', 'TEST_MONGODB_URI']) {
      const value = data[key];
      if (value) {
        const isValidMongoScheme =
          value.startsWith('mongodb://') || value.startsWith('mongodb+srv://');
        if (!isValidMongoScheme) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: [key],
            message: `${key} must start with mongodb:// or mongodb+srv://`,
          });
        }
      }
    }

    if (data.NODE_ENV === 'production') {
      for (const value of data.CLIENT_ORIGIN.split(',')) {
        const origin = value.trim();
        if (
          !URL.canParse(origin) ||
          new URL(origin).protocol !== 'https:' ||
          new URL(origin).origin !== origin
        ) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ['CLIENT_ORIGIN'],
            message: 'Set explicit HTTPS origins in production.',
          });
          break;
        }
      }
    }
    if (data.NODE_ENV === 'production' && !data.MONGODB_URI) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['MONGODB_URI'],
        message: 'MONGODB_URI is required when NODE_ENV is production',
      });
    }
    if (
      data.NODE_ENV === 'production' &&
      !data.PUBLIC_DEMO_MODE &&
      data.DEMO_ACCESS_KEY.length < 16
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['DEMO_ACCESS_KEY'],
        message:
          'DEMO_ACCESS_KEY (minimum 16 characters) is required in production unless PUBLIC_DEMO_MODE=true',
      });
    }
  });

export function parseEnv(rawEnv = process.env) {
  const result = envSchema.safeParse(rawEnv);

  if (!result.success) {
    const formatted = result.error.issues
      .map((issue) => `${issue.path.join('.')}: ${issue.message}`)
      .join('; ');
    throw new Error(`Invalid environment configuration — ${formatted}`);
  }

  return {
    ...result.data,
    allowedOrigins: result.data.CLIENT_ORIGIN.split(',')
      .map((origin) => origin.trim())
      .filter(Boolean),
  };
}

export const env = parseEnv();
