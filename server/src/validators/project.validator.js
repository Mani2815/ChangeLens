import { z } from 'zod';
import { PROJECT_STATUSES } from '../utils/constants.js';
import { hasAtLeastOneField, searchQuerySchema } from './common.validator.js';

export const listProjectsQuerySchema = z
  .object({
    status: z.enum(PROJECT_STATUSES).optional(),
    search: searchQuerySchema.optional(),
  })
  .strict();

export const createProjectBodySchema = z
  .object({
    name: z
      .string({ required_error: 'Project name is required.' })
      .trim()
      .min(2, 'Project name must be at least 2 characters long.')
      .max(100, 'Project name must not exceed 100 characters.'),
    description: z
      .string()
      .trim()
      .max(1000, 'Project description must not exceed 1000 characters.')
      .optional(),
    status: z.enum(PROJECT_STATUSES).optional(),
  })
  .strict();

export const updateProjectBodySchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, 'Project name must be at least 2 characters long.')
      .max(100, 'Project name must not exceed 100 characters.')
      .optional(),
    description: z
      .string()
      .trim()
      .max(1000, 'Project description must not exceed 1000 characters.')
      .optional(),
    status: z.enum(PROJECT_STATUSES).optional(),
  })
  .strict()
  .refine(hasAtLeastOneField, {
    message: 'Provide at least one updatable field.',
  });
