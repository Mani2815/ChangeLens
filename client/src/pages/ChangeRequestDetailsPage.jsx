import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { AlertTriangle, ArrowLeft, ArrowRight, GitCompare, Info, RefreshCw } from 'lucide-react';
import { useToast } from '../context/ToastContext.jsx';
import {
  analyzeChange,
  approveChange,
  getChange,
  getReadiness,
} from '../services/changeRequestsApi.js';
import { listServices } from '../services/servicesApi.js';
import { listDependencies } from '../services/dependenciesApi.js';
import { extractApiErrorMessage, isAbortError } from '../services/apiClient.js';
import { CHANGE_TYPE_LABELS, SERVICE_TYPE_LABELS } from '../utils/constants.js';
import { extractId, formatDateTime } from '../utils/formatters.js';
import { DependencyGraph } from '../components/graph/DependencyGraph.jsx';
import { ValidationChecklist } from '../components/changes/ValidationChecklist.jsx';
import { ReadinessPanel } from '../components/changes/ReadinessPanel.jsx';
import { ActivityTimeline } from '../components/activity/ActivityTimeline.jsx';
import {
  Button,
  Card,
  CriticalityBadge,
  ErrorState,
  LoadingState,
  StatusBadge,
} from '../components/ui/index.jsx';

