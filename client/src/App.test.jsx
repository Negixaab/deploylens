import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import App from './App.jsx';
import * as apiModule from './services/api.js';

describe('App Phase 1 Skeleton', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('displays API health status when /api/health succeeds', async () => {
    vi.spyOn(apiModule, 'checkApiHealth').mockResolvedValue({
      success: true,
      data: {
        status: 'ok',
        service: 'deploylens-api',
        environment: 'test',
        timestamp: '2026-12-13T11:00:00.000Z',
      },
    });

    render(<App />);

    await waitFor(() => {
      expect(screen.getByText(/API Connected — Status: ok/i)).toBeInTheDocument();
    });
    expect(screen.getByText('deploylens-api')).toBeInTheDocument();
  });

  it('displays error message when /api/health fails', async () => {
    vi.spyOn(apiModule, 'checkApiHealth').mockRejectedValue(new Error('Network Error'));

    render(<App />);

    await waitFor(() => {
      expect(screen.getByText(/API Unreachable/i)).toBeInTheDocument();
    });
    expect(screen.getByText(/Network Error/i)).toBeInTheDocument();
  });
});
