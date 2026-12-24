import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { AlertTriangle, ArrowRight, GitBranch, GitPullRequest, Plus, Server } from 'lucide-react';
import { getProjectDashboard } from '../services/dashboardApi.js';
import { listChanges } from '../services/changeRequestsApi.js';
import { extractApiErrorMessage, isAbortError } from '../services/apiClient.js';
import { CHANGE_TYPE_LABELS } from '../utils/constants.js';
import { formatDate } from '../utils/formatters.js';
import {
  Button,
  Card,
  CriticalityBadge,
  EmptyState,
  ErrorState,
  LoadingState,
  PageHeader,
  StatusBadge,
} from '../components/ui/index.jsx';
import { ActivityTimeline } from '../components/activity/ActivityTimeline.jsx';

function MetricCard({ label, value, helper, tone = 'text-[#111111]' }) {
  return (
    <Card className="p-4">
      <p className="text-xs font-medium text-[#525252]">{label}</p>
      <p className={`mt-1.5 text-2xl font-semibold tabular-nums ${tone}`}>{value}</p>
      {helper && <p className="mt-1 text-xs text-[#525252]">{helper}</p>}
    </Card>
  );
}

function BarRow({ label, count, total, barClass }) {
  const pct = total === 0 ? 0 : Math.round((count / total) * 100);
  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between text-xs">
        <span className="text-neutral-700 font-medium">{label}</span>
        <span className="font-mono text-[#525252]">
          {count} ({pct}%)
        </span>
      </div>
      <div className="h-2 rounded-full bg-neutral-100 overflow-hidden">
        <div className={`h-full rounded-full ${barClass}`} style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

export function ProjectOverviewPage() {
  const { projectId } = useParams();
  const [state, setState] = useState({ loading: true, error: null, dashboard: null, changes: [] });

  const loadData = useCallback(
    async (signal) => {
      setState((prev) => ({ ...prev, loading: true, error: null }));
      try {
        const [dashboard, changes] = await Promise.all([
          getProjectDashboard(projectId, signal),
          listChanges(projectId, {}, signal),
        ]);
        if (!signal?.aborted) {
          setState({ loading: false, error: null, dashboard, changes: changes.slice(0, 6) });
        }
      } catch (err) {
        if (isAbortError(err)) return;
        setState({
          loading: false,
          error: extractApiErrorMessage(err),
          dashboard: null,
          changes: [],
        });
      }
    },
    [projectId]
  );

  useEffect(() => {
    const controller = new AbortController();
    loadData(controller.signal);
    return () => controller.abort();
  }, [loadData]);

  if (state.loading) {
    return <LoadingState label="Loading project overview..." />;
  }

  if (state.error || !state.dashboard) {
    return (
      <div className="space-y-4">
        <PageHeader title="Project Overview" />
        <ErrorState
          title="Unable to load project overview"
          message={state.error || 'Project could not be found.'}
          onRetry={() => loadData()}
        />
      </div>
    );
  }

  const { dashboard, changes } = state;
  const totalChanges = dashboard.totals.changeRequests;
  const totalChecks = dashboard.validationProgress.totalChecks;
  const inReviewCount = dashboard.changesByStatus.in_review;
  const draftCount = dashboard.changesByStatus.draft;
  const approvedCount = dashboard.changesByStatus.approved;

  return (
    <div className="space-y-6">
      <PageHeader
        title={dashboard.project.name}
        subtitle={`Graph revision ${dashboard.project.graphRevision} · Database-derived project metrics and release readiness summary.`}
        actions={
          <>
            <Link to={`/projects/${projectId}/dependencies`}>
              <Button variant="secondary" size="sm">
                <GitBranch className="w-3.5 h-3.5" aria-hidden="true" />
                Dependency Graph
              </Button>
            </Link>
            <Link to={`/projects/${projectId}/changes`}>
              <Button size="sm">
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                Change Requests
              </Button>
            </Link>
          </>
        }
      />

      {dashboard.impactSummary.staleAnalyses > 0 && (
        <div
          role="alert"
          className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900 flex items-center gap-2.5"
        >
          <AlertTriangle className="w-4 h-4 text-[#D97706] shrink-0" aria-hidden="true" />
          <span>
            {dashboard.impactSummary.staleAnalyses} analyzed change request(s) have stale impact
            snapshots after graph changes. Reanalyze before approving.
          </span>
        </div>
      )}

      {/* KPI Metrics */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <MetricCard
          label="Total Services"
          value={dashboard.totals.services}
          helper="Registered components"
        />
        <MetricCard
          label="Total Dependencies"
          value={dashboard.totals.dependencies}
          helper="Directed A → B edges"
        />
        <MetricCard
          label="Change Requests"
          value={totalChanges}
          helper={`${draftCount} draft · ${inReviewCount} in review · ${approvedCount} approved`}
        />
        <MetricCard
          label="Validation Progress"
          value={`${dashboard.validationProgress.percentage}%`}
          helper={`${dashboard.validationProgress.passedRequired}/${dashboard.validationProgress.totalRequired} required passed`}
          tone={
            dashboard.validationProgress.percentage === 100 &&
            dashboard.validationProgress.totalRequired > 0
              ? 'text-[#16A34A]'
              : 'text-[#111111]'
          }
        />
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <MetricCard
          label="Ready for Approval"
          value={dashboard.readinessCounts.readyForApproval}
          helper="All 6 backend gates met"
          tone="text-[#16A34A]"
        />
        <MetricCard
          label="Blocked Changes"
          value={dashboard.readinessCounts.blocked}
          helper="Pending, failed, or stale"
          tone={dashboard.readinessCounts.blocked > 0 ? 'text-[#DC2626]' : 'text-[#111111]'}
        />
        <MetricCard
          label="Awaiting Analysis"
          value={dashboard.readinessCounts.awaitingAnalysis}
          helper="No impact snapshot yet"
        />
        <MetricCard
          label="Potentially Impacted"
          value={dashboard.impactSummary.uniqueImpactedServices}
          helper={`${dashboard.impactSummary.directImpactsTotal} direct · ${dashboard.impactSummary.indirectImpactsTotal} indirect refs`}
        />
      </div>

      {dashboard.totals.services === 0 && (
        <EmptyState
          icon={<Server className="w-4 h-4" />}
          title="Start modeling your architecture"
          description="Register software services first, then connect directed dependencies and create change requests to analyze impact."
          action={
            <Link to={`/projects/${projectId}/services`}>
              <Button>
                <Plus className="w-4 h-4" aria-hidden="true" />
                Add First Service
              </Button>
            </Link>
          }
        />
      )}

      {/* Distribution Breakdowns */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card className="p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-[#111111]">Change Request Status</h3>
            <span className="text-xs font-mono text-[#525252]">{totalChanges} total</span>
          </div>
          <div className="space-y-3">
            <BarRow
              label="Draft"
              count={draftCount}
              total={totalChanges}
              barClass="bg-neutral-400"
            />
            <BarRow
              label="In Review"
              count={inReviewCount}
              total={totalChanges}
              barClass="bg-[#D97706]"
            />
            <BarRow
              label="Approved"
              count={approvedCount}
              total={totalChanges}
              barClass="bg-[#16A34A]"
            />
          </div>
        </Card>

        <Card className="p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-[#111111]">Validation Checks Breakdown</h3>
            <span className="text-xs font-mono text-[#525252]">{totalChecks} total</span>
          </div>
          <div className="space-y-3">
            <BarRow
              label="Passed"
              count={dashboard.validationChecksByStatus.passed}
              total={totalChecks}
              barClass="bg-[#16A34A]"
            />
            <BarRow
              label="Pending"
              count={dashboard.validationChecksByStatus.pending}
              total={totalChecks}
              barClass="bg-[#D97706]"
            />
            <BarRow
              label="Failed"
              count={dashboard.validationChecksByStatus.failed}
              total={totalChecks}
              barClass="bg-[#DC2626]"
            />
          </div>
        </Card>
      </div>

      {/* Recent Changes + Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <Card className="lg:col-span-7 overflow-hidden">
          <div className="px-5 py-3.5 border-b border-[#E5E5E5] flex items-center justify-between">
            <h3 className="text-sm font-semibold text-[#111111]">Recent Change Requests</h3>
            <Link
              to={`/projects/${projectId}/changes`}
              className="inline-flex items-center gap-1 text-xs font-medium text-[#C2410C] hover:underline"
            >
              View all <ArrowRight className="w-3 h-3" />
            </Link>
          </div>
          {changes.length === 0 ? (
            <div className="p-6 text-center text-sm text-[#525252]">
              <GitPullRequest className="w-5 h-5 mx-auto mb-2 text-neutral-400" />
              No change requests yet.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-[#FAFAFA] border-b border-[#E5E5E5] text-xs font-medium text-[#525252]">
                  <tr>
                    <th className="px-4 py-2.5">Title</th>
                    <th className="px-4 py-2.5">Priority</th>
                    <th className="px-4 py-2.5">Status</th>
                    <th className="px-4 py-2.5">Updated</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5E5E5]">
                  {changes.map((cr) => (
                    <tr key={cr._id} className="hover:bg-neutral-50">
                      <td className="px-4 py-2.5 min-w-[180px]">
                        <Link
                          to={`/projects/${projectId}/changes/${cr._id}`}
                          className="font-medium text-[#111111] hover:text-[#C2410C]"
                        >
                          {cr.title}
                        </Link>
                        <p className="text-[11px] text-[#525252]">
                          {cr.targetServiceId?.name || '—'} ·{' '}
                          {CHANGE_TYPE_LABELS[cr.changeType] || cr.changeType}
                        </p>
                      </td>
                      <td className="px-4 py-2.5">
                        <CriticalityBadge level={cr.priority} />
                      </td>
                      <td className="px-4 py-2.5">
                        <div className="flex items-center gap-1.5">
                          <StatusBadge status={cr.status} />
                          {cr.analysisStale && cr.status !== 'approved' && (
                            <StatusBadge status="pending" label="Stale" />
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-2.5 text-xs text-[#525252] whitespace-nowrap">
                        {formatDate(cr.updatedAt)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>

        <Card className="lg:col-span-5 p-5">
          <h3 className="text-sm font-semibold text-[#111111] mb-2">Recent Activity</h3>
          <ActivityTimeline
            events={dashboard.recentActivity}
            projectId={projectId}
            emptyMessage="No recorded activity for this project yet."
          />
        </Card>
      </div>
    </div>
  );
}
