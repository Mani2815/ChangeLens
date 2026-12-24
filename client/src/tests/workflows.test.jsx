import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { Link, MemoryRouter, Route, Routes } from 'react-router-dom';
import { ServiceCatalogPage } from '../pages/ServiceCatalogPage.jsx';
import { DependencyGraphPage } from '../pages/DependencyGraphPage.jsx';
import { ChangeRequestsPage } from '../pages/ChangeRequestsPage.jsx';
import { ChangeRequestDetailsPage } from '../pages/ChangeRequestDetailsPage.jsx';
import { ToastProvider } from '../context/ToastContext.jsx';
import * as servicesApi from '../services/servicesApi.js';
import * as dependenciesApi from '../services/dependenciesApi.js';
import * as changeRequestsApi from '../services/changeRequestsApi.js';

vi.mock('../context/ProjectContext.jsx', () => ({
  useProjects: () => ({
    projects: [{ _id: 'p1', name: 'TalentHub', graphRevision: 2 }],
    refreshProjects: vi.fn().mockResolvedValue([]),
  }),
}));

vi.mock('../services/servicesApi.js', () => ({
  listServices: vi.fn(),
  getService: vi.fn(),
  createService: vi.fn(),
  updateService: vi.fn(),
  deleteService: vi.fn(),
}));

vi.mock('../services/dependenciesApi.js', () => ({
  listDependencies: vi.fn(),
  createDependency: vi.fn(),
  deleteDependency: vi.fn(),
}));

vi.mock('../services/changeRequestsApi.js', () => ({
  listChanges: vi.fn(),
  getChange: vi.fn(),
  createChange: vi.fn(),
  updateChange: vi.fn(),
  deleteChange: vi.fn(),
  analyzeChange: vi.fn(),
  getReadiness: vi.fn(),
  approveChange: vi.fn(),
  listChecks: vi.fn(),
  createCheck: vi.fn(),
  updateCheck: vi.fn(),
  deleteCheck: vi.fn(),
}));

const sampleServices = [
  { _id: 's1', name: 'Auth API', type: 'backend', criticality: 'critical', description: 'Auth' },
  {
    _id: 's2',
    name: 'User Database',
    type: 'database',
    criticality: 'critical',
    description: 'DB',
  },
  {
    _id: 's3',
    name: 'Candidate Portal',
    type: 'frontend',
    criticality: 'high',
    description: 'Web',
  },
];

const sampleDeps = [
  { _id: 'd1', sourceServiceId: 's1', targetServiceId: 's2', type: 'data' },
  { _id: 'd2', sourceServiceId: 's3', targetServiceId: 's1', type: 'API' },
];

function renderWithRoute(path, element, routePath) {
  return render(
    <ToastProvider>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path={routePath} element={element} />
        </Routes>
      </MemoryRouter>
    </ToastProvider>
  );
}

