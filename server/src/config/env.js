import { z } from 'zod';

const envSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.coerce.number().int().min(1).max(65535).default(5000),
    MONGODB_URI: z.string().trim().optional().default(''),
    CLIENT_ORIGIN: z.string().trim().default('http://localhost:5173'),
  })
  .superRefine((data, ctx) => {
    if (data.MONGODB_URI) {
      const isValidMongoScheme =
        data.MONGODB_URI.startsWith('mongodb://') || data.MONGODB_URI.startsWith('mongodb+srv://');
      if (!isValidMongoScheme) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['MONGODB_URI'],
          message: 'MONGODB_URI must start with mongodb:// or mongodb+srv://',
        });
      }
    }

    if (data.NODE_ENV === 'production' && !data.MONGODB_URI) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['MONGODB_URI'],
        message: 'MONGODB_URI is required when NODE_ENV is production',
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
