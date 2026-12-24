export const PROJECT_STATUSES = [
  { value: 'active', label: 'Active' },
  { value: 'archived', label: 'Archived' },
];

export const SERVICE_TYPES = [
  { value: 'frontend', label: 'Frontend' },
  { value: 'backend', label: 'Backend/API' },
  { value: 'database', label: 'Database' },
  { value: 'external_service', label: 'External Service' },
  { value: 'infrastructure', label: 'Infrastructure' },
];

export const CRITICALITY_LEVELS = [
  { value: 'low', label: 'Low' },
  { value: 'medium', label: 'Medium' },
  { value: 'high', label: 'High' },
  { value: 'critical', label: 'Critical' },
];

export const DEPENDENCY_TYPES = [
  { value: 'API', label: 'API' },
  { value: 'data', label: 'Data' },
  { value: 'integration', label: 'Integration' },
  { value: 'infrastructure', label: 'Infrastructure' },
];

export const CHANGE_TYPES = [
  { value: 'api_modification', label: 'API Modification' },
  { value: 'database_schema_change', label: 'Database Schema Change' },
  { value: 'feature_enhancement', label: 'Feature Enhancement' },
  { value: 'bug_fix', label: 'Bug Fix' },
  { value: 'configuration_change', label: 'Configuration Change' },
];

export const CHANGE_PRIORITIES = CRITICALITY_LEVELS;

export const CHANGE_STATUSES = [
  { value: 'draft', label: 'Draft' },
  { value: 'in_review', label: 'In Review' },
  { value: 'approved', label: 'Approved' },
];

export const CHECK_STATUSES = [
  { value: 'pending', label: 'Pending' },
  { value: 'passed', label: 'Passed' },
  { value: 'failed', label: 'Failed' },
];

export function getLabel(list, value, fallback = value) {
  const match = list.find((item) => item.value === value);
  return match ? match.label : fallback || '—';
}

export const SERVICE_TYPE_LABELS = Object.fromEntries(
  SERVICE_TYPES.map((item) => [item.value, item.label])
);

export const CHANGE_TYPE_LABELS = Object.fromEntries(
  CHANGE_TYPES.map((item) => [item.value, item.label])
);

export const ACTIVITY_LABELS = {
  change_request_created: 'Change Created',
  change_request_updated: 'Change Updated',
  impact_analysis_completed: 'Impact Analyzed',
  validation_checks_generated: 'Checks Generated',
  validation_checks_invalidated: 'Checks Invalidated',
  validation_check_added: 'Check Added',
  validation_check_updated: 'Check Updated',
  validation_check_deleted: 'Check Deleted',
  status_changed: 'Status Changed',
  change_request_approved: 'Change Approved',
};
