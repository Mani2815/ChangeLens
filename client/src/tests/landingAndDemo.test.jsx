import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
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

describe('Landing Page and /demo redirect', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders redesigned landing page at / with workflow and preview tabs', () => {
    window.history.pushState({}, '', '/');

    render(<App />);

    expect(
      screen.getByRole('heading', { name: /know the impact before you ship\./i })
    ).toBeInTheDocument();
    expect(screen.getAllByRole('link', { name: /launch demo/i }).length).toBeGreaterThan(0);
    expect(screen.getByRole('link', { name: /view source code/i })).toHaveAttribute(
      'href',
      'https://github.com/Mani2815/ChangeLens'
    );
    expect(screen.getByRole('heading', { name: /analyze dependencies/i })).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: /validate affected services/i })
    ).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: /approve changes confidently/i })
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole('tab', { name: /validation checklist/i }));
    expect(
      screen.getByText(/verify schema migration and reservation lock constraints/i)
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole('tab', { name: /release readiness/i }));
    expect(screen.getByText(/0 \/ 4 required checks passed/i)).toBeInTheDocument();

    expect(projectsApi.listProjects).not.toHaveBeenCalled();
    expect(healthService.fetchHealthStatus).not.toHaveBeenCalled();
  });

  it('redirects /demo directly to the passwordless workspace when publicDemoMode=true', async () => {
    window.history.pushState({}, '', '/demo');
    healthService.fetchHealthStatus.mockResolvedValue({
      success: true,
      data: {
        application: 'ChangeLens',
        status: 'healthy',
        api: 'available',
        environment: 'production',
        database: 'connected',
        publicDemoMode: true,
        accessProtected: false,
        timestamp: '2026-12-24T09:00:00.000Z',
      },
    });
    projectsApi.listProjects.mockResolvedValue([]);

    render(<App />);

    await waitFor(() => {
      expect(screen.getByText('No projects yet')).toBeInTheDocument();
    });
    expect(window.location.pathname).toBe('/projects');
    expect(screen.queryByText('ChangeLens Demo Access')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^lock$/i })).not.toBeInTheDocument();
    expect(screen.getByText('Public demo workspace')).toBeInTheDocument();
  });
});
