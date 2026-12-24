import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { GitPullRequest, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { useToast } from '../context/ToastContext.jsx';
import {
  createChange,
  deleteChange,
  getReadiness,
  listChanges,
  updateChange,
} from '../services/changeRequestsApi.js';
import { listServices } from '../services/servicesApi.js';
import {
  extractApiErrorMessage,
  extractApiFieldErrors,
  isAbortError,
} from '../services/apiClient.js';
import {
  CHANGE_PRIORITIES,
  CHANGE_STATUSES,
  CHANGE_TYPES,
  CHANGE_TYPE_LABELS,
} from '../utils/constants.js';
import { extractId, formatDate } from '../utils/formatters.js';
import { useDebouncedValue } from '../utils/useDebouncedValue.js';
import {
  Button,
  Card,
  ConfirmDialog,
  CriticalityBadge,
  EmptyState,
  ErrorState,
  FormField,
  LoadingState,
  Modal,
  PageHeader,
  StatusBadge,
  inputClassName,
} from '../components/ui/index.jsx';

function getReadinessCacheKey(cr) {
  return [
    cr.updatedAt || '',
    cr.status || '',
    cr.analysisStale ? 'stale' : 'fresh',
    cr.impactSnapshot?.graphRevision ?? 'none',
  ].join('|');
}

export function ChangeRequestsPage() {
  const { projectId } = useParams();
  const navigate = useNavigate();
  const toast = useToast();

  const [changes, setChanges] = useState([]);
  const [services, setServices] = useState([]);
  const [readinessMap, setReadinessMap] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [filters, setFilters] = useState({ search: '', status: '', changeType: '', priority: '' });
  const debouncedSearch = useDebouncedValue(filters.search, 300);
  const readinessMapRef = useRef({});
  const readinessKeysRef = useRef({});
  const isFirstLoadRef = useRef(true);

  const [modalState, setModalState] = useState({ open: false, editing: null });
  const [form, setForm] = useState({
    title: '',
    description: '',
    targetServiceId: '',
    changeType: 'api_modification',
    priority: 'medium',
  });
  const [formErrors, setFormErrors] = useState({});
  const [submitError, setSubmitError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleteError, setDeleteError] = useState('');
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    readinessMapRef.current = readinessMap;
  }, [readinessMap]);

  const loadData = useCallback(
    async (signal, { soft = false } = {}) => {
      if (!soft) {
        setLoading(true);
      }
      setError(null);
      try {
        const params = {};
        if (debouncedSearch.trim()) params.search = debouncedSearch.trim();
        if (filters.status) params.status = filters.status;
        if (filters.changeType) params.changeType = filters.changeType;
        if (filters.priority) params.priority = filters.priority;

        const [changeList, svcList] = await Promise.all([
          listChanges(projectId, params, signal),
          listServices(projectId, {}, signal),
        ]);

        if (signal?.aborted) return;

        const safeChanges = Array.isArray(changeList) ? changeList : [];
        setChanges(safeChanges);
        setServices(Array.isArray(svcList) ? svcList : []);

        // Backend-authoritative readiness: reuse cached values only when the row's
        // version fingerprint (updatedAt, status, analysisStale, snapshot revision) matches.
        // Refetch new or changed rows and prune entries for rows no longer listed.
        const previousData = readinessMapRef.current;
        const previousKeys = readinessKeysRef.current;
        const retained = {};
        const retainedKeys = {};
        const rowsToFetch = [];

        for (const cr of safeChanges) {
          const id = cr._id;
          const key = getReadinessCacheKey(cr);
          if (previousData[id] != null && previousKeys[id] === key) {
            retained[id] = previousData[id];
            retainedKeys[id] = key;
          } else {
            rowsToFetch.push({ id, key });
          }
        }

        readinessMapRef.current = retained;
        readinessKeysRef.current = retainedKeys;
        setReadinessMap(retained);

        if (rowsToFetch.length === 0) return;

        const entries = await Promise.all(
          rowsToFetch.map(async ({ id, key }) => {
            try {
              const r = await getReadiness(id, signal);
              return [id, key, r];
            } catch {
              return [id, key, null];
            }
          })
        );
        if (!signal?.aborted) {
          setReadinessMap((current) => {
            const next = { ...current };
            const nextKeys = { ...readinessKeysRef.current };
            for (const [id, key, readiness] of entries) {
              if (readiness != null) {
                next[id] = readiness;
                nextKeys[id] = key;
              }
            }
            readinessMapRef.current = next;
            readinessKeysRef.current = nextKeys;
            return next;
          });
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
    [projectId, debouncedSearch, filters.status, filters.changeType, filters.priority]
  );

  useEffect(() => {
    setChanges([]);
    setServices([]);
    setReadinessMap({});
    readinessMapRef.current = {};
    readinessKeysRef.current = {};
    isFirstLoadRef.current = true;
  }, [projectId]);

  useEffect(() => {
    const controller = new AbortController();
    const soft = !isFirstLoadRef.current;
    loadData(controller.signal, { soft }).finally(() => {
      if (!controller.signal.aborted) {
        isFirstLoadRef.current = false;
      }
    });
    return () => controller.abort();
  }, [loadData]);

  const openCreateModal = () => {
    setForm({
      title: '',
      description: '',
      targetServiceId: services[0]?._id || '',
      changeType: 'api_modification',
      priority: 'medium',
    });
    setFormErrors({});
    setSubmitError('');
    setModalState({ open: true, editing: null });
  };

  const openEditModal = (change) => {
    setForm({
      title: change.title,
      description: change.description || '',
      targetServiceId: extractId(change.targetServiceId),
      changeType: change.changeType,
      priority: change.priority,
    });
    setFormErrors({});
    setSubmitError('');
    setModalState({ open: true, editing: change });
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    const errs = {};
    const trimmedTitle = form.title.trim();
    const trimmedDesc = form.description.trim();

    if (trimmedTitle.length < 3) errs.title = 'Title must be at least 3 characters long.';
    if (trimmedDesc.length < 3)
      errs.description = 'Description must be at least 3 characters long.';
    if (!form.targetServiceId) errs.targetServiceId = 'Select a target service.';

    if (Object.keys(errs).length > 0) {
      setFormErrors(errs);
      return;
    }

    setSubmitting(true);
    setFormErrors({});
    setSubmitError('');
    try {
      const payload = {
        title: trimmedTitle,
        description: trimmedDesc,
        targetServiceId: form.targetServiceId,
        changeType: form.changeType,
        priority: form.priority,
      };
      if (modalState.editing) {
        await updateChange(modalState.editing._id, payload);
        toast.success('Change request updated.');
        setModalState({ open: false, editing: null });
        await loadData();
      } else {
        const created = await createChange(projectId, payload);
        toast.success('Draft change request created.');
        setModalState({ open: false, editing: null });
        navigate(`/projects/${projectId}/changes/${created._id}`);
      }
    } catch (err) {
      setFormErrors(extractApiFieldErrors(err));
      setSubmitError(extractApiErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    setDeleteError('');
    try {
      await deleteChange(deleteTarget._id);
      toast.success('Draft change request deleted.');
      setDeleteTarget(null);
      await loadData();
    } catch (err) {
      setDeleteError(extractApiErrorMessage(err));
    } finally {
      setDeleting(false);
    }
  };

  const hasFilters = Boolean(
    filters.search || filters.status || filters.changeType || filters.priority
  );

  return (
    <div className="space-y-5">
      <PageHeader
        title="Change Requests"
        subtitle="Create draft change requests, run dependency impact analysis, complete manual validations, and approve release readiness."
        actions={
          <Button onClick={openCreateModal} disabled={services.length === 0}>
            <Plus className="w-4 h-4" aria-hidden="true" />
            New Change Request
          </Button>
        }
      />

      <Card className="p-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="relative">
            <Search
              className="w-4 h-4 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2"
              aria-hidden="true"
            />
            <input
              type="search"
              aria-label="Search change requests"
              value={filters.search}
              onChange={(e) => setFilters((prev) => ({ ...prev, search: e.target.value }))}
              placeholder="Search titles..."
              className={`${inputClassName} pl-9`}
            />
          </div>
          <select
            aria-label="Filter by status"
            value={filters.status}
            onChange={(e) => setFilters((prev) => ({ ...prev, status: e.target.value }))}
            className={inputClassName}
          >
            <option value="">All statuses</option>
            {CHANGE_STATUSES.map((item) => (
              <option key={item.value} value={item.value}>
                {item.label}
              </option>
            ))}
          </select>
          <select
            aria-label="Filter by change type"
            value={filters.changeType}
            onChange={(e) => setFilters((prev) => ({ ...prev, changeType: e.target.value }))}
            className={inputClassName}
          >
            <option value="">All change types</option>
            {CHANGE_TYPES.map((item) => (
              <option key={item.value} value={item.value}>
                {item.label}
              </option>
            ))}
          </select>
          <select
            aria-label="Filter by priority"
            value={filters.priority}
            onChange={(e) => setFilters((prev) => ({ ...prev, priority: e.target.value }))}
            className={inputClassName}
          >
            <option value="">All priorities</option>
            {CHANGE_PRIORITIES.map((item) => (
              <option key={item.value} value={item.value}>
                {item.label}
              </option>
            ))}
          </select>
        </div>
      </Card>

      {loading && <LoadingState label="Loading change requests..." />}

      {!loading && error && (
        <ErrorState
          title="Unable to load change requests"
          message={error}
          onRetry={() => loadData()}
        />
      )}

      {!loading && !error && changes.length === 0 && (
        <EmptyState
          icon={<GitPullRequest className="w-4 h-4" />}
          title={hasFilters ? 'No matching change requests' : 'No change requests yet'}
          description={
            services.length === 0
              ? 'Register at least one service in the Service Catalog before creating a change request.'
              : hasFilters
                ? 'Try clearing your search or filters.'
                : 'Create a draft change request to run impact analysis and generate manual validation checks.'
          }
          action={
            services.length === 0 ? (
              <Link to={`/projects/${projectId}/services`}>
                <Button>Add Service First</Button>
              </Link>
            ) : hasFilters ? (
              <Button
                variant="secondary"
                onClick={() => setFilters({ search: '', status: '', changeType: '', priority: '' })}
              >
                Clear Filters
              </Button>
            ) : (
              <Button onClick={openCreateModal}>
                <Plus className="w-4 h-4" aria-hidden="true" />
                New Change Request
              </Button>
            )
          }
        />
      )}

      {!loading && !error && changes.length > 0 && (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-[#FAFAFA] border-b border-[#E5E5E5] text-xs font-medium text-[#525252] uppercase tracking-wider">
                <tr>
                  <th className="px-4 py-3">Change Title</th>
                  <th className="px-4 py-3">Target Service</th>
                  <th className="px-4 py-3">Type</th>
                  <th className="px-4 py-3">Priority</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Readiness</th>
                  <th className="px-4 py-3">Updated</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E5E5]">
                {changes.map((cr) => {
                  const readiness = readinessMap[cr._id];
                  const isDraft = cr.status === 'draft';
                  return (
                    <tr key={cr._id} className="hover:bg-neutral-50">
                      <td className="px-4 py-3 min-w-[210px]">
                        <Link
                          to={`/projects/${projectId}/changes/${cr._id}`}
                          className="font-semibold text-[#111111] hover:text-[#C2410C]"
                        >
                          {cr.title}
                        </Link>
                      </td>
                      <td className="px-4 py-3 text-neutral-700 whitespace-nowrap">
                        {cr.targetServiceId?.name || '—'}
                      </td>
                      <td className="px-4 py-3 text-xs text-neutral-700 whitespace-nowrap">
                        {CHANGE_TYPE_LABELS[cr.changeType] || cr.changeType}
                      </td>
                      <td className="px-4 py-3">
                        <CriticalityBadge level={cr.priority} />
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <StatusBadge status={cr.status} />
                          {cr.analysisStale && cr.status !== 'approved' && (
                            <StatusBadge status="pending" label="Stale" />
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        {readiness ? (
                          <div className="flex items-center gap-2">
                            <div className="w-16 h-1.5 rounded-full bg-neutral-100 overflow-hidden">
                              <div
                                className={`h-full rounded-full ${
                                  readiness.percentage === 100 && readiness.totalRequired > 0
                                    ? 'bg-[#16A34A]'
                                    : readiness.failedRequired > 0
                                      ? 'bg-[#DC2626]'
                                      : 'bg-[#EA580C]'
                                }`}
                                style={{ width: `${readiness.percentage}%` }}
                              />
                            </div>
                            <span className="text-xs font-mono text-neutral-700">
                              {readiness.percentage}%
                            </span>
                          </div>
                        ) : (
                          <span className="text-xs text-[#525252]">—</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-xs text-[#525252] whitespace-nowrap">
                        {formatDate(cr.updatedAt)}
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <Link
                            to={`/projects/${projectId}/changes/${cr._id}`}
                            className="px-2.5 py-1.5 rounded text-xs font-medium text-[#C2410C] hover:bg-orange-50"
                          >
                            Open
                          </Link>
                          {isDraft && (
                            <>
                              <button
                                type="button"
                                onClick={() => openEditModal(cr)}
                                aria-label={`Edit ${cr.title}`}
                                className="p-1.5 rounded text-neutral-500 hover:bg-neutral-100 hover:text-[#111111]"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setDeleteError('');
                                  setDeleteTarget(cr);
                                }}
                                aria-label={`Delete ${cr.title}`}
                                className="p-1.5 rounded text-neutral-500 hover:bg-red-50 hover:text-[#DC2626]"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      <Modal
        open={modalState.open}
        title={modalState.editing ? 'Edit Draft Change Request' : 'Create Change Request'}
        description="New change requests start in Draft status. Approval status and impact snapshots are managed exclusively by the server."
        onClose={() => !submitting && setModalState({ open: false, editing: null })}
      >
        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          <FormField id="cr-title" label="Title" required error={formErrors.title}>
            <input
              id="cr-title"
              type="text"
              value={form.title}
              onChange={(e) => setForm((prev) => ({ ...prev, title: e.target.value }))}
              placeholder="e.g. Add MFA recovery metadata to User Database"
              className={inputClassName}
            />
          </FormField>

          <FormField
            id="cr-target"
            label="Target Service"
            required
            error={formErrors.targetServiceId}
          >
            <select
              id="cr-target"
              value={form.targetServiceId}
              onChange={(e) => setForm((prev) => ({ ...prev, targetServiceId: e.target.value }))}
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

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <FormField id="cr-type" label="Change Type" required error={formErrors.changeType}>
              <select
                id="cr-type"
                value={form.changeType}
                onChange={(e) => setForm((prev) => ({ ...prev, changeType: e.target.value }))}
                className={inputClassName}
              >
                {CHANGE_TYPES.map((item) => (
                  <option key={item.value} value={item.value}>
                    {item.label}
                  </option>
                ))}
              </select>
            </FormField>

            <FormField id="cr-priority" label="Priority" error={formErrors.priority}>
              <select
                id="cr-priority"
                value={form.priority}
                onChange={(e) => setForm((prev) => ({ ...prev, priority: e.target.value }))}
                className={inputClassName}
              >
                {CHANGE_PRIORITIES.map((item) => (
                  <option key={item.value} value={item.value}>
                    {item.label}
                  </option>
                ))}
              </select>
            </FormField>
          </div>

          <FormField
            id="cr-description"
            label="Description"
            required
            error={formErrors.description}
          >
            <textarea
              id="cr-description"
              rows={3}
              value={form.description}
              onChange={(e) => setForm((prev) => ({ ...prev, description: e.target.value }))}
              placeholder="Explain what is changing and why..."
              className={inputClassName}
            />
          </FormField>

          {submitError && (
            <div
              role="alert"
              className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700"
            >
              {submitError}
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <Button
              variant="secondary"
              onClick={() => setModalState({ open: false, editing: null })}
              disabled={submitting}
            >
              Cancel
            </Button>
            <Button type="submit" loading={submitting}>
              {modalState.editing ? 'Save Changes' : 'Create Draft'}
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Draft Change Request"
        message={deleteTarget ? `Delete draft change request "${deleteTarget.title}"?` : ''}
        confirmLabel="Delete"
        loading={deleting}
        error={deleteError}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
