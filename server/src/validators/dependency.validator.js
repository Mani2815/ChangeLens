import { z } from 'zod';
import { DEPENDENCY_TYPES } from '../utils/constants.js';
import { objectIdSchema } from './common.validator.js';

export const listDependenciesQuerySchema = z
  .object({
    type: z.enum(DEPENDENCY_TYPES).optional(),
  })
  .strict();

export const createDependencyBodySchema = z
  .object({
    sourceServiceId: objectIdSchema,
    targetServiceId: objectIdSchema,
    type: z
      .enum(DEPENDENCY_TYPES, {
        errorMap: () => ({
          message: `Dependency type must be one of: ${DEPENDENCY_TYPES.join(', ')}.`,
        }),
      })
      .optional(),
    description: z
      .string()
      .trim()
      .max(500, 'Dependency description must not exceed 500 characters.')
      .optional(),
  })
  .strict()
  .refine((data) => data.sourceServiceId !== data.targetServiceId, {
    path: ['targetServiceId'],
    message: 'A service cannot depend on itself.',
  });
