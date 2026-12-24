import { useState } from 'react';
import { AlertTriangle, CheckCircle2, Lock, ShieldCheck, XCircle } from 'lucide-react';
import { formatDateTime } from '../../utils/formatters.js';
import { Button, Card, ConfirmDialog, StatusBadge } from '../ui/index.jsx';

export function ReadinessPanel({
  readiness,
  status,
  approvedAt,
  serviceById = new Map(),
  onApprove,
  onClearApproveError,
  approving = false,
  approveError = '',
}) {
  const [confirmOpen, setConfirmOpen] = useState(false);

  if (!readiness) {
    return null;
  }

  const isApproved = status === 'approved';
  const canApprove = Boolean(readiness.readyForApproval) && !isApproved;

  const barColor = isApproved
    ? 'bg-[#16A34A]'
    : readiness.readyForApproval
      ? 'bg-[#16A34A]'
      : readiness.failedRequired > 0 || readiness.analysisStale
        ? 'bg-[#DC2626]'
        : 'bg-[#EA580C]';

  const gateRows = [
    { key: 'impactAnalysisExists', label: 'Impact analysis completed' },
    { key: 'analysisCurrent', label: 'Impact snapshot matches current graph revision' },
    { key: 'hasRequiredChecks', label: 'At least one required validation check exists' },
    { key: 'targetServiceCovered', label: 'Target service has required validation coverage' },
    {
      key: 'affectedServiceCoverageComplete',
      label: 'All affected services have required validation coverage',
    },
    { key: 'allRequiredChecksPassed', label: 'All required validation checks passed' },
  ];

  const handleConfirmApprove = async () => {
    const ok = await onApprove?.();
    if (ok) {
      setConfirmOpen(false);
    }
  };

  return (
    <Card className="overflow-hidden">
      <div className="px-5 py-4 border-b border-[#E5E5E5] flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <ShieldCheck
            className={`w-4 h-4 ${isApproved || readiness.readyForApproval ? 'text-[#16A34A]' : 'text-neutral-500'}`}
            aria-hidden="true"
          />
          <h3 className="text-sm font-semibold text-[#111111]">Release Readiness</h3>
        </div>
        <StatusBadge
          status={isApproved ? 'approved' : readiness.readyForApproval ? 'passed' : 'failed'}
          label={isApproved ? 'Approved' : readiness.readyForApproval ? 'Ready' : 'Blocked'}
        />
      </div>

      <div className="p-5 space-y-5">
        {/* Percentage + Progress Bar */}
        <div className="space-y-2">
          <div className="flex items-baseline justify-between gap-2">
            <span className="text-3xl font-semibold tabular-nums text-[#111111]">
              {readiness.percentage}%
            </span>
            <span className="text-xs font-mono text-[#525252]">
              {readiness.passedRequired} / {readiness.totalRequired} required passed
            </span>
          </div>
          <div
            role="progressbar"
            aria-valuenow={readiness.percentage}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label="Required validation checks completion percentage"
            className="h-2.5 w-full rounded-full bg-neutral-100 overflow-hidden"
          >
            <div
              className={`h-full rounded-full transition-all ${barColor}`}
              style={{ width: `${readiness.percentage}%` }}
            />
          </div>
          <p className="text-[11px] text-[#525252]">
            Formula: Required checks passed / Total required checks × 100
          </p>
        </div>

        {/* Breakdown Counts */}
        <dl className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-center">
          <div className="p-2.5 rounded-md bg-green-50 border border-green-200">
            <dt className="text-[11px] text-green-700">Passed</dt>
            <dd className="text-base font-semibold font-mono text-green-800">
              {readiness.passedRequired}
            </dd>
          </div>
          <div className="p-2.5 rounded-md bg-amber-50 border border-amber-200">
            <dt className="text-[11px] text-amber-800">Pending</dt>
            <dd className="text-base font-semibold font-mono text-amber-900">
              {readiness.pendingRequired}
            </dd>
          </div>
          <div className="p-2.5 rounded-md bg-red-50 border border-red-200">
            <dt className="text-[11px] text-red-700">Failed</dt>
            <dd className="text-base font-semibold font-mono text-red-800">
              {readiness.failedRequired}
            </dd>
          </div>
          <div className="p-2.5 rounded-md bg-[#FAFAFA] border border-[#E5E5E5]">
            <dt className="text-[11px] text-[#525252]">Optional</dt>
            <dd className="text-base font-semibold font-mono text-neutral-700">
              {readiness.optionalChecks}
            </dd>
          </div>
        </dl>

        {/* Historical Approval Notice */}
        {isApproved && (
          <div className="rounded-md border border-green-200 bg-green-50 p-3 text-xs text-green-900 flex items-start gap-2">
            <Lock className="w-4 h-4 text-[#16A34A] shrink-0 mt-0.5" aria-hidden="true" />
            <div>
              <p className="font-semibold">Approved — Read-Only Audit Snapshot</p>
              <p className="mt-0.5 text-green-800">
                Approved on {formatDateTime(approvedAt)} at graph revision{' '}
                <span className="font-mono">{readiness.snapshotGraphRevision}</span>. Approval
                reflects completed manual validation, not production deployment.
              </p>
            </div>
          </div>
        )}

        {/* 6 Backend Gates */}
        <div className="space-y-2">
          <h4 className="text-xs font-semibold uppercase tracking-wider text-[#525252]">
            Approval Gates (Server-Evaluated)
          </h4>
          <ul className="divide-y divide-[#E5E5E5] border border-[#E5E5E5] rounded-md">
            {gateRows.map((gate) => {
              const passed = Boolean(readiness.gates?.[gate.key]);
              return (
                <li key={gate.key} className="px-3 py-2 flex items-center gap-2 text-xs">
                  {passed ? (
                    <CheckCircle2 className="w-3.5 h-3.5 text-[#16A34A] shrink-0" />
                  ) : (
                    <XCircle className="w-3.5 h-3.5 text-[#DC2626] shrink-0" />
                  )}
                  <span className={passed ? 'text-neutral-700' : 'text-[#111111] font-medium'}>
                    {gate.label}
                  </span>
                </li>
              );
            })}
          </ul>
        </div>

        {/* Missing Service Coverage */}
        {readiness.missingServiceCoverage?.length > 0 && (
          <div className="rounded-md border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900 space-y-1">
            <p className="font-semibold">Missing Required Coverage:</p>
            <ul className="list-disc pl-4 space-y-0.5">
              {readiness.missingServiceCoverage.map((item) => (
                <li key={item.serviceId}>
                  {serviceById.get(item.serviceId)?.name || item.serviceId} ({item.role})
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* Blocking Reasons */}
        {!isApproved && readiness.blockingReasons?.length > 0 && (
          <div className="rounded-md border border-red-200 bg-red-50 p-3 text-xs text-red-900 space-y-1">
            <p className="font-semibold flex items-center gap-1.5">
              <AlertTriangle className="w-3.5 h-3.5 text-[#DC2626]" aria-hidden="true" />
              Blocking Reasons
            </p>
            <ul className="list-disc pl-4 space-y-0.5 text-red-800">
              {readiness.blockingReasons.map((reason, idx) => (
                <li key={idx}>{reason}</li>
              ))}
            </ul>
          </div>
        )}

        {/* Approval Action */}
        {!isApproved && (
          <div className="pt-1 space-y-2">
            <Button
              variant="primary"
              disabled={!canApprove}
              loading={approving}
              onClick={() => {
                onClearApproveError?.();
                setConfirmOpen(true);
              }}
              className="w-full"
            >
              Approve Change
            </Button>
            <p className="text-[11px] text-[#525252] text-center">
              Approval marks validation complete — it does not deploy code to production.
            </p>
          </div>
        )}
      </div>

      <ConfirmDialog
        open={confirmOpen}
        title="Approve Change Request"
        message="Approving this change locks its impact snapshot, validation checks, and activity record permanently. Confirm that all manual validations have been completed accurately."
        confirmLabel="Confirm Approval"
        confirmVariant="primary"
        loading={approving}
        error={approveError}
        onConfirm={handleConfirmApprove}
        onCancel={() => setConfirmOpen(false)}
      />
    </Card>
  );
}
