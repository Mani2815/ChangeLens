import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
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

describe('Public Landing Page and Read-Only Demo Preview', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders landing page at / without calling protected APIs', () => {
    window.history.pushState({}, '', '/');

    render(<App />);

    expect(
      screen.getByRole('heading', {
        name: /map service dependencies\. verify changes before release\./i,
      })
    ).toBeInTheDocument();
    expect(screen.getAllByRole('link', { name: /explore demo/i }).length).toBeGreaterThan(0);
    expect(screen.getAllByRole('link', { name: /open workspace/i }).length).toBeGreaterThan(0);
    expect(screen.getAllByRole('link', { name: /github/i }).length).toBeGreaterThan(0);

    // Three-step workflow
    expect(screen.getByText(/01 · analyze/i)).toBeInTheDocument();
    expect(screen.getByText(/02 · validate/i)).toBeInTheDocument();
    expect(screen.getByText(/03 · approve/i)).toBeInTheDocument();

    // Preview tabs switch cleanly
    fireEvent.click(screen.getByRole('tab', { name: /validation checklist/i }));
    expect(screen.getByText(/generated manual validation checks/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('tab', { name: /release readiness/i }));
    expect(screen.getByText(/0 \/ 4 required checks passed/i)).toBeInTheDocument();

    // Public landing never hits protected workspace endpoints or health gate
    expect(projectsApi.listProjects).not.toHaveBeenCalled();
    expect(healthService.fetchHealthStatus).not.toHaveBeenCalled();
  });

  it('renders read-only /demo preview with scenario switching and local readiness simulation', () => {
    window.history.pushState({}, '', '/demo');

    render(<App />);

    expect(screen.getByRole('note')).toHaveTextContent(/synthetic demonstration data/i);
    expect(screen.getByRole('heading', { name: /shopflow/i })).toBeInTheDocument();
    expect(screen.getByText(/0 \/ 4 passed/i)).toBeInTheDocument();
    expect(screen.getByText('Blocked')).toBeInTheDocument();

    // Switch to TalentHub API contract scenario
    fireEvent.click(screen.getByRole('button', { name: /^talenthub$/i }));
    expect(screen.getByRole('heading', { name: /talenthub/i })).toBeInTheDocument();
    expect(screen.getByText(/0 \/ 3 passed/i)).toBeInTheDocument();

    // Simulate passing all 3 required checks locally (still read-only, zero API calls)
    const passButtons = screen.getAllByRole('button', { name: /^passed$/i });
    expect(passButtons).toHaveLength(3);
    for (const btn of passButtons) {
      fireEvent.click(btn);
    }
    expect(screen.getByText('100%')).toBeInTheDocument();
    expect(screen.getByText('Eligible')).toBeInTheDocument();

    // Reset clears local simulation back to 0%
    fireEvent.click(screen.getByRole('button', { name: /reset/i }));
    expect(screen.getByText('0%')).toBeInTheDocument();
    expect(screen.getByText('Blocked')).toBeInTheDocument();

    // Never leaks or triggers backend API requests
    expect(projectsApi.listProjects).not.toHaveBeenCalled();
  });
});
