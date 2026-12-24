import { Link } from 'react-router-dom';
import {
  Activity,
  CheckCircle2,
  ClipboardCheck,
  FilePlus2,
  GitCompare,
  Pencil,
  Trash2,
} from 'lucide-react';
import { ACTIVITY_LABELS } from '../../utils/constants.js';
import { formatDateTime } from '../../utils/formatters.js';

function ActivityIcon({ action }) {
  switch (action) {
    case 'change_request_created':
      return <FilePlus2 className="w-3.5 h-3.5 text-[#C2410C]" />;
    case 'impact_analysis_completed':
      return <GitCompare className="w-3.5 h-3.5 text-[#C2410C]" />;
    case 'validation_checks_generated':
    case 'validation_check_added':
    case 'validation_check_updated':
      return <ClipboardCheck className="w-3.5 h-3.5 text-neutral-600" />;
    case 'validation_checks_invalidated':
    case 'validation_check_deleted':
      return <Trash2 className="w-3.5 h-3.5 text-[#D97706]" />;
    case 'change_request_approved':
      return <CheckCircle2 className="w-3.5 h-3.5 text-[#16A34A]" />;
    case 'change_request_updated':
    case 'status_changed':
      return <Pencil className="w-3.5 h-3.5 text-neutral-600" />;
    default:
      return <Activity className="w-3.5 h-3.5 text-neutral-500" />;
  }
}

export function ActivityTimeline({
  events = [],
  projectId = '',
  emptyMessage = 'No activity yet.',
}) {
  if (!events || events.length === 0) {
    return <p className="text-sm text-[#525252] py-4">{emptyMessage}</p>;
  }

  return (
    <ol className="divide-y divide-[#E5E5E5]">
      {events.map((event, index) => (
        <li
          key={event._id || `${event.action}-${event.timestamp}-${index}`}
          className="py-3 flex gap-3"
        >
          <span
            aria-hidden="true"
            className="mt-0.5 w-7 h-7 rounded-md bg-[#FAFAFA] border border-[#E5E5E5] flex items-center justify-center shrink-0"
          >
            <ActivityIcon action={event.action} />
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5">
              <span className="text-xs font-semibold text-[#111111]">
                {ACTIVITY_LABELS[event.action] || event.action}
              </span>
              <time
                dateTime={event.timestamp}
                className="text-[11px] font-mono text-[#525252] whitespace-nowrap"
              >
                {formatDateTime(event.timestamp)}
              </time>
            </div>
            <p className="mt-0.5 text-xs text-neutral-600 break-words leading-relaxed">
              {event.description}
            </p>
            {event.changeId && projectId && (
              <Link
                to={`/projects/${projectId}/changes/${event.changeId}`}
                className="mt-1 inline-block text-xs font-medium text-[#C2410C] hover:underline"
              >
                {event.changeTitle || 'View change request'}
              </Link>
            )}
          </div>
        </li>
      ))}
    </ol>
  );
}