describe('Phase 5 core pages and workflow components', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    servicesApi.listServices.mockResolvedValue(sampleServices);
    dependenciesApi.listDependencies.mockResolvedValue(sampleDeps);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('keeps service rows visible during a debounced search until results arrive', async () => {
    renderWithRoute(
      '/projects/p1/services',
      <ServiceCatalogPage />,
      '/projects/:projectId/services'
    );
    await screen.findByText('Auth API');
    let finishSearch;
    const pending = new Promise((resolve) => {
      finishSearch = resolve;
    });
    servicesApi.listServices.mockReturnValueOnce(pending);
    vi.useFakeTimers();
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'Portal' } });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(299);
    });
    expect(servicesApi.listServices).toHaveBeenCalledTimes(1);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(1);
    });
    expect(servicesApi.listServices.mock.calls[1][1]).toEqual({ search: 'Portal' });
    expect(screen.getByText('Auth API')).toBeInTheDocument();
    await act(async () => {
      finishSearch([sampleServices[2]]);
    });
    expect(screen.queryByText('Auth API')).not.toBeInTheDocument();
    expect(screen.getByText('Candidate Portal')).toBeInTheDocument();
  });

  it('drops outdated readiness after a failed refetch and retries on the next search', async () => {
    const row = {
      _id: 'c1',
      title: 'Alpha',
      changeType: 'bug_fix',
      status: 'in_review',
      priority: 'high',
      targetServiceId: sampleServices[0],
      updatedAt: '2026-12-23T09:00:00Z',
    };
    changeRequestsApi.listChanges
      .mockResolvedValueOnce([row])
      .mockResolvedValue([{ ...row, updatedAt: '2026-12-23T10:00:00Z' }]);
    changeRequestsApi.getReadiness
      .mockResolvedValueOnce({ percentage: 100, totalRequired: 1 })
      .mockRejectedValueOnce(new Error('Unavailable'))
      .mockResolvedValue({ percentage: 50, totalRequired: 2 });
    renderWithRoute('/projects/p1/changes', <ChangeRequestsPage />, '/projects/:projectId/changes');
    await screen.findByText('100%');
    vi.useFakeTimers();
    const search = screen.getByLabelText(/search change requests/i);
    fireEvent.change(search, { target: { value: 'a' } });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(300);
    });
    expect(changeRequestsApi.getReadiness).toHaveBeenCalledTimes(2);
    expect(screen.queryByText('100%')).not.toBeInTheDocument();
    fireEvent.change(search, { target: { value: 'al' } });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(300);
    });
    expect(screen.getByText('50%')).toBeInTheDocument();
  });

  it('validates service creation form and handles API errors', async () => {
    servicesApi.createService.mockRejectedValue({
      response: {
        data: { error: { message: 'A resource with the same unique value already exists.' } },
      },
    });

    renderWithRoute(
      '/projects/p1/services',
      <ServiceCatalogPage />,
      '/projects/:projectId/services'
    );

    await waitFor(() => {
      expect(screen.getByText('Auth API')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: /add service/i }));
    const dialogButtons = screen.getAllByRole('button', { name: /add service/i });
    fireEvent.click(dialogButtons[dialogButtons.length - 1]);

    expect(screen.getByText('Service name is required.')).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(/service name/i), { target: { value: 'Auth API' } });
    fireEvent.click(dialogButtons[dialogButtons.length - 1]);

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent(/already exists/i);
    });
  });

  it('prevents self-dependency selection in DependencyGraphPage', async () => {
    renderWithRoute(
      '/projects/p1/dependencies',
      <DependencyGraphPage />,
      '/projects/:projectId/dependencies'
    );

    await waitFor(() => {
      expect(screen.getByLabelText(/source \(dependent\)/i)).toBeInTheDocument();
    });

    fireEvent.change(screen.getByLabelText(/source \(dependent\)/i), { target: { value: 's1' } });
    fireEvent.change(screen.getByLabelText(/target \(depends on\)/i), { target: { value: 's1' } });
    fireEvent.click(screen.getByRole('button', { name: /add dependency/i }));

    expect(screen.getByRole('alert')).toHaveTextContent('A service cannot depend on itself.');
    expect(dependenciesApi.createDependency).not.toHaveBeenCalled();
  });

  it('validates change request creation form fields', async () => {
    changeRequestsApi.listChanges.mockResolvedValue([]);

    renderWithRoute('/projects/p1/changes', <ChangeRequestsPage />, '/projects/:projectId/changes');

    await waitFor(() => {
      expect(screen.getAllByRole('button', { name: /new change request/i }).length).toBeGreaterThan(
        0
      );
    });

    fireEvent.click(screen.getAllByRole('button', { name: /new change request/i })[0]);
    fireEvent.click(screen.getByRole('button', { name: /create draft/i }));

    expect(screen.getByText('Title must be at least 3 characters long.')).toBeInTheDocument();
    expect(screen.getByText('Description must be at least 3 characters long.')).toBeInTheDocument();
    expect(changeRequestsApi.createChange).not.toHaveBeenCalled();
  });

  it('renders impact summary, stale warning, disabled approval, and requires verification notes', async () => {
    changeRequestsApi.getChange.mockResolvedValue({
      _id: 'c1',
      projectId: 'p1',
      targetServiceId: {
        _id: 's2',
        name: 'User Database',
        type: 'database',
        criticality: 'critical',
      },
      title: 'Add recovery field',
      description: 'Adds optional recovery metadata.',
      changeType: 'database_schema_change',
      priority: 'high',
      status: 'in_review',
      analysisStale: true,
      currentGraphRevision: 3,
      createdAt: '2026-12-23T09:00:00.000Z',
      updatedAt: '2026-12-23T09:10:00.000Z',
      impactSnapshot: {
        analyzedAt: '2026-12-23T09:05:00.000Z',
        graphRevision: 2,
        hasCycle: false,
        impactedServices: [
          { serviceId: 's1', impactLevel: 'direct', depth: 1, dependencyPath: ['s1', 's2'] },
          {
            serviceId: 's3',
            impactLevel: 'indirect',
            depth: 2,
            dependencyPath: ['s3', 's1', 's2'],
          },
        ],
      },
      validationChecks: [
        {
          _id: 'chk1',
          serviceId: 's2',
          title: 'Verify schema consistency and data integrity (User Database)',
          expectedResult: 'Constraints intact.',
          actualResult: '',
          required: true,
          source: 'generated',
          status: 'pending',
        },
      ],
      activityHistory: [
        {
          _id: 'ev1',
          action: 'change_request_created',
          description: 'Draft created.',
          timestamp: '2026-12-23T09:00:00.000Z',
        },
      ],
    });
    changeRequestsApi.getReadiness.mockResolvedValue({
      status: 'in_review',
      percentage: 0,
      totalChecks: 1,
      totalRequired: 1,
      optionalChecks: 0,
      passedRequired: 0,
      failedRequired: 0,
      pendingRequired: 1,
      snapshotGraphRevision: 2,
      currentGraphRevision: 3,
      analysisStale: true,
      missingServiceCoverage: [{ serviceId: 's1', role: 'direct' }],
      gates: {
        impactAnalysisExists: true,
        analysisCurrent: false,
        hasRequiredChecks: true,
        targetServiceCovered: true,
        affectedServiceCoverageComplete: false,
        allRequiredChecksPassed: false,
      },
      readyForApproval: false,
      blockingReasons: ['Impact analysis snapshot is stale.'],
    });

    renderWithRoute(
      '/projects/p1/changes/c1',
      <ChangeRequestDetailsPage />,
      '/projects/:projectId/changes/:changeId'
    );

    await waitFor(() => {
      expect(screen.getByText('Add recovery field')).toBeInTheDocument();
    });

    expect(screen.getByText('Impact analysis is stale')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /approve change/i })).toBeDisabled();
    // Generated checks must not expose delete buttons.
    expect(screen.getByText('Protected')).toBeInTheDocument();

    // Passing without an actual result must show inline validation error.
    fireEvent.change(screen.getByLabelText(/^status$/i), { target: { value: 'passed' } });
    fireEvent.click(screen.getByRole('button', { name: /^save$/i }));
    expect(
      screen.getByText('Verification result or note is required when marking Passed or Failed.')
    ).toBeInTheDocument();
    expect(changeRequestsApi.updateCheck).not.toHaveBeenCalled();

    // Saving with an actual result calls the API.
    fireEvent.change(screen.getByLabelText(/actual result/i), {
      target: { value: 'Verified schema manually.' },
    });
    changeRequestsApi.updateCheck.mockResolvedValue({ status: 'passed' });
    fireEvent.click(screen.getByRole('button', { name: /^save$/i }));

    await waitFor(() => {
      expect(changeRequestsApi.updateCheck).toHaveBeenCalledWith('c1', 'chk1', {
        status: 'passed',
        actualResult: 'Verified schema manually.',
      });
    });
  });

  it('enables approval when backend reports readyForApproval and locks approved requests read-only', async () => {
    const readyChange = {
      _id: 'c2',
      projectId: 'p1',
      targetServiceId: {
        _id: 's2',
        name: 'User Database',
        type: 'database',
        criticality: 'critical',
      },
      title: 'Index optimization',
      description: 'Add compound index.',
      changeType: 'database_schema_change',
      priority: 'medium',
      status: 'in_review',
      analysisStale: false,
      currentGraphRevision: 2,
      createdAt: '2026-12-23T09:00:00.000Z',
      updatedAt: '2026-12-23T09:10:00.000Z',
      impactSnapshot: {
        analyzedAt: '2026-12-23T09:05:00.000Z',
        graphRevision: 2,
        hasCycle: false,
        impactedServices: [],
      },
      validationChecks: [
        {
          _id: 'chk2',
          serviceId: 's2',
          title: 'Verify schema consistency and data integrity (User Database)',
          expectedResult: 'OK',
          actualResult: 'Verified.',
          required: true,
          source: 'generated',
          status: 'passed',
        },
      ],
      activityHistory: [],
    };
    changeRequestsApi.getChange.mockResolvedValue(readyChange);
    changeRequestsApi.getReadiness.mockResolvedValue({
      status: 'in_review',
      percentage: 100,
      totalChecks: 1,
      totalRequired: 1,
      optionalChecks: 0,
      passedRequired: 1,
      failedRequired: 0,
      pendingRequired: 0,
      snapshotGraphRevision: 2,
      currentGraphRevision: 2,
      analysisStale: false,
      missingServiceCoverage: [],
      gates: {
        impactAnalysisExists: true,
        analysisCurrent: true,
        hasRequiredChecks: true,
        targetServiceCovered: true,
        affectedServiceCoverageComplete: true,
        allRequiredChecksPassed: true,
      },
      readyForApproval: true,
      blockingReasons: [],
    });

    const { unmount } = renderWithRoute(
      '/projects/p1/changes/c2',
      <ChangeRequestDetailsPage />,
      '/projects/:projectId/changes/:changeId'
    );

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /approve change/i })).toBeEnabled();
    });

    unmount();

    // Verify approved state is read-only.
    changeRequestsApi.getChange.mockResolvedValue({
      ...readyChange,
      status: 'approved',
      approvedAt: '2026-12-23T10:00:00.000Z',
    });
    changeRequestsApi.getReadiness.mockResolvedValue({
      status: 'approved',
      percentage: 100,
      totalChecks: 1,
      totalRequired: 1,
      optionalChecks: 0,
      passedRequired: 1,
      failedRequired: 0,
      pendingRequired: 0,
      snapshotGraphRevision: 2,
      currentGraphRevision: 2,
      analysisStale: false,
      missingServiceCoverage: [],
      gates: {
        impactAnalysisExists: true,
        analysisCurrent: true,
        hasRequiredChecks: true,
        targetServiceCovered: true,
        affectedServiceCoverageComplete: true,
        allRequiredChecksPassed: true,
      },
      readyForApproval: false,
      blockingReasons: [],
    });

    renderWithRoute(
      '/projects/p1/changes/c2',
      <ChangeRequestDetailsPage />,
      '/projects/:projectId/changes/:changeId'
    );

    await waitFor(() => {
      expect(screen.getByText(/Approved — Read-Only Audit Snapshot/i)).toBeInTheDocument();
    });
    expect(screen.queryByRole('button', { name: /approve change/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /reanalyze impact/i })).not.toBeInTheDocument();
  });

  it('blocks displaying a change request that belongs to a different project URL', async () => {
    changeRequestsApi.getChange.mockResolvedValue({
      _id: 'c-foreign',
      projectId: 'p-other',
      targetServiceId: {
        _id: 's2',
        name: 'User Database',
        type: 'database',
        criticality: 'critical',
      },
      title: 'Wrong Project Change',
      description: 'Should never render under p1.',
      changeType: 'bug_fix',
      priority: 'low',
      status: 'draft',
      impactSnapshot: null,
      validationChecks: [],
      activityHistory: [],
    });
    changeRequestsApi.getReadiness.mockResolvedValue({
      status: 'draft',
      percentage: 0,
      totalChecks: 0,
      totalRequired: 0,
      optionalChecks: 0,
      passedRequired: 0,
      failedRequired: 0,
      pendingRequired: 0,
      gates: {},
      readyForApproval: false,
      blockingReasons: [],
    });

    renderWithRoute(
      '/projects/p1/changes/c-foreign',
      <ChangeRequestDetailsPage />,
      '/projects/:projectId/changes/:changeId'
    );

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent(
        'This change request does not belong to the selected project.'
      );
    });
    expect(screen.queryByText('Wrong Project Change')).not.toBeInTheDocument();
  });

  it('refreshes silently after saving one check so unsaved edits in sibling rows survive', async () => {
    const initialChange = {
      _id: 'c-silent',
      projectId: 'p1',
      targetServiceId: {
        _id: 's2',
        name: 'User Database',
        type: 'database',
        criticality: 'critical',
      },
      title: 'Silent refresh check',
      description: 'Ensures sibling check inputs persist across saves.',
      changeType: 'database_schema_change',
      priority: 'high',
      status: 'in_review',
      analysisStale: false,
      currentGraphRevision: 2,
      createdAt: '2026-12-23T09:00:00.000Z',
      updatedAt: '2026-12-23T09:10:00.000Z',
      impactSnapshot: {
        analyzedAt: '2026-12-23T09:05:00.000Z',
        graphRevision: 2,
        hasCycle: false,
        impactedServices: [
          { serviceId: 's1', impactLevel: 'direct', depth: 1, dependencyPath: ['s1', 's2'] },
        ],
      },
      validationChecks: [
        {
          _id: 'chk-a',
          serviceId: 's2',
          title: 'First check',
          expectedResult: 'DB OK',
          actualResult: '',
          required: true,
          source: 'generated',
          status: 'pending',
        },
        {
          _id: 'chk-b',
          serviceId: 's1',
          title: 'Second check',
          expectedResult: 'API OK',
          actualResult: '',
          required: true,
          source: 'generated',
          status: 'pending',
        },
      ],
      activityHistory: [],
    };
    const updatedChange = {
      ...initialChange,
      validationChecks: [
        {
          ...initialChange.validationChecks[0],
          status: 'passed',
          actualResult: 'First passed note',
        },
        initialChange.validationChecks[1],
      ],
    };

    changeRequestsApi.getChange
      .mockResolvedValueOnce(initialChange)
      .mockResolvedValueOnce(updatedChange);
    changeRequestsApi.getReadiness.mockResolvedValue({
      status: 'in_review',
      percentage: 0,
      totalChecks: 2,
      totalRequired: 2,
      optionalChecks: 0,
      passedRequired: 0,
      failedRequired: 0,
      pendingRequired: 2,
      snapshotGraphRevision: 2,
      currentGraphRevision: 2,
      analysisStale: false,
      missingServiceCoverage: [],
      gates: {},
      readyForApproval: false,
      blockingReasons: [],
    });
    changeRequestsApi.updateCheck.mockResolvedValue({ status: 'passed' });

    renderWithRoute(
      '/projects/p1/changes/c-silent',
      <ChangeRequestDetailsPage />,
      '/projects/:projectId/changes/:changeId'
    );

    await waitFor(() => {
      expect(screen.getByText('First check')).toBeInTheDocument();
    });

    const actualInputs = screen.getAllByPlaceholderText(/Record manual verification outcome/i);
    const statusSelects = screen.getAllByLabelText(/^status$/i);
    const saveButtons = screen.getAllByRole('button', { name: /^save$/i });

    // Type an unsaved note into the second check BEFORE saving the first check.
    fireEvent.change(actualInputs[1], { target: { value: 'Unsaved sibling draft' } });

    fireEvent.change(statusSelects[0], { target: { value: 'passed' } });
    fireEvent.change(actualInputs[0], { target: { value: 'First passed note' } });
    fireEvent.click(saveButtons[0]);

    await waitFor(() => {
      expect(changeRequestsApi.updateCheck).toHaveBeenCalledWith('c-silent', 'chk-a', {
        status: 'passed',
        actualResult: 'First passed note',
      });
    });

    await waitFor(() => {
      expect(screen.getByDisplayValue('Unsaved sibling draft')).toBeInTheDocument();
    });
    expect(screen.queryByText('Loading change request details...')).not.toBeInTheDocument();
  });

  it('ignores stale silent refresh responses after navigating to another change', async () => {
    const changeA = {
      _id: 'c-a',
      projectId: 'p1',
      targetServiceId: {
        _id: 's2',
        name: 'User Database',
        type: 'database',
        criticality: 'critical',
      },
      title: 'Change Alpha Title',
      description: 'First change request under test.',
      changeType: 'api_modification',
      priority: 'medium',
      status: 'draft',
      analysisStale: false,
      currentGraphRevision: 2,
      createdAt: '2026-12-23T09:00:00.000Z',
      updatedAt: '2026-12-23T09:10:00.000Z',
      impactSnapshot: null,
      validationChecks: [],
      activityHistory: [],
    };
    const changeB = {
      ...changeA,
      _id: 'c-b',
      title: 'Change Bravo Title',
      description: 'Second change request under test.',
    };

    const readiness = {
      status: 'draft',
      percentage: 0,
      totalChecks: 0,
      totalRequired: 0,
      optionalChecks: 0,
      passedRequired: 0,
      failedRequired: 0,
      pendingRequired: 0,
      gates: {},
      readyForApproval: false,
      blockingReasons: [],
      analysisStale: false,
      missingServiceCoverage: [],
    };

    let resolveStaleRefresh;
    const staleRefreshPromise = new Promise((resolve) => {
      resolveStaleRefresh = resolve;
    });
    let changeAFetchCount = 0;

    changeRequestsApi.getChange.mockImplementation((id) => {
      if (id === 'c-a') {
        changeAFetchCount += 1;
        if (changeAFetchCount === 1) {
          return Promise.resolve(changeA);
        }
        return staleRefreshPromise;
      }
      return Promise.resolve(changeB);
    });
    changeRequestsApi.getReadiness.mockResolvedValue(readiness);
    changeRequestsApi.analyzeChange.mockResolvedValue({
      directCount: 0,
      indirectCount: 0,
    });

    render(
      <ToastProvider>
        <MemoryRouter initialEntries={['/projects/p1/changes/c-a']}>
          <Link to="/projects/p1/changes/c-b">Go to Bravo</Link>
          <Routes>
            <Route
              path="/projects/:projectId/changes/:changeId"
              element={<ChangeRequestDetailsPage />}
            />
          </Routes>
        </MemoryRouter>
      </ToastProvider>
    );

    await waitFor(() => {
      expect(screen.getByText('Change Alpha Title')).toBeInTheDocument();
    });

    fireEvent.click(screen.getAllByRole('button', { name: /run impact analysis/i })[0]);

    await waitFor(() => {
      expect(changeRequestsApi.analyzeChange).toHaveBeenCalledWith('c-a');
    });

    fireEvent.click(screen.getByRole('link', { name: 'Go to Bravo' }));

    await waitFor(() => {
      expect(screen.getByText('Change Bravo Title')).toBeInTheDocument();
    });

    resolveStaleRefresh(changeA);

    await waitFor(() => {
      expect(screen.getByText('Change Bravo Title')).toBeInTheDocument();
    });
    expect(screen.queryByText('Change Alpha Title')).not.toBeInTheDocument();
  });

  it('debounces change-request search, keeps rows visible, and skips redundant readiness fetches', async () => {
    const listedChanges = [
      {
        _id: 'c1',
        title: 'Alpha Change',
        targetServiceId: { name: 'Auth API' },
        changeType: 'api_modification',
        priority: 'medium',
        status: 'draft',
        updatedAt: '2026-12-23T09:00:00.000Z',
      },
      {
        _id: 'c2',
        title: 'Beta Change',
        targetServiceId: { name: 'User Database' },
        changeType: 'bug_fix',
        priority: 'low',
        status: 'in_review',
        updatedAt: '2026-12-23T09:05:00.000Z',
      },
    ];

    changeRequestsApi.listChanges.mockResolvedValue(listedChanges);
    changeRequestsApi.getReadiness.mockResolvedValue({
      percentage: 0,
      totalRequired: 0,
      passedRequired: 0,
      failedRequired: 0,
      readyForApproval: false,
    });

    renderWithRoute('/projects/p1/changes', <ChangeRequestsPage />, '/projects/:projectId/changes');

    await waitFor(() => {
      expect(screen.getByText('Alpha Change')).toBeInTheDocument();
    });

    const listCallsAfterMount = changeRequestsApi.listChanges.mock.calls.length;
    const readinessCallsAfterMount = changeRequestsApi.getReadiness.mock.calls.length;
    expect(readinessCallsAfterMount).toBe(2);

    vi.useFakeTimers();
    const searchInput = screen.getByLabelText(/search change requests/i);
    fireEvent.change(searchInput, { target: { value: 'a' } });
    fireEvent.change(searchInput, { target: { value: 'al' } });
    fireEvent.change(searchInput, { target: { value: 'alp' } });

    expect(changeRequestsApi.listChanges.mock.calls.length).toBe(listCallsAfterMount);
    expect(screen.getByText('Alpha Change')).toBeInTheDocument();
    expect(screen.queryByText('Loading change requests...')).not.toBeInTheDocument();

    await act(async () => {
      await vi.advanceTimersByTimeAsync(299);
    });
    expect(changeRequestsApi.listChanges.mock.calls.length).toBe(listCallsAfterMount);

    await act(async () => {
      await vi.advanceTimersByTimeAsync(1);
    });
    vi.useRealTimers();

    await waitFor(() => {
      expect(changeRequestsApi.listChanges.mock.calls.length).toBeGreaterThan(listCallsAfterMount);
    });

    const lastListCall = changeRequestsApi.listChanges.mock.calls.at(-1);
    expect(lastListCall[1]).toMatchObject({ search: 'alp' });
    expect(changeRequestsApi.getReadiness.mock.calls.length).toBe(readinessCallsAfterMount);
    expect(screen.queryByText('Loading change requests...')).not.toBeInTheDocument();
  });

  it('invalidates cached readiness when a row with the same ID changes while reusing unchanged rows', async () => {
    const initialRows = [
      {
        _id: 'c1',
        title: 'Unchanged Change',
        targetServiceId: { name: 'Auth API' },
        changeType: 'api_modification',
        priority: 'medium',
        status: 'in_review',
        analysisStale: false,
        impactSnapshot: { graphRevision: 2 },
        updatedAt: '2026-12-23T09:00:00.000Z',
      },
      {
        _id: 'c2',
        title: 'Updated Change',
        targetServiceId: { name: 'User Database' },
        changeType: 'database_schema_change',
        priority: 'high',
        status: 'in_review',
        analysisStale: false,
        impactSnapshot: { graphRevision: 2 },
        updatedAt: '2026-12-23T09:05:00.000Z',
      },
    ];
    const reloadedRows = [
      initialRows[0],
      {
        ...initialRows[1],
        updatedAt: '2026-12-23T09:15:00.000Z',
      },
    ];

    changeRequestsApi.listChanges
      .mockResolvedValueOnce(initialRows)
      .mockResolvedValueOnce(reloadedRows);

    changeRequestsApi.getReadiness.mockImplementation((id) => {
      if (id === 'c1') {
        return Promise.resolve({
          percentage: 25,
          totalRequired: 4,
          passedRequired: 1,
          failedRequired: 0,
          readyForApproval: false,
        });
      }
      const c2CallCount = changeRequestsApi.getReadiness.mock.calls.filter(
        ([callId]) => callId === 'c2'
      ).length;
      return Promise.resolve({
        percentage: c2CallCount === 1 ? 50 : 100,
        totalRequired: 2,
        passedRequired: c2CallCount === 1 ? 1 : 2,
        failedRequired: 0,
        readyForApproval: c2CallCount > 1,
      });
    });

    renderWithRoute('/projects/p1/changes', <ChangeRequestsPage />, '/projects/:projectId/changes');

    await waitFor(() => {
      expect(screen.getByText('25%')).toBeInTheDocument();
      expect(screen.getByText('50%')).toBeInTheDocument();
    });
    expect(changeRequestsApi.getReadiness).toHaveBeenCalledTimes(2);

    // Trigger a soft filter reload returning same IDs, with only c2 having a newer updatedAt.
    fireEvent.change(screen.getByLabelText(/filter by status/i), {
      target: { value: 'in_review' },
    });

    await waitFor(() => {
      expect(screen.getByText('100%')).toBeInTheDocument();
    });

    // c1 stayed unchanged (reused cache, still 1 call), while c2 invalidated and refetched (2 calls).
    expect(screen.getByText('25%')).toBeInTheDocument();
    expect(screen.queryByText('50%')).not.toBeInTheDocument();
    expect(
      changeRequestsApi.getReadiness.mock.calls.filter(([callId]) => callId === 'c1')
    ).toHaveLength(1);
    expect(
      changeRequestsApi.getReadiness.mock.calls.filter(([callId]) => callId === 'c2')
    ).toHaveLength(2);
  });

  it('syncs saved and untouched rows from server refresh while preserving dirty sibling drafts', async () => {
    const initialChange = {
      _id: 'c-sync',
      projectId: 'p1',
      targetServiceId: {
        _id: 's2',
        name: 'User Database',
        type: 'database',
        criticality: 'critical',
      },
      title: 'Checklist sync check',
      description: 'Verifies clean sync and dirty draft preservation.',
      changeType: 'database_schema_change',
      priority: 'high',
      status: 'in_review',
      analysisStale: false,
      currentGraphRevision: 2,
      createdAt: '2026-12-23T09:00:00.000Z',
      updatedAt: '2026-12-23T09:10:00.000Z',
      impactSnapshot: {
        analyzedAt: '2026-12-23T09:05:00.000Z',
        graphRevision: 2,
        hasCycle: false,
        impactedServices: [
          { serviceId: 's1', impactLevel: 'direct', depth: 1, dependencyPath: ['s1', 's2'] },
          {
            serviceId: 's3',
            impactLevel: 'indirect',
            depth: 2,
            dependencyPath: ['s3', 's1', 's2'],
          },
        ],
      },
      validationChecks: [
        {
          _id: 'chk-1',
          serviceId: 's2',
          title: 'Row to save',
          expectedResult: 'DB OK',
          actualResult: '',
          required: true,
          source: 'generated',
          status: 'pending',
          verifiedAt: null,
        },
        {
          _id: 'chk-2',
          serviceId: 's1',
          title: 'Dirty sibling row',
          expectedResult: 'API OK',
          actualResult: '',
          required: true,
          source: 'generated',
          status: 'pending',
          verifiedAt: null,
        },
        {
          _id: 'chk-3',
          serviceId: 's3',
          title: 'Untouched server-updated row',
          expectedResult: 'UI OK',
          actualResult: '',
          required: true,
          source: 'generated',
          status: 'pending',
          verifiedAt: null,
        },
      ],
      activityHistory: [],
    };

    const refreshedChange = {
      ...initialChange,
      updatedAt: '2026-12-23T09:12:00.000Z',
      validationChecks: [
        {
          ...initialChange.validationChecks[0],
          status: 'passed',
          actualResult: 'Saved check note',
          verifiedAt: '2026-12-23T09:12:00.000Z',
        },
        initialChange.validationChecks[1],
        {
          ...initialChange.validationChecks[2],
          status: 'failed',
          actualResult: 'Server updated failure',
          verifiedAt: '2026-12-23T09:11:00.000Z',
        },
      ],
    };

    changeRequestsApi.getChange
      .mockResolvedValueOnce(initialChange)
      .mockResolvedValueOnce(refreshedChange);
    changeRequestsApi.getReadiness
      .mockResolvedValueOnce({
        status: 'in_review',
        percentage: 0,
        totalChecks: 3,
        totalRequired: 3,
        optionalChecks: 0,
        passedRequired: 0,
        failedRequired: 0,
        pendingRequired: 3,
        snapshotGraphRevision: 2,
        currentGraphRevision: 2,
        analysisStale: false,
        missingServiceCoverage: [],
        gates: {},
        readyForApproval: false,
        blockingReasons: [],
      })
      .mockResolvedValueOnce({
        status: 'in_review',
        percentage: 33,
        totalChecks: 3,
        totalRequired: 3,
        optionalChecks: 0,
        passedRequired: 1,
        failedRequired: 1,
        pendingRequired: 1,
        snapshotGraphRevision: 2,
        currentGraphRevision: 2,
        analysisStale: false,
        missingServiceCoverage: [],
        gates: {},
        readyForApproval: false,
        blockingReasons: ['1 required validation check has failed.'],
      });
    changeRequestsApi.updateCheck.mockResolvedValue({ status: 'passed' });

    renderWithRoute(
      '/projects/p1/changes/c-sync',
      <ChangeRequestDetailsPage />,
      '/projects/:projectId/changes/:changeId'
    );

    await waitFor(() => {
      expect(screen.getByText('Row to save')).toBeInTheDocument();
    });

    const statusSelects = screen.getAllByLabelText(/^status$/i);
    const actualInputs = screen.getAllByPlaceholderText(/Record manual verification outcome/i);
    const saveButtons = screen.getAllByRole('button', { name: /^save$/i });

    // Edit row 2 locally without saving (dirty sibling).
    fireEvent.change(actualInputs[1], { target: { value: 'Unsaved sibling draft' } });

    // Edit and save row 1 (triggers completed silent refresh that also updates untouched row 3).
    fireEvent.change(statusSelects[0], { target: { value: 'passed' } });
    fireEvent.change(actualInputs[0], { target: { value: 'Saved check note' } });
    fireEvent.click(saveButtons[0]);

    // Wait for the refreshed readiness percentage to prove the refresh fully completed.
    await waitFor(() => {
      expect(screen.getByText('33%')).toBeInTheDocument();
    });

    // Row 1 synced cleanly and Save is disabled again.
    expect(statusSelects[0]).toHaveValue('passed');
    expect(actualInputs[0]).toHaveValue('Saved check note');
    expect(saveButtons[0]).toBeDisabled();

    // Row 2 (dirty sibling) preserved its unsaved local draft.
    expect(actualInputs[1]).toHaveValue('Unsaved sibling draft');
    expect(saveButtons[1]).toBeEnabled();

    // Row 3 (untouched row) adopted the new server status & actualResult cleanly.
    expect(statusSelects[2]).toHaveValue('failed');
    expect(actualInputs[2]).toHaveValue('Server updated failure');
    expect(saveButtons[2]).toBeDisabled();
  });
});