export function ChangeRequestDetailsPage() {
  const { projectId, changeId } = useParams();
  const toast = useToast();
  const routeRef = useRef({ projectId, changeId });
  const refreshAbortRef = useRef(null);

  const [state, setState] = useState({
    loading: true,
    error: null,
    change: null,
    readiness: null,
    services: [],
    dependencies: [],
  });
  const [analyzing, setAnalyzing] = useState(false);
  const [approving, setApproving] = useState(false);
  const [approveError, setApproveError] = useState('');
  const [selectedServiceId, setSelectedServiceId] = useState('');

  useEffect(() => {
    routeRef.current = { projectId, changeId };
  }, [projectId, changeId]);

  const isCurrentRoute = useCallback((requestProjectId, requestChangeId) => {
    const current = routeRef.current;
    return current.projectId === requestProjectId && current.changeId === requestChangeId;
  }, []);

  const loadAll = useCallback(
    async (
      signal,
      { silent = false, requestProjectId = projectId, requestChangeId = changeId } = {}
    ) => {
      if (!silent) {
        setState((prev) => ({
          ...prev,
          loading: true,
          error: null,
          change: null,
          readiness: null,
          services: [],
          dependencies: [],
        }));
      }
      try {
        const [change, readiness, services, dependencies] = await Promise.all([
          getChange(requestChangeId, signal),
          getReadiness(requestChangeId, signal),
          listServices(requestProjectId, {}, signal),
          listDependencies(requestProjectId, {}, signal),
        ]);

        if (signal?.aborted || !isCurrentRoute(requestProjectId, requestChangeId)) return;

        // Guard against displaying a change request belonging to a different project URL.
        if (extractId(change.projectId) !== requestProjectId) {
          setState({
            loading: false,
            error: 'This change request does not belong to the selected project.',
            change: null,
            readiness: null,
            services: [],
            dependencies: [],
          });
          return;
        }

        if (extractId(change._id) !== requestChangeId) return;

        setState({
          loading: false,
          error: null,
          change,
          readiness,
          services: Array.isArray(services) ? services : [],
          dependencies: Array.isArray(dependencies) ? dependencies : [],
        });
      } catch (err) {
        if (isAbortError(err) || !isCurrentRoute(requestProjectId, requestChangeId)) return;
        if (silent) {
          toast.error(extractApiErrorMessage(err));
          return;
        }
        setState({
          loading: false,
          error: extractApiErrorMessage(err),
          change: null,
          readiness: null,
          services: [],
          dependencies: [],
        });
      }
    },
    [projectId, changeId, toast, isCurrentRoute]
  );

  useEffect(() => {
    setSelectedServiceId('');
    setApproveError('');
    refreshAbortRef.current?.abort();
    refreshAbortRef.current = null;
    const controller = new AbortController();
    loadAll(controller.signal);
    return () => {
      controller.abort();
      refreshAbortRef.current?.abort();
      refreshAbortRef.current = null;
    };
  }, [loadAll]);

  const serviceById = useMemo(
    () => new Map(state.services.map((svc) => [svc._id, svc])),
    [state.services]
  );

  const snapshot = state.change?.impactSnapshot ?? null;
  const targetId = extractId(state.change?.targetServiceId);

  const impactMap = useMemo(() => {
    if (!snapshot || !targetId) return null;
    const map = new Map();
    map.set(targetId, { impactState: 'target', depth: 0, dependencyPath: [targetId] });
    for (const item of snapshot.impactedServices || []) {
      const id = extractId(item.serviceId);
      map.set(id, {
        impactState: item.impactLevel,
        depth: item.depth,
        dependencyPath: (item.dependencyPath || []).map(extractId),
      });
    }
    return map;
  }, [snapshot, targetId]);

  const directImpacts = useMemo(
    () => (snapshot?.impactedServices || []).filter((item) => item.impactLevel === 'direct'),
    [snapshot]
  );
  const indirectImpacts = useMemo(
    () => (snapshot?.impactedServices || []).filter((item) => item.impactLevel === 'indirect'),
    [snapshot]
  );

  const allowedCheckServices = useMemo(() => {
    if (!state.change) return [];
    const allowedIds = snapshot
      ? new Set([targetId, ...(snapshot.impactedServices || []).map((i) => extractId(i.serviceId))])
      : new Set([targetId]);
    return state.services.filter((svc) => allowedIds.has(svc._id));
  }, [state.change, state.services, snapshot, targetId]);

  const selectedImpact = selectedServiceId && impactMap ? impactMap.get(selectedServiceId) : null;
  const selectedService = selectedServiceId ? serviceById.get(selectedServiceId) : null;

  const sortedActivity = useMemo(() => {
    const list = state.change?.activityHistory || [];
    return [...list].sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
  }, [state.change]);

  const refreshSilently = useCallback(async () => {
    refreshAbortRef.current?.abort();
    const controller = new AbortController();
    refreshAbortRef.current = controller;
    const requestProjectId = projectId;
    const requestChangeId = changeId;
    await loadAll(controller.signal, {
      silent: true,
      requestProjectId,
      requestChangeId,
    });
  }, [loadAll, projectId, changeId]);

  const handleAnalyze = async () => {
    setAnalyzing(true);
    const requestChangeId = changeId;
    try {
      const result = await analyzeChange(requestChangeId);
      if (!isCurrentRoute(projectId, requestChangeId)) return;
      toast.success(
        `Impact analysis complete: ${result.directCount} direct, ${result.indirectCount} indirect dependent(s).`
      );
      await refreshSilently();
    } catch (err) {
      if (isAbortError(err) || !isCurrentRoute(projectId, requestChangeId)) return;
      toast.error(extractApiErrorMessage(err));
    } finally {
      if (isCurrentRoute(projectId, requestChangeId)) {
        setAnalyzing(false);
      }
    }
  };

  const handleApprove = async () => {
    setApproving(true);
    setApproveError('');
    const requestChangeId = changeId;
    try {
      await approveChange(requestChangeId);
      if (!isCurrentRoute(projectId, requestChangeId)) return false;
      toast.success('Change request approved and locked.');
      await refreshSilently();
      return true;
    } catch (err) {
      if (isAbortError(err) || !isCurrentRoute(projectId, requestChangeId)) return false;
      const msg = extractApiErrorMessage(err);
      setApproveError(msg);
      toast.error(msg);
      await refreshSilently();
      return false;
    } finally {
      if (isCurrentRoute(projectId, requestChangeId)) {
        setApproving(false);
      }
    }
  };

  if (state.loading) {
    return <LoadingState label="Loading change request details..." />;
  }

  if (state.error || !state.change) {
    return (
      <div className="space-y-4">
        <Link
          to={`/projects/${projectId}/changes`}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[#C2410C] hover:underline"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Back to Change Requests
        </Link>
        <ErrorState
          title="Unable to load change request"
          message={state.error || 'Change request not found.'}
          onRetry={() => loadAll()}
        />
      </div>
    );
  }

  const { change, readiness } = state;
  const isApproved = change.status === 'approved';
  const isStale = Boolean(change.analysisStale && !isApproved);
  const targetName = change.targetServiceId?.name || serviceById.get(targetId)?.name || '—';

  return (
    <div className="space-y-6">
      {/* Breadcrumb + Header */}
      <div className="space-y-3 pb-5 border-b border-[#E5E5E5]">
        <Link
          to={`/projects/${projectId}/changes`}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[#525252] hover:text-[#C2410C]"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Change Requests
        </Link>

        <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-4">
          <div className="space-y-2 min-w-0">
            <h2 className="text-xl font-semibold tracking-tight text-[#111111] break-words">
              {change.title}
            </h2>
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <StatusBadge status={change.status} />
              <CriticalityBadge level={change.priority} />
              <span className="px-2 py-0.5 rounded border border-[#E5E5E5] bg-white text-neutral-700 font-medium">
                {CHANGE_TYPE_LABELS[change.changeType] || change.changeType}
              </span>
              <span className="text-[#525252]">
                Target: <strong className="text-[#111111]">{targetName}</strong>
              </span>
              {isStale && <StatusBadge status="pending" label="Analysis Stale" />}
            </div>
            <p className="text-sm text-neutral-600 max-w-3xl break-words leading-relaxed">
              {change.description}
            </p>
            <p className="text-[11px] font-mono text-[#525252]">
              Created {formatDateTime(change.createdAt)} · Updated{' '}
              {formatDateTime(change.updatedAt)}
            </p>
          </div>

          {!isApproved && (
            <div className="flex items-center gap-2 shrink-0">
              <Button onClick={handleAnalyze} loading={analyzing}>
                {snapshot ? (
                  <>
                    <RefreshCw className="w-4 h-4" aria-hidden="true" />
                    Reanalyze Impact
                  </>
                ) : (
                  <>
                    <GitCompare className="w-4 h-4" aria-hidden="true" />
                    Run Impact Analysis
                  </>
                )}
              </Button>
            </div>
          )}
        </div>
      </div>

      {/* Stale Snapshot Banner */}
      {isStale && (
        <div
          role="alert"
          className="rounded-lg border border-amber-300 bg-amber-50 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
        >
          <div className="flex items-start gap-2.5 text-sm text-amber-900">
            <AlertTriangle className="w-4 h-4 text-[#D97706] mt-0.5 shrink-0" aria-hidden="true" />
            <div>
              <p className="font-semibold">Impact analysis is stale</p>
              <p className="text-xs text-amber-800 mt-0.5">
                Dependencies or service details changed since revision{' '}
                <span className="font-mono">{snapshot.graphRevision}</span> (current revision:{' '}
                <span className="font-mono">{change.currentGraphRevision}</span>). Approval is
                blocked until you reanalyze. Reanalysis will reset prior check outcomes and require
                fresh verification.
              </p>
            </div>
          </div>
          <Button variant="secondary" size="sm" onClick={handleAnalyze} loading={analyzing}>
            Reanalyze
          </Button>
        </div>
      )}

      {/* Main Split Grid */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        <div className="xl:col-span-8 space-y-6 min-w-0">
          {/* Impact Analysis Summary */}
          <Card className="p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-semibold text-[#111111]">Impact Analysis</h3>
                <p className="text-xs text-[#525252] mt-0.5">
                  Reverse-dependency BFS traversal (<span className="font-mono">A → B</span> means A
                  depends on B).
                </p>
              </div>
              {snapshot && (
                <div className="text-right text-[11px] font-mono text-[#525252]">
                  <div>Snapshot rev {snapshot.graphRevision}</div>
                  <div>{formatDateTime(snapshot.analyzedAt)}</div>
                </div>
              )}
            </div>

            {!snapshot ? (
              <div className="rounded-md border border-dashed border-neutral-300 bg-[#FAFAFA] px-5 py-8 text-center space-y-2">
                <p className="text-sm font-medium text-[#111111]">Impact analysis not run yet</p>
                <p className="text-xs text-[#525252] max-w-md mx-auto">
                  Run backend impact analysis to discover potentially affected services, shortest
                  dependency paths, and generate mandatory manual validation checks.
                </p>
                {!isApproved && (
                  <div className="pt-2">
                    <Button size="sm" onClick={handleAnalyze} loading={analyzing}>
                      Run Impact Analysis
                    </Button>
                  </div>
                )}
              </div>
            ) : (
              <>
                <div className="rounded-md border border-orange-200 bg-orange-50 px-3.5 py-2.5 text-xs text-orange-950 flex items-center gap-2">
                  <Info className="w-4 h-4 text-[#C2410C] shrink-0" aria-hidden="true" />
                  <span>
                    Results indicate <strong>potential impact</strong> based on registered
                    dependencies — not confirmed failures.
                  </span>
                </div>

                {snapshot.hasCycle && (
                  <div className="rounded-md border border-amber-200 bg-amber-50 px-3.5 py-2 text-xs text-amber-900 flex items-center gap-2">
                    <AlertTriangle className="w-3.5 h-3.5 text-[#D97706] shrink-0" />
                    <span>
                      Circular dependency detected in this project graph. Traversal completed safely
                      with a visited set.
                    </span>
                  </div>
                )}

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div className="p-3 rounded-md border border-orange-200 bg-orange-50/60">
                    <p className="text-[11px] text-[#C2410C] font-medium">Target Service</p>
                    <p
                      className="mt-1 text-lg font-semibold text-[#111111] truncate"
                      title={targetName}
                    >
                      {targetName}
                    </p>
                  </div>
                  <div className="p-3 rounded-md border border-amber-200 bg-amber-50/60">
                    <p className="text-[11px] text-amber-800 font-medium">Direct Dependents</p>
                    <p className="mt-1 text-2xl font-semibold tabular-nums text-[#111111]">
                      {directImpacts.length}
                    </p>
                  </div>
                  <div className="p-3 rounded-md border border-red-200 bg-red-50/60">
                    <p className="text-[11px] text-red-700 font-medium">Indirect Dependents</p>
                    <p className="mt-1 text-2xl font-semibold tabular-nums text-[#111111]">
                      {indirectImpacts.length}
                    </p>
                  </div>
                  <div className="p-3 rounded-md border border-[#E5E5E5] bg-[#FAFAFA]">
                    <p className="text-[11px] text-[#525252] font-medium">Total Affected</p>
                    <p className="mt-1 text-2xl font-semibold tabular-nums text-[#111111]">
                      {snapshot.impactedServices?.length || 0}
                    </p>
                  </div>
                </div>

                {/* Impact Visualization Graph */}
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="font-semibold text-[#111111]">Impact Visualization</span>
                    <div className="flex flex-wrap items-center gap-2">
                      <StatusBadge status="target" label="Target" />
                      <StatusBadge status="direct" label="Direct" />
                      <StatusBadge status="indirect" label="Indirect" />
                      <StatusBadge status="unaffected" label="Unaffected" />
                    </div>
                  </div>

                  <DependencyGraph
                    services={state.services}
                    dependencies={state.dependencies}
                    impactMap={impactMap}
                    selectedServiceId={selectedServiceId}
                    onSelectService={setSelectedServiceId}
                    heightClass="h-[380px]"
                  />

                  {selectedService && selectedImpact && (
                    <div className="rounded-md border border-[#E5E5E5] bg-[#FAFAFA] p-3 text-xs space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold text-[#111111]">{selectedService.name}</span>
                        <StatusBadge
                          status={selectedImpact.impactState}
                          label={
                            selectedImpact.impactState === 'target'
                              ? 'Target Service'
                              : `${selectedImpact.impactState === 'direct' ? 'Direct' : 'Indirect'} · distance ${selectedImpact.depth}`
                          }
                        />
                        <span className="text-[#525252]">
                          {SERVICE_TYPE_LABELS[selectedService.type] || selectedService.type}
                        </span>
                      </div>
                      {selectedImpact.dependencyPath?.length > 1 && (
                        <p className="text-neutral-700 font-mono flex flex-wrap items-center gap-1">
                          {selectedImpact.dependencyPath.map((id, idx) => (
                            <span key={`${id}-${idx}`} className="inline-flex items-center gap-1">
                              {serviceById.get(id)?.name || id}
                              {idx < selectedImpact.dependencyPath.length - 1 && (
                                <ArrowRight className="w-3 h-3 text-neutral-400" />
                              )}
                            </span>
                          ))}
                        </p>
                      )}
                    </div>
                  )}
                </div>

                {/* Affected Services Table */}
                {snapshot.impactedServices?.length > 0 && (
                  <div className="overflow-x-auto border border-[#E5E5E5] rounded-md">
                    <table className="w-full text-xs text-left">
                      <thead className="bg-[#FAFAFA] border-b border-[#E5E5E5] text-[#525252] font-medium">
                        <tr>
                          <th className="px-3 py-2">Affected Service</th>
                          <th className="px-3 py-2">Impact</th>
                          <th className="px-3 py-2">Distance</th>
                          <th className="px-3 py-2">Shortest Dependency Path</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#E5E5E5]">
                        {snapshot.impactedServices.map((item) => {
                          const svcId = extractId(item.serviceId);
                          const svc = serviceById.get(svcId);
                          const pathIds = (item.dependencyPath || []).map(extractId);
                          return (
                            <tr
                              key={svcId}
                              onClick={() => setSelectedServiceId(svcId)}
                              className="hover:bg-[#FAFAFA] cursor-pointer"
                            >
                              <td className="px-3 py-2 font-medium text-[#111111] whitespace-nowrap">
                                {svc?.name || svcId}
                              </td>
                              <td className="px-3 py-2">
                                <StatusBadge status={item.impactLevel} />
                              </td>
                              <td className="px-3 py-2 font-mono text-neutral-700">
                                {item.depth} hop{item.depth === 1 ? '' : 's'}
                              </td>
                              <td className="px-3 py-2 font-mono text-neutral-600">
                                {pathIds.map((id) => serviceById.get(id)?.name || id).join(' → ')}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </>
            )}
          </Card>

          {/* Validation Checklist */}
          <ValidationChecklist
            changeId={changeId}
            checks={change.validationChecks || []}
            allowedServices={allowedCheckServices}
            serviceById={serviceById}
            readOnly={isApproved}
            onMutated={refreshSilently}
            toast={toast}
          />
        </div>

        {/* Right Sidebar: Readiness + Activity */}
        <div className="xl:col-span-4 space-y-6 min-w-0">
          <ReadinessPanel
            readiness={readiness}
            status={change.status}
            approvedAt={change.approvedAt}
            serviceById={serviceById}
            onApprove={handleApprove}
            onClearApproveError={() => setApproveError('')}
            approving={approving}
            approveError={approveError}
          />

          <Card className="p-5">
            <h3 className="text-sm font-semibold text-[#111111] mb-2">Activity History</h3>
            <ActivityTimeline
              events={sortedActivity}
              emptyMessage="No activity recorded for this change request yet."
            />
          </Card>
        </div>
      </div>
    </div>
  );
}
