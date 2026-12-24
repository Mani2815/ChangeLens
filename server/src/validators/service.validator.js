import { z } from 'zod';
import { CRITICALITY_LEVELS, SERVICE_TYPES } from '../utils/constants.js';
import { hasAtLeastOneField, searchQuerySchema } from './common.validator.js';

export const listServicesQuerySchema = z
  .object({
    type: z.enum(SERVICE_TYPES).optional(),
    criticality: z.enum(CRITICALITY_LEVELS).optional(),
    search: searchQuerySchema.optional(),
  })
  .strict();

export const createServiceBodySchema = z
  .object({
    name: z
      .string({ required_error: 'Service name is required.' })
      .trim()
      .min(2, 'Service name must be at least 2 characters long.')
      .max(100, 'Service name must not exceed 100 characters.'),
    description: z
      .string()
      .trim()
      .max(1000, 'Service description must not exceed 1000 characters.')
      .optional(),
    type: z.enum(SERVICE_TYPES, {
      errorMap: () => ({
        message: `Service type must be one of: ${SERVICE_TYPES.join(', ')}.`,
      }),
    }),
    criticality: z
      .enum(CRITICALITY_LEVELS, {
        errorMap: () => ({
          message: `Criticality must be one of: ${CRITICALITY_LEVELS.join(', ')}.`,
        }),
      })
      .optional(),
  })
  .strict();

export const updateServiceBodySchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, 'Service name must be at least 2 characters long.')
      .max(100, 'Service name must not exceed 100 characters.')
      .optional(),
    description: z
      .string()
      .trim()
      .max(1000, 'Service description must not exceed 1000 characters.')
      .optional(),
    type: z.enum(SERVICE_TYPES).optional(),
    criticality: z.enum(CRITICALITY_LEVELS).optional(),
  })
  .strict()
  .refine(hasAtLeastOneField, {
    message: 'Provide at least one updatable field.',
  });
