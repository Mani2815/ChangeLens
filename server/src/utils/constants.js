export const PROJECT_STATUSES = Object.freeze(['active', 'archived']);

export const SERVICE_TYPES = Object.freeze([
  'frontend',
  'backend',
  'database',
  'external_service',
  'infrastructure',
]);

export const CRITICALITY_LEVELS = Object.freeze(['low', 'medium', 'high', 'critical']);

export const DEPENDENCY_TYPES = Object.freeze(['API', 'data', 'integration', 'infrastructure']);

export const CHANGE_TYPES = Object.freeze([
  'api_modification',
  'database_schema_change',
  'feature_enhancement',
  'bug_fix',
  'configuration_change',
]);

export const CHANGE_PRIORITIES = Object.freeze(['low', 'medium', 'high', 'critical']);

export const CHANGE_STATUSES = Object.freeze(['draft', 'in_review', 'approved']);

export const IMPACT_LEVELS = Object.freeze(['direct', 'indirect']);

export const VALIDATION_CHECK_STATUSES = Object.freeze(['pending', 'passed', 'failed']);

export const VALIDATION_CHECK_SOURCES = Object.freeze(['manual', 'generated']);

export const ACTIVITY_TYPES = Object.freeze([
  'change_request_created',
  'change_request_updated',
  'impact_analysis_completed',
  'validation_checks_generated',
  'validation_checks_invalidated',
  'validation_check_added',
  'validation_check_updated',
  'validation_check_deleted',
  'status_changed',
  'change_request_approved',
]);

/**
 * Normalizes entity names for case-insensitive uniqueness comparisons.
 */
export function normalizeName(value) {
  return typeof value === 'string' ? value.trim().toLowerCase() : value;
}
