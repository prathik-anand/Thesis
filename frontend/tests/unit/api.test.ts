import { describe, it, expect } from 'vitest';
import { http, HttpResponse } from 'msw';
import { server } from '../../src/mocks/server';
import {
  triggerAnalysis,
  getAnalysisResult,
  getUserHistory,
  getTickers,
  API_BASE_URL,
} from '../../src/api';
import { mockTickers, mockAnalysisCompleted, mockHistory } from '../../src/mocks/fixtures';

describe('API_BASE_URL', () => {
  it('is a non-empty string ending in /api/v1', () => {
    expect(typeof API_BASE_URL).toBe('string');
    expect(API_BASE_URL.length).toBeGreaterThan(0);
    expect(API_BASE_URL).toMatch(/\/api\/v1$/);
  });
});

describe('triggerAnalysis', () => {
  it('POSTs ticker and user_session_id, returns response data', async () => {
    const result = await triggerAnalysis('AAPL', 'user-123');
    expect(result).toEqual({ id: 'session-abc-123' });
  });

  it('throws on server error', async () => {
    server.use(
      http.post(`${API_BASE_URL}/analysis`, () =>
        HttpResponse.json({ detail: 'Internal Error' }, { status: 500 }),
      ),
    );
    await expect(triggerAnalysis('AAPL', 'user-123')).rejects.toThrow();
  });

  it('throws on network failure', async () => {
    server.use(
      http.post(`${API_BASE_URL}/analysis`, () => HttpResponse.error()),
    );
    await expect(triggerAnalysis('AAPL', 'user-123')).rejects.toThrow();
  });
});

describe('getAnalysisResult', () => {
  it('fetches analysis by id and returns data', async () => {
    const result = await getAnalysisResult('session-abc-123');
    expect(result.id).toBe('session-abc-123');
    expect(result.ticker).toBe(mockAnalysisCompleted.ticker);
    expect(result.status).toBe('completed');
  });

  it('throws on 404 response', async () => {
    server.use(
      http.get(`${API_BASE_URL}/analysis/:id`, () =>
        HttpResponse.json({ detail: 'Not found' }, { status: 404 }),
      ),
    );
    await expect(getAnalysisResult('nonexistent')).rejects.toThrow();
  });

  it('throws on network failure', async () => {
    server.use(
      http.get(`${API_BASE_URL}/analysis/:id`, () => HttpResponse.error()),
    );
    await expect(getAnalysisResult('session-abc-123')).rejects.toThrow();
  });
});

describe('getUserHistory', () => {
  it('fetches history for a user session and returns array', async () => {
    const result = await getUserHistory('user-123');
    expect(Array.isArray(result)).toBe(true);
    expect(result).toHaveLength(mockHistory.length);
    expect(result[0].ticker).toBe('AAPL');
  });

  it('returns empty array when user has no history', async () => {
    server.use(
      http.get(`${API_BASE_URL}/history/:userId`, () =>
        HttpResponse.json([]),
      ),
    );
    const result = await getUserHistory('new-user');
    expect(result).toEqual([]);
  });

  it('throws on server error', async () => {
    server.use(
      http.get(`${API_BASE_URL}/history/:userId`, () =>
        HttpResponse.json({ detail: 'Error' }, { status: 500 }),
      ),
    );
    await expect(getUserHistory('user-123')).rejects.toThrow();
  });
});

describe('getTickers', () => {
  it('fetches and returns tickers array', async () => {
    const result = await getTickers();
    expect(Array.isArray(result)).toBe(true);
    expect(result).toHaveLength(mockTickers.length);
    expect(result[0]).toMatchObject({ ticker: 'AAPL', company_name: 'Apple Inc.' });
  });

  it('throws on server error', async () => {
    server.use(
      http.get(`${API_BASE_URL}/tickers`, () =>
        HttpResponse.json({ detail: 'Error' }, { status: 500 }),
      ),
    );
    await expect(getTickers()).rejects.toThrow();
  });
});
