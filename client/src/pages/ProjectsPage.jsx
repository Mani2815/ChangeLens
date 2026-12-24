import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { FolderKanban, Pencil, Plus, Trash2 } from 'lucide-react';
import { useProjects } from '../context/ProjectContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import {
  createProject,
  deleteProject,
  getProject,
  updateProject,
} from '../services/projectsApi.js';
import { extractApiErrorMessage, extractApiFieldErrors } from '../services/apiClient.js';
import { PROJECT_STATUSES } from '../utils/constants.js';
import { formatDate } from '../utils/formatters.js';
import {
  Button,
  Card,
  ConfirmDialog,
  EmptyState,
  ErrorState,
  FormField,
  LoadingState,
  Modal,
  PageHeader,
  StatusBadge,
  inputClassName,
} from '../components/ui/index.jsx';

export function ProjectsPage() {
  const navigate = useNavigate();
  const toast = useToast();
  const { projects, loading, error, activeProjectId, refreshProjects, setActiveProjectId } =
    useProjects();

  const [countsByProject, setCountsByProject] = useState({});
  const [modalState, setModalState] = useState({ open: false, editing: null });
  const [form, setForm] = useState({ name: '', description: '', status: 'active' });
  const [formErrors, setFormErrors] = useState({});
  const [submitError, setSubmitError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleteError, setDeleteError] = useState('');
  const [deleting, setDeleting] = useState(false);

  // Fetch accurate backend-supplied counts for each listed project.
  useEffect(() => {
    if (!projects.length) {
      setCountsByProject({});
      return undefined;
    }

    const controller = new AbortController();
    Promise.all(
      projects.map(async (proj) => {
        try {
          const detail = await getProject(proj._id, controller.signal);
          return [proj._id, detail.counts || null];
        } catch {
          return [proj._id, null];
        }
      })
    ).then((entries) => {
      if (!controller.signal.aborted) {
        setCountsByProject(Object.fromEntries(entries));
      }
    });

    return () => controller.abort();
  }, [projects]);

  const openCreateModal = () => {
    setForm({ name: '', description: '', status: 'active' });
    setFormErrors({});
    setSubmitError('');
    setModalState({ open: true, editing: null });
  };

  const openEditModal = (project) => {
    setForm({
      name: project.name,
      description: project.description || '',
      status: project.status || 'active',
    });
    setFormErrors({});
    setSubmitError('');
    setModalState({ open: true, editing: project });
  };

  const closeModal = () => {
    if (submitting) return;
    setModalState({ open: false, editing: null });
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    const errors = {};
    const trimmedName = form.name.trim();
    if (!trimmedName) {
      errors.name = 'Project name is required.';
    } else if (trimmedName.length < 2) {
      errors.name = 'Project name must be at least 2 characters long.';
    }

    if (Object.keys(errors).length > 0) {
      setFormErrors(errors);
      return;
    }

    setSubmitting(true);
    setFormErrors({});
    setSubmitError('');

    try {
      const payload = {
        name: trimmedName,
        description: form.description.trim(),
        status: form.status,
      };

      if (modalState.editing) {
        await updateProject(modalState.editing._id, payload);
        toast.success(`Project "${trimmedName}" updated.`);
        await refreshProjects();
        setModalState({ open: false, editing: null });
      } else {
        const created = await createProject(payload);
        toast.success(`Project "${created.name}" created.`);
        await refreshProjects();
        setActiveProjectId(created._id);
        setModalState({ open: false, editing: null });
        navigate(`/projects/${created._id}/overview`);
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
      await deleteProject(deleteTarget._id);
      toast.success(`Project "${deleteTarget.name}" deleted.`);
      if (activeProjectId === deleteTarget._id) {
        setActiveProjectId('');
      }
      setDeleteTarget(null);
      await refreshProjects();
    } catch (err) {
      setDeleteError(extractApiErrorMessage(err));
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div>
      <PageHeader
        title="Projects"
        subtitle="Manage software projects and open a project workspace to map dependencies and track change readiness."
        actions={
          <Button onClick={openCreateModal}>
            <Plus className="w-4 h-4" aria-hidden="true" />
            New Project
          </Button>
        }
      />

      {loading && <LoadingState label="Loading projects..." />}

      {!loading && error && (
        <ErrorState
          title="Unable to load projects"
          message={error}
          onRetry={() => refreshProjects()}
        />
      )}

      {!loading && !error && projects.length === 0 && (
        <EmptyState
          icon={<FolderKanban className="w-4 h-4" />}
          title="No projects yet"
          description="Create your first project to register services, define dependencies, and run change impact analysis."
          action={
            <Button onClick={openCreateModal}>
              <Plus className="w-4 h-4" aria-hidden="true" />
              Create Project
            </Button>
          }
        />
      )}

      {!loading && !error && projects.length > 0 && (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-[#FAFAFA] border-b border-[#E5E5E5] text-xs font-medium text-[#525252] uppercase tracking-wider">
                <tr>
                  <th className="px-4 py-3">Project</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Services</th>
                  <th className="px-4 py-3 text-right">Changes</th>
                  <th className="px-4 py-3">Updated</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E5E5]">
                {projects.map((project) => {
                  const counts = countsByProject[project._id];
                  return (
                    <tr key={project._id} className="hover:bg-neutral-50">
                      <td className="px-4 py-3 min-w-[220px]">
                        <Link
                          to={`/projects/${project._id}/overview`}
                          onClick={() => setActiveProjectId(project._id)}
                          className="font-semibold text-[#111111] hover:text-[#C2410C] transition-colors"
                        >
                          {project.name}
                        </Link>
                        {project.description && (
                          <p className="mt-0.5 text-xs text-[#525252] line-clamp-1">
                            {project.description}
                          </p>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <StatusBadge status={project.status} />
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-xs text-neutral-700">
                        {counts ? counts.services : '—'}
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-xs text-neutral-700">
                        {counts ? counts.changeRequests : '—'}
                      </td>
                      <td className="px-4 py-3 text-xs text-[#525252] whitespace-nowrap">
                        {formatDate(project.updatedAt)}
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <Link
                            to={`/projects/${project._id}/overview`}
                            onClick={() => setActiveProjectId(project._id)}
                            className="px-2.5 py-1.5 rounded text-xs font-medium text-[#C2410C] hover:bg-orange-50"
                          >
                            Open
                          </Link>
                          <button
                            type="button"
                            onClick={() => openEditModal(project)}
                            aria-label={`Edit ${project.name}`}
                            className="p-1.5 rounded text-neutral-500 hover:bg-neutral-100 hover:text-[#111111]"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setDeleteError('');
                              setDeleteTarget(project);
                            }}
                            aria-label={`Delete ${project.name}`}
                            className="p-1.5 rounded text-neutral-500 hover:bg-red-50 hover:text-[#DC2626]"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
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
        title={modalState.editing ? 'Edit Project' : 'Create Project'}
        description={
          modalState.editing
            ? 'Update project name, description, or status.'
            : 'Projects group related software services, dependencies, and change requests.'
        }
        onClose={closeModal}
      >
        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          <FormField id="project-name" label="Project Name" required error={formErrors.name}>
            <input
              id="project-name"
              type="text"
              value={form.name}
              onChange={(e) => setForm((prev) => ({ ...prev, name: e.target.value }))}
              placeholder="e.g. TalentHub"
              aria-invalid={Boolean(formErrors.name)}
              className={inputClassName}
            />
          </FormField>

          <FormField id="project-description" label="Description" error={formErrors.description}>
            <textarea
              id="project-description"
              rows={3}
              value={form.description}
              onChange={(e) => setForm((prev) => ({ ...prev, description: e.target.value }))}
              placeholder="Brief overview of the system topology..."
              className={inputClassName}
            />
          </FormField>

          {modalState.editing && (
            <FormField id="project-status" label="Status" error={formErrors.status}>
              <select
                id="project-status"
                value={form.status}
                onChange={(e) => setForm((prev) => ({ ...prev, status: e.target.value }))}
                className={inputClassName}
              >
                {PROJECT_STATUSES.map((item) => (
                  <option key={item.value} value={item.value}>
                    {item.label}
                  </option>
                ))}
              </select>
            </FormField>
          )}

          {submitError && (
            <div
              role="alert"
              className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700"
            >
              {submitError}
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={closeModal} disabled={submitting}>
              Cancel
            </Button>
            <Button type="submit" loading={submitting}>
              {modalState.editing ? 'Save Changes' : 'Create Project'}
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Project"
        message={
          deleteTarget
            ? `Delete "${deleteTarget.name}"? Only empty projects without services, dependencies, or change requests can be deleted.`
            : ''
        }
        confirmLabel="Delete Project"
        loading={deleting}
        error={deleteError}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
