import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Eye, Pencil, Plus, Search, Server, Trash2 } from 'lucide-react';
import { useProjects } from '../context/ProjectContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import {
  createService,
  deleteService,
  getService,
  listServices,
  updateService,
} from '../services/servicesApi.js';
import {
  extractApiErrorMessage,
  extractApiFieldErrors,
  isAbortError,
} from '../services/apiClient.js';
import { CRITICALITY_LEVELS, SERVICE_TYPES, SERVICE_TYPE_LABELS } from '../utils/constants.js';
import { formatDate } from '../utils/formatters.js';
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
  ServiceTypeIcon,
  inputClassName,
} from '../components/ui/index.jsx';

export function ServiceCatalogPage() {
  const { projectId } = useParams();
  const toast = useToast();
  const { refreshProjects } = useProjects();

  const [services, setServices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [filters, setFilters] = useState({ search: '', type: '', criticality: '' });
  const debouncedSearch = useDebouncedValue(filters.search, 300);
  const isFirstLoadRef = useRef(true);

  const [modalState, setModalState] = useState({ open: false, editing: null });
  const [form, setForm] = useState({
    name: '',
    type: 'backend',
    criticality: 'medium',
    description: '',
  });
  const [formErrors, setFormErrors] = useState({});
  const [submitError, setSubmitError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [detailModal, setDetailModal] = useState({ open: false, loading: false, service: null });
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleteError, setDeleteError] = useState('');
  const [deleting, setDeleting] = useState(false);

  const loadServices = useCallback(
    async (signal, { soft = false } = {}) => {
      if (!soft) {
        setLoading(true);
      }
      setError(null);
      try {
        const params = {};
        if (debouncedSearch.trim()) params.search = debouncedSearch.trim();
        if (filters.type) params.type = filters.type;
        if (filters.criticality) params.criticality = filters.criticality;
        const data = await listServices(projectId, params, signal);
        if (!signal?.aborted) {
          setServices(Array.isArray(data) ? data : []);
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
    [projectId, debouncedSearch, filters.type, filters.criticality]
  );

  useEffect(() => {
    setServices([]);
    isFirstLoadRef.current = true;
  }, [projectId]);

  useEffect(() => {
    const controller = new AbortController();
    const soft = !isFirstLoadRef.current;
    loadServices(controller.signal, { soft }).finally(() => {
      if (!controller.signal.aborted) {
        isFirstLoadRef.current = false;
      }
    });
    return () => controller.abort();
  }, [loadServices]);

  const openCreate = () => {
    setForm({ name: '', type: 'backend', criticality: 'medium', description: '' });
    setFormErrors({});
    setSubmitError('');
    setModalState({ open: true, editing: null });
  };

  const openEdit = (service) => {
    setForm({
      name: service.name,
      type: service.type,
      criticality: service.criticality,
      description: service.description || '',
    });
    setFormErrors({});
    setSubmitError('');
    setModalState({ open: true, editing: service });
  };

  const openDetails = async (service) => {
    setDetailModal({ open: true, loading: true, service });
    try {
      const full = await getService(service._id);
      setDetailModal({ open: true, loading: false, service: full });
    } catch (err) {
      toast.error(extractApiErrorMessage(err));
      setDetailModal({ open: false, loading: false, service: null });
    }
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    const errs = {};
    const trimmedName = form.name.trim();
    if (!trimmedName) errs.name = 'Service name is required.';
    else if (trimmedName.length < 2) errs.name = 'Service name must be at least 2 characters.';
    if (!form.type) errs.type = 'Service type is required.';

    if (Object.keys(errs).length > 0) {
      setFormErrors(errs);
      return;
    }

    setSubmitting(true);
    setFormErrors({});
    setSubmitError('');
    try {
      const payload = {
        name: trimmedName,
        type: form.type,
        criticality: form.criticality,
        description: form.description.trim(),
      };
      if (modalState.editing) {
        await updateService(modalState.editing._id, payload);
        toast.success(`Service "${trimmedName}" updated.`);
      } else {
        await createService(projectId, payload);
        toast.success(`Service "${trimmedName}" added.`);
      }
      setModalState({ open: false, editing: null });
      await Promise.all([loadServices(), refreshProjects()]);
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
      await deleteService(deleteTarget._id);
      toast.success(`Service "${deleteTarget.name}" deleted.`);
      setDeleteTarget(null);
      await Promise.all([loadServices(), refreshProjects()]);
    } catch (err) {
      setDeleteError(extractApiErrorMessage(err));
    } finally {
      setDeleting(false);
    }
  };

  const hasActiveFilters = Boolean(filters.search || filters.type || filters.criticality);

  return (
    <div className="space-y-5">
      <PageHeader
        title="Service Catalog"
        subtitle="Register software components belonging to this project. Changing a service name or type increments graphRevision."
        actions={
          <Button onClick={openCreate}>
            <Plus className="w-4 h-4" aria-hidden="true" />
            Add Service
          </Button>
        }
      />

      <Card className="p-4">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="relative">
            <Search
              className="w-4 h-4 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2"
              aria-hidden="true"
            />
            <input
              type="search"
              aria-label="Search services by name"
              value={filters.search}
              onChange={(e) => setFilters((prev) => ({ ...prev, search: e.target.value }))}
              placeholder="Search services..."
              className={`${inputClassName} pl-9`}
            />
          </div>
          <select
            aria-label="Filter by service type"
            value={filters.type}
            onChange={(e) => setFilters((prev) => ({ ...prev, type: e.target.value }))}
            className={inputClassName}
          >
            <option value="">All types</option>
            {SERVICE_TYPES.map((item) => (
              <option key={item.value} value={item.value}>
                {item.label}
              </option>
            ))}
          </select>
          <select
            aria-label="Filter by criticality"
            value={filters.criticality}
            onChange={(e) => setFilters((prev) => ({ ...prev, criticality: e.target.value }))}
            className={inputClassName}
          >
            <option value="">All criticalities</option>
            {CRITICALITY_LEVELS.map((item) => (
              <option key={item.value} value={item.value}>
                {item.label}
              </option>
            ))}
          </select>
        </div>
      </Card>

      {loading && <LoadingState label="Loading services..." />}

      {!loading && error && (
        <ErrorState
          title="Unable to load services"
          message={error}
          onRetry={() => loadServices()}
        />
      )}

      {!loading && !error && services.length === 0 && (
        <EmptyState
          icon={<Server className="w-4 h-4" />}
          title={hasActiveFilters ? 'No matching services' : 'No services registered yet'}
          description={
            hasActiveFilters
              ? 'Try clearing your search or filter selections.'
              : 'Add frontend, backend, database, external, or infrastructure services to model dependencies.'
          }
          action={
            hasActiveFilters ? (
              <Button
                variant="secondary"
                onClick={() => setFilters({ search: '', type: '', criticality: '' })}
              >
                Clear Filters
              </Button>
            ) : (
              <Button onClick={openCreate}>
                <Plus className="w-4 h-4" aria-hidden="true" />
                Add Service
              </Button>
            )
          }
        />
      )}

      {!loading && !error && services.length > 0 && (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-[#FAFAFA] border-b border-[#E5E5E5] text-xs font-medium text-[#525252] uppercase tracking-wider">
                <tr>
                  <th className="px-4 py-3">Service Name</th>
                  <th className="px-4 py-3">Type</th>
                  <th className="px-4 py-3">Criticality</th>
                  <th className="px-4 py-3">Description</th>
                  <th className="px-4 py-3">Last Updated</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E5E5]">
                {services.map((service) => (
                  <tr key={service._id} className="hover:bg-neutral-50">
                    <td className="px-4 py-3 font-medium text-[#111111] whitespace-nowrap">
                      <div className="flex items-center gap-2">
                        <span className="p-1.5 rounded bg-neutral-100 text-neutral-600">
                          <ServiceTypeIcon type={service.type} className="w-3.5 h-3.5" />
                        </span>
                        <span>{service.name}</span>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-neutral-700 whitespace-nowrap">
                      {SERVICE_TYPE_LABELS[service.type] || service.type}
                    </td>
                    <td className="px-4 py-3">
                      <CriticalityBadge level={service.criticality} />
                    </td>
                    <td className="px-4 py-3 text-xs text-[#525252] max-w-xs">
                      <p className="line-clamp-2 break-words">{service.description || '—'}</p>
                    </td>
                    <td className="px-4 py-3 text-xs text-[#525252] whitespace-nowrap">
                      {formatDate(service.updatedAt)}
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => openDetails(service)}
                          aria-label={`View ${service.name} details`}
                          className="p-1.5 rounded text-neutral-500 hover:bg-neutral-100 hover:text-[#111111]"
                        >
                          <Eye className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => openEdit(service)}
                          aria-label={`Edit ${service.name}`}
                          className="p-1.5 rounded text-neutral-500 hover:bg-neutral-100 hover:text-[#111111]"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setDeleteError('');
                            setDeleteTarget(service);
                          }}
                          aria-label={`Delete ${service.name}`}
                          className="p-1.5 rounded text-neutral-500 hover:bg-red-50 hover:text-[#DC2626]"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      <Modal
        open={modalState.open}
        title={modalState.editing ? 'Edit Service' : 'Add Service'}
        description="Services are scoped to this project and cannot be reassigned to another project."
        onClose={() => !submitting && setModalState({ open: false, editing: null })}
      >
        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          <FormField id="service-name" label="Service Name" required error={formErrors.name}>
            <input
              id="service-name"
              type="text"
              value={form.name}
              onChange={(e) => setForm((prev) => ({ ...prev, name: e.target.value }))}
              placeholder="e.g. Auth API"
              aria-invalid={Boolean(formErrors.name)}
              className={inputClassName}
            />
          </FormField>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <FormField id="service-type" label="Service Type" required error={formErrors.type}>
              <select
                id="service-type"
                value={form.type}
                onChange={(e) => setForm((prev) => ({ ...prev, type: e.target.value }))}
                className={inputClassName}
              >
                {SERVICE_TYPES.map((item) => (
                  <option key={item.value} value={item.value}>
                    {item.label}
                  </option>
                ))}
              </select>
            </FormField>

            <FormField id="service-criticality" label="Criticality" error={formErrors.criticality}>
              <select
                id="service-criticality"
                value={form.criticality}
                onChange={(e) => setForm((prev) => ({ ...prev, criticality: e.target.value }))}
                className={inputClassName}
              >
                {CRITICALITY_LEVELS.map((item) => (
                  <option key={item.value} value={item.value}>
                    {item.label}
                  </option>
                ))}
              </select>
            </FormField>
          </div>

          <FormField id="service-description" label="Description" error={formErrors.description}>
            <textarea
              id="service-description"
              rows={3}
              value={form.description}
              onChange={(e) => setForm((prev) => ({ ...prev, description: e.target.value }))}
              placeholder="Describe what this component is responsible for..."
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
              {modalState.editing ? 'Save Changes' : 'Add Service'}
            </Button>
          </div>
        </form>
      </Modal>

      <Modal
        open={detailModal.open}
        title={detailModal.service?.name || 'Service Details'}
        onClose={() => setDetailModal({ open: false, loading: false, service: null })}
      >
        {detailModal.loading ? (
          <LoadingState label="Loading service details..." />
        ) : (
          detailModal.service && (
            <div className="space-y-4 text-sm">
              <div className="flex flex-wrap gap-2 items-center">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border border-[#E5E5E5] bg-[#FAFAFA] text-xs text-neutral-700">
                  <ServiceTypeIcon type={detailModal.service.type} className="w-3.5 h-3.5" />
                  {SERVICE_TYPE_LABELS[detailModal.service.type] || detailModal.service.type}
                </span>
                <CriticalityBadge level={detailModal.service.criticality} />
              </div>
              <p className="text-neutral-600 leading-relaxed">
                {detailModal.service.description || 'No description provided.'}
              </p>
              {detailModal.service.counts && (
                <dl className="grid grid-cols-3 gap-3 pt-2 border-t border-[#E5E5E5]">
                  <div className="p-2.5 rounded-md bg-[#FAFAFA] border border-[#E5E5E5]">
                    <dt className="text-[11px] text-[#525252]">Depends On</dt>
                    <dd className="text-base font-semibold font-mono">
                      {detailModal.service.counts.dependsOn}
                    </dd>
                  </div>
                  <div className="p-2.5 rounded-md bg-[#FAFAFA] border border-[#E5E5E5]">
                    <dt className="text-[11px] text-[#525252]">Dependents</dt>
                    <dd className="text-base font-semibold font-mono">
                      {detailModal.service.counts.dependents}
                    </dd>
                  </div>
                  <div className="p-2.5 rounded-md bg-[#FAFAFA] border border-[#E5E5E5]">
                    <dt className="text-[11px] text-[#525252]">Changes</dt>
                    <dd className="text-base font-semibold font-mono">
                      {detailModal.service.counts.changeRequests}
                    </dd>
                  </div>
                </dl>
              )}
              <div className="flex justify-end gap-2 pt-2">
                <Link to={`/projects/${projectId}/dependencies`}>
                  <Button variant="secondary" size="sm">
                    View Graph
                  </Button>
                </Link>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => setDetailModal({ open: false, loading: false, service: null })}
                >
                  Close
                </Button>
              </div>
            </div>
          )
        )}
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Service"
        message={
          deleteTarget
            ? `Delete "${deleteTarget.name}"? Services referenced by dependencies, change requests, impact snapshots, or validation checks cannot be deleted.`
            : ''
        }
        confirmLabel="Delete Service"
        loading={deleting}
        error={deleteError}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
