import { useEffect, useMemo, useState } from 'react';
import { Lock, Pencil, Plus, Trash2 } from 'lucide-react';
import { CHECK_STATUSES } from '../../utils/constants.js';
import { extractId, formatDateTime } from '../../utils/formatters.js';
import { createCheck, deleteCheck, updateCheck } from '../../services/changeRequestsApi.js';
import { extractApiErrorMessage } from '../../services/apiClient.js';
import {
  Button,
  Card,
  ConfirmDialog,
  FormField,
  Modal,
  StatusBadge,
  inputClassName,
} from '../ui/index.jsx';

function CheckItem({ check, serviceName, readOnly, onSaved, onDeleteClick, onEditCustom }) {
  const [status, setStatus] = useState(check.status);
  const [actualResult, setActualResult] = useState(check.actualResult || '');
  const [isDirty, setIsDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [rowError, setRowError] = useState('');

  const isGenerated = check.source === 'generated';
  const serverActual = check.actualResult || '';
  const hasChanges = isDirty && (status !== check.status || actualResult !== serverActual);

  // Sync from server props whenever the row has no local unsaved draft.
  // Explicit dirty tracking ensures untouched rows adopt updated server values
  // while sibling rows with unsaved drafts remain undisturbed.
  useEffect(() => {
    if (isDirty) return;
    setStatus(check.status);
    setActualResult(serverActual);
    setRowError('');
  }, [check.status, serverActual, check.verifiedAt, isDirty]);

  const handleSave = async (event) => {
    event.preventDefault();
    setRowError('');

    const trimmedActual = actualResult.trim();
    if ((status === 'passed' || status === 'failed') && !trimmedActual) {
      setRowError('Verification result or note is required when marking Passed or Failed.');
      return;
    }

    setSaving(true);
    try {
      await onSaved(check._id, {
        status,
        actualResult: trimmedActual,
      });
      setActualResult(trimmedActual);
      setIsDirty(false);
    } catch (err) {
      setRowError(extractApiErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="p-4 space-y-3">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="space-y-1 min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <h4 className="text-sm font-medium text-[#111111] break-words">{check.title}</h4>
            <StatusBadge status={check.status} />
            <StatusBadge status={check.required ? 'required' : 'optional'} />
            <StatusBadge status={isGenerated ? 'generated' : 'manual'} />
          </div>
          <p className="text-xs text-[#525252]">
            Service: <span className="font-medium text-neutral-700">{serviceName}</span>
            {check.verifiedAt && (
              <>
                {' '}
                · Verified <span className="font-mono">{formatDateTime(check.verifiedAt)}</span>
              </>
            )}
          </p>
        </div>

        {!readOnly && (
          <div className="flex items-center gap-1 shrink-0">
            {isGenerated ? (
              <span
                className="inline-flex items-center gap-1 text-[11px] text-[#525252] px-2 py-1"
                title="Generated mandatory checks cannot be edited, deleted, or marked optional."
              >
                <Lock className="w-3 h-3" aria-hidden="true" />
                Protected
              </span>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => onEditCustom(check)}
                  aria-label={`Edit custom check ${check.title}`}
                  className="p-1.5 rounded text-neutral-500 hover:bg-neutral-100 hover:text-[#111111]"
                >
                  <Pencil className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => onDeleteClick(check)}
                  aria-label={`Delete custom check ${check.title}`}
                  className="p-1.5 rounded text-neutral-500 hover:bg-red-50 hover:text-[#DC2626]"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </>
            )}
          </div>
        )}
      </div>

      {check.expectedResult && (
        <div className="rounded-md bg-[#FAFAFA] border border-[#E5E5E5] px-3 py-2 text-xs text-neutral-700">
          <span className="font-medium text-[#111111]">Expected: </span>
          {check.expectedResult}
        </div>
      )}

      {readOnly ? (
        <div className="text-xs text-neutral-700">
          <span className="font-medium text-[#111111]">Actual result: </span>
          {check.actualResult || '—'}
        </div>
      ) : (
        <form onSubmit={handleSave} className="grid grid-cols-1 lg:grid-cols-12 gap-2.5 items-end">
          <div className="lg:col-span-3">
            <label
              htmlFor={`check-status-${check._id}`}
              className="block text-[11px] font-medium text-[#525252] mb-1"
            >
              Status
            </label>
            <select
              id={`check-status-${check._id}`}
              value={status}
              onChange={(e) => {
                const nextStatus = e.target.value;
                setStatus(nextStatus);
                setIsDirty(nextStatus !== check.status || actualResult !== serverActual);
                setRowError('');
              }}
              disabled={saving}
              className={`${inputClassName} !py-1.5 !text-xs`}
            >
              {CHECK_STATUSES.map((item) => (
                <option key={item.value} value={item.value}>
                  {item.label}
                </option>
              ))}
            </select>
          </div>

          <div className="lg:col-span-7">
            <label
              htmlFor={`check-actual-${check._id}`}
              className="block text-[11px] font-medium text-[#525252] mb-1"
            >
              Actual Result / Verification Note
              {(status === 'passed' || status === 'failed') && (
                <span className="text-[#DC2626] ml-0.5">*</span>
              )}
            </label>
            <input
              id={`check-actual-${check._id}`}
              type="text"
              value={actualResult}
              onChange={(e) => {
                const nextActual = e.target.value;
                setActualResult(nextActual);
                setIsDirty(status !== check.status || nextActual !== serverActual);
                setRowError('');
              }}
              disabled={saving}
              placeholder="Record manual verification outcome..."
              className={`${inputClassName} !py-1.5 !text-xs`}
            />
          </div>

          <div className="lg:col-span-2">
            <Button
              type="submit"
              size="sm"
              loading={saving}
              disabled={!hasChanges && !saving}
              className="w-full"
            >
              Save
            </Button>
          </div>

          {rowError && (
            <p role="alert" className="lg:col-span-12 text-xs text-[#DC2626]">
              {rowError}
            </p>
          )}
        </form>
      )}
    </div>
  );
}

export function ValidationChecklist({
  changeId,
  checks = [],
  allowedServices = [],
  serviceById = new Map(),
  readOnly = false,
  onMutated,
  toast,
}) {
  const [statusFilter, setStatusFilter] = useState('');
  const [serviceFilter, setServiceFilter] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingCheck, setEditingCheck] = useState(null);
  const [form, setForm] = useState({
    serviceId: '',
    title: '',
    expectedResult: '',
    required: true,
  });
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleteError, setDeleteError] = useState('');
  const [deleting, setDeleting] = useState(false);

  const filteredChecks = useMemo(() => {
    return checks.filter((check) => {
      if (statusFilter && check.status !== statusFilter) return false;
      if (serviceFilter && extractId(check.serviceId) !== serviceFilter) return false;
      return true;
    });
  }, [checks, statusFilter, serviceFilter]);

  const checkServiceOptions = useMemo(() => {
    const map = new Map();
    for (const check of checks) {
      const id = extractId(check.serviceId);
      const name = serviceById.get(id)?.name || id;
      map.set(id, name);
    }
    return Array.from(map.entries());
  }, [checks, serviceById]);

  const openAddModal = () => {
    setEditingCheck(null);
    setForm({
      serviceId: allowedServices[0]?._id || '',
      title: '',
      expectedResult: '',
      required: true,
    });
    setFormError('');
    setModalOpen(true);
  };

  const openEditModal = (check) => {
    setEditingCheck(check);
    setForm({
      serviceId: extractId(check.serviceId),
      title: check.title,
      expectedResult: check.expectedResult || '',
      required: check.required !== false,
    });
    setFormError('');
    setModalOpen(true);
  };

  const handleSaveCheckResult = async (checkId, payload) => {
    await updateCheck(changeId, checkId, payload);
    toast?.success('Validation check updated.');
    await onMutated?.();
  };

  const handleSubmitModal = async (event) => {
    event.preventDefault();
    setFormError('');

    const trimmedTitle = form.title.trim();
    if (!editingCheck && !form.serviceId) {
      setFormError('Select a service for this validation check.');
      return;
    }
    if (trimmedTitle.length < 2) {
      setFormError('Validation title must be at least 2 characters long.');
      return;
    }

    setSubmitting(true);
    try {
      if (editingCheck) {
        await updateCheck(changeId, editingCheck._id, {
          title: trimmedTitle,
          expectedResult: form.expectedResult.trim(),
          required: form.required,
        });
        toast?.success('Custom validation check updated.');
      } else {
        await createCheck(changeId, {
          serviceId: form.serviceId,
          title: trimmedTitle,
          expectedResult: form.expectedResult.trim(),
          required: form.required,
        });
        toast?.success('Custom validation check added.');
      }
      setModalOpen(false);
      await onMutated?.();
    } catch (err) {
      setFormError(extractApiErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    setDeleteError('');
    try {
      await deleteCheck(changeId, deleteTarget._id);
      toast?.success('Custom validation check removed.');
      setDeleteTarget(null);
      await onMutated?.();
    } catch (err) {
      setDeleteError(extractApiErrorMessage(err));
    } finally {
      setDeleting(false);
    }
  };

  return (
    <Card className="overflow-hidden">
      <div className="px-5 py-4 border-b border-[#E5E5E5] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold text-[#111111]">Validation Checklist</h3>
          <p className="text-xs text-[#525252] mt-0.5">
            Manual verification records only — these checks are not automatically executed tests.
          </p>
        </div>

        {!readOnly && allowedServices.length > 0 && (
          <Button size="sm" variant="secondary" onClick={openAddModal}>
            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            Add Custom Check
          </Button>
        )}
      </div>

      {checks.length > 0 && (
        <div className="px-5 py-3 bg-[#FAFAFA] border-b border-[#E5E5E5] flex flex-wrap gap-2.5">
          <select
            aria-label="Filter checks by status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-md border border-[#E5E5E5] bg-white px-2.5 py-1.5 text-xs text-[#111111]"
          >
            <option value="">All statuses ({checks.length})</option>
            {CHECK_STATUSES.map((item) => (
              <option key={item.value} value={item.value}>
                {item.label}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter checks by service"
            value={serviceFilter}
            onChange={(e) => setServiceFilter(e.target.value)}
            className="rounded-md border border-[#E5E5E5] bg-white px-2.5 py-1.5 text-xs text-[#111111]"
          >
            <option value="">All services</option>
            {checkServiceOptions.map(([id, name]) => (
              <option key={id} value={id}>
                {name}
              </option>
            ))}
          </select>
        </div>
      )}

      {checks.length === 0 ? (
        <div className="p-6 text-sm text-[#525252] text-center">
          No validation checks yet. Run Impact Analysis to generate mandatory checks for the target
          and affected services, or add a custom check for the target service.
        </div>
      ) : filteredChecks.length === 0 ? (
        <div className="p-6 text-sm text-[#525252] text-center">
          No validation checks match the selected filters.
        </div>
      ) : (
        <div className="divide-y divide-[#E5E5E5]">
          {filteredChecks.map((check) => {
            const svcId = extractId(check.serviceId);
            const svcName = serviceById.get(svcId)?.name || svcId;
            return (
              <CheckItem
                key={check._id}
                check={check}
                serviceName={svcName}
                readOnly={readOnly}
                onSaved={handleSaveCheckResult}
                onDeleteClick={(target) => {
                  setDeleteError('');
                  setDeleteTarget(target);
                }}
                onEditCustom={openEditModal}
              />
            );
          })}
        </div>
      )}

      <Modal
        open={modalOpen}
        title={editingCheck ? 'Edit Custom Validation Check' : 'Add Custom Validation Check'}
        description="Custom checks supplement mandatory generated checks for the target or impacted services."
        onClose={() => !submitting && setModalOpen(false)}
      >
        <form onSubmit={handleSubmitModal} className="space-y-4" noValidate>
          {!editingCheck && (
            <FormField id="check-service" label="Service" required>
              <select
                id="check-service"
                value={form.serviceId}
                onChange={(e) => setForm((prev) => ({ ...prev, serviceId: e.target.value }))}
                className={inputClassName}
              >
                {allowedServices.map((svc) => (
                  <option key={svc._id} value={svc._id}>
                    {svc.name}
                  </option>
                ))}
              </select>
            </FormField>
          )}

          <FormField id="check-title" label="Title" required>
            <input
              id="check-title"
              type="text"
              value={form.title}
              onChange={(e) => setForm((prev) => ({ ...prev, title: e.target.value }))}
              placeholder="e.g. Confirm API returns 409 on duplicate submission"
              className={inputClassName}
            />
          </FormField>

          <FormField id="check-expected" label="Expected Result">
            <textarea
              id="check-expected"
              rows={2}
              value={form.expectedResult}
              onChange={(e) => setForm((prev) => ({ ...prev, expectedResult: e.target.value }))}
              placeholder="Describe expected verification behavior..."
              className={inputClassName}
            />
          </FormField>

          <label className="flex items-center gap-2 text-sm text-neutral-700 cursor-pointer">
            <input
              type="checkbox"
              checked={form.required}
              onChange={(e) => setForm((prev) => ({ ...prev, required: e.target.checked }))}
              className="rounded border-neutral-300 text-[#C2410C] focus:ring-[#EA580C]"
            />
            <span>Required for approval</span>
          </label>

          {formError && (
            <div
              role="alert"
              className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700"
            >
              {formError}
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setModalOpen(false)} disabled={submitting}>
              Cancel
            </Button>
            <Button type="submit" loading={submitting}>
              {editingCheck ? 'Save Check' : 'Add Check'}
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Validation Check"
        message={deleteTarget ? `Remove custom check "${deleteTarget.title}"?` : ''}
        confirmLabel="Delete"
        loading={deleting}
        error={deleteError}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </Card>
  );
}
