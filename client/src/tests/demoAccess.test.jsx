import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { App } from '../App.jsx';
import { clearDemoAccessKey, getDemoAccessKey } from '../services/apiClient.js';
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

describe('Restricted demo access gate', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    clearDemoAccessKey();
    window.history.pushState({}, '', '/projects');
  });

  it('requires a valid access key when backend reports accessProtected=true, unlocks on success, and locks again', async () => {
    healthService.fetchHealthStatus.mockResolvedValue({
      success: true,
      data: {
        application: 'ChangeLens',
        status: 'healthy',
        api: 'available',
        environment: 'production',
        database: 'connected',
        accessProtected: true,
        timestamp: '2026-12-24T06:00:00.000Z',
      },
    });

    render(<App />);

    await waitFor(() => {
      expect(screen.getByText('ChangeLens Demo Access')).toBeInTheDocument();
    });

    // Empty submission shows validation feedback without calling API.
    fireEvent.click(screen.getByRole('button', { name: /unlock workspace/i }));
    expect(screen.getByRole('alert')).toHaveTextContent(/enter the demo access key/i);
    expect(projectsApi.listProjects).not.toHaveBeenCalled();

    // Invalid key shows error and clears sessionStorage.
    projectsApi.listProjects.mockRejectedValueOnce({
      response: { status: 401, data: { error: { code: 'DEMO_ACCESS_REQUIRED' } } },
    });
    fireEvent.change(screen.getByLabelText(/access key/i, { selector: 'input' }), {
      target: { value: 'wrong-key' },
    });
    fireEvent.click(screen.getByRole('button', { name: /unlock workspace/i }));

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent(/invalid demo access key/i);
    });
    expect(getDemoAccessKey()).toBe('');

    // Valid key unlocks the workspace and stores the key in sessionStorage.
    projectsApi.listProjects.mockResolvedValue([]);
    fireEvent.change(screen.getByLabelText(/access key/i, { selector: 'input' }), {
      target: { value: 'valid-demo-passkey-12345' },
    });
    fireEvent.click(screen.getByRole('button', { name: /unlock workspace/i }));

    await waitFor(() => {
      expect(screen.getByText('No projects yet')).toBeInTheDocument();
    });
    expect(getDemoAccessKey()).toBe('valid-demo-passkey-12345');

    // Clicking Lock clears sessionStorage and returns to the gate.
    fireEvent.click(screen.getByRole('button', { name: /^lock$/i }));
    await waitFor(() => {
      expect(screen.getByText('ChangeLens Demo Access')).toBeInTheDocument();
    });
    expect(getDemoAccessKey()).toBe('');
  });

  it('supports show/hide password toggle, paste access key button, and Enter-key submission', async () => {
    healthService.fetchHealthStatus.mockResolvedValue({
      success: true,
      data: {
        application: 'ChangeLens',
        status: 'healthy',
        api: 'available',
        environment: 'production',
        database: 'connected',
        accessProtected: true,
        timestamp: '2026-12-24T06:00:00.000Z',
      },
    });
    projectsApi.listProjects.mockResolvedValue([]);

    const readTextMock = vi.fn().mockResolvedValue('pasted-demo-key-67890');
    Object.defineProperty(navigator, 'clipboard', {
      value: { readText: readTextMock },
      configurable: true,
    });

    render(<App />);

    await waitFor(() => {
      expect(screen.getByText('ChangeLens Demo Access')).toBeInTheDocument();
    });

    // Links to public landing and read-only demo are present
    expect(screen.getByRole('link', { name: /back to home/i })).toHaveAttribute('href', '/');
    expect(screen.getByRole('link', { name: /explore read-only demo/i })).toHaveAttribute(
      'href',
      '/demo'
    );

    const input = screen.getByLabelText(/access key/i, { selector: 'input' });
    expect(input).toHaveAttribute('type', 'password');

    // Show / hide toggle
    fireEvent.click(screen.getByRole('button', { name: /show access key/i }));
    expect(input).toHaveAttribute('type', 'text');
    fireEvent.click(screen.getByRole('button', { name: /hide access key/i }));
    expect(input).toHaveAttribute('type', 'password');

    // Paste Access Key populates input
    fireEvent.click(screen.getByRole('button', { name: /paste access key/i }));
    await waitFor(() => {
      expect(input).toHaveValue('pasted-demo-key-67890');
    });
    expect(screen.getByText(/access key pasted from clipboard/i)).toBeInTheDocument();

    // Enter-key submission unlocks workspace
    fireEvent.submit(input.closest('form'));
    await waitFor(() => {
      expect(screen.getByText('No projects yet')).toBeInTheDocument();
    });
    expect(getDemoAccessKey()).toBe('pasted-demo-key-67890');
  });
});
