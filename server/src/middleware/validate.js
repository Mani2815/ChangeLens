import { AppError } from '../utils/AppError.js';

function formatZodIssues(error) {
  return error.issues.map((issue) => ({
    field: issue.path.join('.') || 'request',
    message: issue.message,
  }));
}

/**
 * Validates params, query, and/or body with Zod schemas before controllers run.
 */
export function validateRequest({ params, query, body } = {}) {
  return (req, _res, next) => {
    const details = [];

    if (params) {
      const result = params.safeParse(req.params);
      if (!result.success) {
        details.push(...formatZodIssues(result.error));
      } else {
        req.params = result.data;
      }
    }

    if (query) {
      const result = query.safeParse(req.query);
      if (!result.success) {
        details.push(...formatZodIssues(result.error));
      } else {
        req.query = result.data;
      }
    }

    if (body) {
      const result = body.safeParse(req.body);
      if (!result.success) {
        details.push(...formatZodIssues(result.error));
      } else {
        req.body = result.data;
      }
    }

    if (details.length > 0) {
      return next(new AppError(400, 'VALIDATION_ERROR', 'Invalid request input.', details));
    }

    return next();
  };
}
