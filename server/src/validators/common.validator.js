import { z } from 'zod';

const OBJECT_ID_REGEX = /^[0-9a-fA-F]{24}$/;

export const objectIdSchema = z
  .string({ required_error: 'Identifier is required.' })
  .trim()
  .regex(OBJECT_ID_REGEX, 'Must be a valid 24-character hexadecimal ObjectId.');

export const searchQuerySchema = z
  .string()
  .trim()
  .max(100, 'Search query must not exceed 100 characters.');

export const emptyQuerySchema = z.object({}).strict();

export const projectIdParamSchema = z.object({ projectId: objectIdSchema }).strict();
export const serviceIdParamSchema = z.object({ serviceId: objectIdSchema }).strict();
export const dependencyIdParamSchema = z.object({ dependencyId: objectIdSchema }).strict();
export const changeIdParamSchema = z.object({ changeId: objectIdSchema }).strict();
export const checkIdParamSchema = z
  .object({
    changeId: objectIdSchema,
    checkId: objectIdSchema,
  })
  .strict();

export function hasAtLeastOneField(value) {
  return Object.keys(value).length > 0;
}
