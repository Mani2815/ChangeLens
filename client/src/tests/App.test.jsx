import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { App } from '../App.jsx';
import * as healthService from '../services/healthService.js';

vi.mock('../services/healthService.js', () => ({
  fetchHealthStatus: vi.fn(),
}));

describe('ChangeLens Phase 1 application shell', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.history.pushState({}, '', '/');
  });

  it('renders the application shell and loading state while checking backend health', () => {
    healthService.fetchHealthStatus.mockReturnValue(new Promise(() => {}));

    render(<App />);

    expect(screen.getAllByText('ChangeLens').length).toBeGreaterThan(0);
    expect(screen.getByRole('navigation')).toBeInTheDocument();
    expect(screen.getByText('Checking backend API health...')).toBeInTheDocument();
  });

  it('renders backend API and database readiness details on health-check success', async () => {
    healthService.fetchHealthStatus.mockResolvedValue({
      success: true,
      data: {
        application: 'ChangeLens',
        status: 'degraded',
        api: 'available',
        environment: 'development',
        database: 'not_configured',
        timestamp: '2026-12-22T12:00:00.000Z',
      },
    });

    render(<App />);

    await waitFor(() => {
      expect(screen.getByText('Available')).toBeInTheDocument();
    });
    expect(screen.getByText('Not configured')).toBeInTheDocument();
    expect(screen.getByText('development')).toBeInTheDocument();
    expect(screen.getByText('2026-12-22T12:00:00.000Z')).toBeInTheDocument();
  });

  it('renders a clear error state when the backend API cannot be reached', async () => {
    healthService.fetchHealthStatus.mockRejectedValue({
      request: {},
      message: 'Network Error',
    });

    render(<App />);

    await waitFor(() => {
      expect(screen.getByRole('alert')).toBeInTheDocument();
    });
    expect(screen.getByText('Backend unreachable')).toBeInTheDocument();
    expect(
      screen.getByText(
        'Unable to reach the backend API. Confirm the server is running on the configured URL.'
      )
    ).toBeInTheDocument();
  });
});
