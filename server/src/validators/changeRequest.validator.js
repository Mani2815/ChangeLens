import { z } from 'zod';
import {
  CHANGE_PRIORITIES,
  CHANGE_STATUSES,
  CHANGE_TYPES,
  VALIDATION_CHECK_STATUSES,
} from '../utils/constants.js';
import { hasAtLeastOneField, objectIdSchema, searchQuerySchema } from './common.validator.js';

export const listChangesQuerySchema = z
  .object({
    status: z.enum(CHANGE_STATUSES).optional(),
    changeType: z.enum(CHANGE_TYPES).optional(),
    priority: z.enum(CHANGE_PRIORITIES).optional(),
    targetServiceId: objectIdSchema.optional(),
    search: searchQuerySchema.optional(),
  })
  .strict();

export const createChangeBodySchema = z
  .object({
    targetServiceId: objectIdSchema,
    title: z
      .string({ required_error: 'Change request title is required.' })
      .trim()
      .min(3, 'Change request title must be at least 3 characters long.')
      .max(150, 'Change request title must not exceed 150 characters.'),
    description: z
      .string({ required_error: 'Change request description is required.' })
      .trim()
      .min(3, 'Change request description must be at least 3 characters long.')
      .max(2000, 'Change request description must not exceed 2000 characters.'),
    changeType: z.enum(CHANGE_TYPES, {
      errorMap: () => ({
        message: `Change type must be one of: ${CHANGE_TYPES.join(', ')}.`,
      }),
    }),
    priority: z.enum(CHANGE_PRIORITIES).optional(),
  })
  .strict();

export const updateChangeBodySchema = z
  .object({
    targetServiceId: objectIdSchema.optional(),
    title: z
      .string()
      .trim()
      .min(3, 'Change request title must be at least 3 characters long.')
      .max(150, 'Change request title must not exceed 150 characters.')
      .optional(),
    description: z
      .string()
      .trim()
      .min(3, 'Change request description must be at least 3 characters long.')
      .max(2000, 'Change request description must not exceed 2000 characters.')
      .optional(),
    changeType: z.enum(CHANGE_TYPES).optional(),
    priority: z.enum(CHANGE_PRIORITIES).optional(),
  })
  .strict()
  .refine(hasAtLeastOneField, {
    message: 'Provide at least one updatable field.',
  });

export const createCheckBodySchema = z
  .object({
    serviceId: objectIdSchema,
    title: z
      .string({ required_error: 'Validation check title is required.' })
      .trim()
      .min(2, 'Validation check title must be at least 2 characters long.')
      .max(200, 'Validation check title must not exceed 200 characters.'),
    expectedResult: z
      .string()
      .trim()
      .max(1000, 'expectedResult must not exceed 1000 characters.')
      .optional(),
    actualResult: z
      .string()
      .trim()
      .max(1000, 'actualResult must not exceed 1000 characters.')
      .optional(),
    required: z.boolean().optional(),
  })
  .strict();

export const emptyBodySchema = z.object({}).strict().default({});

export const updateCheckBodySchema = z
  .object({
    title: z
      .string()
      .trim()
      .min(2, 'Validation check title must be at least 2 characters long.')
      .max(200, 'Validation check title must not exceed 200 characters.')
      .optional(),
    expectedResult: z
      .string()
      .trim()
      .max(1000, 'expectedResult must not exceed 1000 characters.')
      .optional(),
    actualResult: z
      .string()
      .trim()
      .max(1000, 'actualResult must not exceed 1000 characters.')
      .optional(),
    required: z.boolean().optional(),
    status: z.enum(VALIDATION_CHECK_STATUSES).optional(),
  })
  .strict()
  .refine(hasAtLeastOneField, {
    message: 'Provide at least one updatable field.',
  });
