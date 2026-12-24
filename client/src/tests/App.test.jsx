import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { App } from '../App.jsx';
import * as healthService from '../services/healthService.js';
import * as projectsApi from '../services/projectsApi.js';

vi.mock('../services/healthService.js', () => ({
  fetchHealthStatus: vi.fn(),
}));

vi.mock('../services/projectsApi.js', () => ({
  listProjects: vi.fn(),
  getProject: vi.fn(),
  createProject: vi.fn(),
  updateProject: vi.fn(),
  deleteProject: vi.fn(),
}));

describe('ChangeLens Phase 5 navigation and Projects page', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.history.pushState({}, '', '/projects');
    healthService.fetchHealthStatus.mockResolvedValue({
      success: true,
      data: {
        application: 'ChangeLens',
        status: 'healthy',
        api: 'available',
        environment: 'test',
        database: 'connected',
        timestamp: '2026-12-23T09:00:00.000Z',
      },
    });
  });

  it('renders application shell, health indicator, and empty projects state', async () => {
    projectsApi.listProjects.mockResolvedValue([]);

    render(<App />);

    await waitFor(() => {
      expect(screen.getByText('No projects yet')).toBeInTheDocument();
    });
    expect(screen.getAllByText('ChangeLens').length).toBeGreaterThan(0);
    expect(screen.getByRole('navigation')).toBeInTheDocument();
    expect(screen.getByText('DB Connected')).toBeInTheDocument();
  });

  it('shows API unreachable indicator when health check fails, allows retry recovery, and shows projects error', async () => {
    healthService.fetchHealthStatus
      .mockRejectedValueOnce({
        request: {},
        message: 'Network Error',
      })
      .mockResolvedValueOnce({
        success: true,
        data: {
          application: 'ChangeLens',
          status: 'healthy',
          api: 'available',
          environment: 'test',
          database: 'connected',
          timestamp: '2026-12-23T09:05:00.000Z',
        },
      });
    projectsApi.listProjects.mockRejectedValue({
      response: { data: { error: { message: 'Database unavailable.' } } },
    });

    render(<App />);

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /api unreachable/i })).toBeInTheDocument();
      expect(screen.getByRole('alert')).toHaveTextContent('Database unavailable.');
    });

    // Clicking the health pill retries the backend check and recovers cleanly.
    fireEvent.click(screen.getByRole('button', { name: /api unreachable/i }));
    await waitFor(() => {
      expect(screen.getByRole('button', { name: /db connected/i })).toBeInTheDocument();
    });
  });

  it('validates project creation form and submits valid payload', async () => {
    projectsApi.listProjects.mockResolvedValue([]);
    projectsApi.createProject.mockResolvedValue({
      _id: 'proj-1',
      name: 'TalentHub',
      description: 'Hiring platform',
      status: 'active',
      graphRevision: 0,
    });
    projectsApi.getProject.mockResolvedValue({
      _id: 'proj-1',
      name: 'TalentHub',
      counts: { services: 0, dependencies: 0, changeRequests: 0 },
    });

    render(<App />);

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /new project/i })).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: /new project/i }));
    const dialog = within(screen.getByRole('dialog'));
    fireEvent.click(dialog.getByRole('button', { name: /create project/i }));

    expect(dialog.getByText('Project name is required.')).toBeInTheDocument();
    expect(projectsApi.createProject).not.toHaveBeenCalled();

    fireEvent.change(dialog.getByLabelText(/project name/i), {
      target: { value: 'TalentHub' },
    });
    fireEvent.change(dialog.getByLabelText(/description/i), {
      target: { value: 'Hiring platform' },
    });
    fireEvent.click(dialog.getByRole('button', { name: /create project/i }));

    await waitFor(() => {
      expect(projectsApi.createProject).toHaveBeenCalledWith({
        name: 'TalentHub',
        description: 'Hiring platform',
        status: 'active',
      });
    });
  });

  it('renders a clear not-found page for unknown routes', async () => {
    window.history.pushState({}, '', '/does/not/exist');
    projectsApi.listProjects.mockResolvedValue([]);

    render(<App />);

    await waitFor(() => {
      expect(screen.getByText('Page not found')).toBeInTheDocument();
    });
  });
});
