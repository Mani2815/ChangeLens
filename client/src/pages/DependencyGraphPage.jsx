import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowRight, Info, Plus, RefreshCw, Trash2 } from 'lucide-react';
import { useProjects } from '../context/ProjectContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { listServices } from '../services/servicesApi.js';
import {
  createDependency,
  deleteDependency,
  listDependencies,
} from '../services/dependenciesApi.js';
import { extractApiErrorMessage, isAbortError } from '../services/apiClient.js';
import { DEPENDENCY_TYPES, SERVICE_TYPE_LABELS } from '../utils/constants.js';
import { extractId } from '../utils/formatters.js';
import { DependencyGraph } from '../components/graph/DependencyGraph.jsx';
import {
  Button,
  Card,
  ConfirmDialog,
  CriticalityBadge,
  ErrorState,
  FormField,
  LoadingState,
  PageHeader,
  inputClassName,
} from '../components/ui/index.jsx';

export function DependencyGraphPage() {
  const { projectId } = useParams();
  const toast = useToast();
  const { refreshProjects } = useProjects();

  const [services, setServices] = useState([]);
  const [dependencies, setDependencies] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [selectedServiceId, setSelectedServiceId] = useState('');

  const [form, setForm] = useState({
    sourceServiceId: '',
    targetServiceId: '',
    type: 'API',
    description: '',
  });
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleteError, setDeleteError] = useState('');
  const [deleting, setDeleting] = useState(false);

  const loadGraphData = useCallback(
    async (signal) => {
      setLoading(true);
      setError(null);
      try {
        const [svcList, depList] = await Promise.all([
          listServices(projectId, {}, signal),
          listDependencies(projectId, {}, signal),
        ]);
        if (!signal?.aborted) {
          setServices(Array.isArray(svcList) ? svcList : []);
          setDependencies(Array.isArray(depList) ? depList : []);
        }
      } catch (err) {
        if (isAbortError(err)) return;
        setError(extractApiErrorMessage(err));
      } finally {
        if (!signal?.aborted) {
          setLoading(false);
        }
      }
    },
    [projectId]
  );

  useEffect(() => {
    setSelectedServiceId('');
    const controller = new AbortController();
    loadGraphData(controller.signal);
    return () => controller.abort();
  }, [loadGraphData]);

  const serviceById = useMemo(() => new Map(services.map((svc) => [svc._id, svc])), [services]);

  const selectedService = selectedServiceId ? serviceById.get(selectedServiceId) : null;

  const visibleDependencies = useMemo(() => {
    if (!selectedServiceId) return dependencies;
    return dependencies.filter(
      (dep) =>
        extractId(dep.sourceServiceId) === selectedServiceId ||
        extractId(dep.targetServiceId) === selectedServiceId
    );
  }, [dependencies, selectedServiceId]);

  const handleAddDependency = async (event) => {
    event.preventDefault();
    setFormError('');

    if (!form.sourceServiceId || !form.targetServiceId) {
      setFormError('Select both a source service and a target service.');
      return;
    }
    if (form.sourceServiceId === form.targetServiceId) {
      setFormError('A service cannot depend on itself.');
      return;
    }

    setSubmitting(true);
    try {
      await createDependency(projectId, {
        sourceServiceId: form.sourceServiceId,
        targetServiceId: form.targetServiceId,
        type: form.type,
        description: form.description.trim(),
      });
      toast.success('Dependency added. Graph revision incremented.');
      setForm((prev) => ({ ...prev, sourceServiceId: '', targetServiceId: '', description: '' }));
      await Promise.all([loadGraphData(), refreshProjects()]);
    } catch (err) {
      setFormError(extractApiErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteDependency = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    setDeleteError('');
    try {
      await deleteDependency(deleteTarget._id);
      toast.success('Dependency removed. Graph revision incremented.');
      setDeleteTarget(null);
      await Promise.all([loadGraphData(), refreshProjects()]);
    } catch (err) {
      setDeleteError(extractApiErrorMessage(err));
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Dependency Graph"
        subtitle="Model directed dependencies between services. Node positions are temporary view layout state and are not persisted."
        actions={
          <Button variant="secondary" size="sm" onClick={() => loadGraphData()} loading={loading}>
            <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
            Refresh
          </Button>
        }
      />

      <div className="rounded-md border border-orange-200 bg-orange-50 px-3.5 py-2.5 text-xs text-orange-950 flex items-center gap-2">
        <Info className="w-4 h-4 text-[#C2410C] shrink-0" aria-hidden="true" />
        <span>
          <strong>Edge direction:</strong> <span className="font-mono">A → B</span> means service{' '}
          <strong>A depends on B</strong>. When B changes, A is potentially impacted. Circular
          dependencies are allowed and handled safely during analysis.
        </span>
      </div>

      {loading && <LoadingState label="Loading dependency graph..." />}

      {!loading && error && (
        <ErrorState
          title="Unable to load dependency graph"
          message={error}
          onRetry={() => loadGraphData()}
        />
      )}

      {!loading && !error && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
          <div className="xl:col-span-8 space-y-3 min-w-0">
            <DependencyGraph
              services={services}
              dependencies={dependencies}
              selectedServiceId={selectedServiceId}
              onSelectService={setSelectedServiceId}
              heightClass="h-[540px]"
            />

            {selectedService && (
              <Card className="p-4 flex flex-wrap items-center justify-between gap-3">
                <div className="space-y-0.5 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-semibold text-[#111111]">
                      {selectedService.name}
                    </span>
                    <CriticalityBadge level={selectedService.criticality} />
                  </div>
                  <p className="text-xs text-[#525252]">
                    {SERVICE_TYPE_LABELS[selectedService.type] || selectedService.type}
                    {selectedService.description ? ` · ${selectedService.description}` : ''}
                  </p>
                </div>
                <Button variant="ghost" size="sm" onClick={() => setSelectedServiceId('')}>
                  Clear selection
                </Button>
              </Card>
            )}
          </div>

          <div className="xl:col-span-4 space-y-4 min-w-0">
            <Card className="p-4">
              <h3 className="text-sm font-semibold text-[#111111]">Add Dependency</h3>
              <p className="mt-0.5 text-xs text-[#525252]">
                Source service depends on Target service.
              </p>

              {services.length < 2 ? (
                <div className="mt-3 text-xs text-[#525252] space-y-2">
                  <p>Add at least 2 services to create a dependency relationship.</p>
                  <Link to={`/projects/${projectId}/services`}>
                    <Button variant="secondary" size="sm">
                      Go to Service Catalog
                    </Button>
                  </Link>
                </div>
              ) : (
                <form onSubmit={handleAddDependency} className="mt-3 space-y-3" noValidate>
                  <FormField id="dep-source" label="Source (Dependent)" required>
                    <select
                      id="dep-source"
                      value={form.sourceServiceId}
                      onChange={(e) =>
                        setForm((prev) => ({ ...prev, sourceServiceId: e.target.value }))
                      }
                      className={inputClassName}
                    >
                      <option value="">Select source service...</option>
                      {services.map((svc) => (
                        <option key={svc._id} value={svc._id}>
                          {svc.name}
                        </option>
                      ))}
                    </select>
                  </FormField>

                  <FormField id="dep-target" label="Target (Depends On)" required>
                    <select
                      id="dep-target"
                      value={form.targetServiceId}
                      onChange={(e) =>
                        setForm((prev) => ({ ...prev, targetServiceId: e.target.value }))
                      }
                      className={inputClassName}
                    >
                      <option value="">Select target service...</option>
                      {services.map((svc) => (
                        <option key={svc._id} value={svc._id}>
                          {svc.name}
                        </option>
                      ))}
                    </select>
                  </FormField>

                  <FormField id="dep-type" label="Dependency Type">
                    <select
                      id="dep-type"
                      value={form.type}
                      onChange={(e) => setForm((prev) => ({ ...prev, type: e.target.value }))}
                      className={inputClassName}
                    >
                      {DEPENDENCY_TYPES.map((item) => (
                        <option key={item.value} value={item.value}>
                          {item.label}
                        </option>
                      ))}
                    </select>
                  </FormField>

                  <FormField id="dep-desc" label="Description (optional)">
                    <input
                      id="dep-desc"
                      type="text"
                      value={form.description}
                      onChange={(e) =>
                        setForm((prev) => ({ ...prev, description: e.target.value }))
                      }
                      placeholder="e.g. Authenticates user sessions"
                      className={inputClassName}
                    />
                  </FormField>

                  {formError && (
                    <div
                      role="alert"
                      className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700"
                    >
                      {formError}
                    </div>
                  )}

                  <Button type="submit" loading={submitting} className="w-full">
                    <Plus className="w-4 h-4" aria-hidden="true" />
                    Add Dependency
                  </Button>
                </form>
              )}
            </Card>

            <Card className="overflow-hidden">
              <div className="px-4 py-3 border-b border-[#E5E5E5] flex items-center justify-between">
                <h3 className="text-sm font-semibold text-[#111111]">
                  {selectedService ? 'Connected Edges' : 'All Dependencies'}
                </h3>
                <span className="text-xs font-mono text-[#525252]">
                  {visibleDependencies.length}
                </span>
              </div>

              {visibleDependencies.length === 0 ? (
                <p className="p-4 text-xs text-[#525252]">No dependencies recorded yet.</p>
              ) : (
                <ul className="divide-y divide-[#E5E5E5] max-h-[300px] overflow-y-auto">
                  {visibleDependencies.map((dep) => {
                    const srcName =
                      dep.sourceService?.name ||
                      serviceById.get(extractId(dep.sourceServiceId))?.name ||
                      'Unknown';
                    const tgtName =
                      dep.targetService?.name ||
                      serviceById.get(extractId(dep.targetServiceId))?.name ||
                      'Unknown';

                    return (
                      <li
                        key={dep._id}
                        className="px-4 py-2.5 flex items-start justify-between gap-2 hover:bg-[#FAFAFA]"
                      >
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1 text-xs font-medium text-[#111111]">
                            <span className="break-words">{srcName}</span>
                            <ArrowRight className="w-3 h-3 text-neutral-400 shrink-0" />
                            <span className="break-words">{tgtName}</span>
                          </div>
                          <p className="mt-0.5 text-[11px] text-[#525252]">
                            {dep.type}
                            {dep.description ? ` · ${dep.description}` : ''}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setDeleteError('');
                            setDeleteTarget({ ...dep, srcName, tgtName });
                          }}
                          aria-label={`Delete dependency ${srcName} to ${tgtName}`}
                          className="p-1 rounded text-neutral-400 hover:bg-red-50 hover:text-[#DC2626] shrink-0"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </Card>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Remove Dependency"
        message={
          deleteTarget
            ? `Remove dependency "${deleteTarget.srcName} → ${deleteTarget.tgtName}"? Existing impact snapshots on active change requests will become stale.`
            : ''
        }
        confirmLabel="Remove"
        loading={deleting}
        error={deleteError}
        onConfirm={handleDeleteDependency}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
