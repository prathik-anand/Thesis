import { http, HttpResponse } from 'msw';
import { API_BASE_URL } from '../api';
import {
  mockTickers,
  mockAnalysisCompleted,
  mockHistory,
} from './fixtures';

export const handlers = [
  http.post(`${API_BASE_URL}/analysis`, () => {
    return HttpResponse.json({ id: 'session-abc-123' });
  }),

  http.get(`${API_BASE_URL}/analysis/:id`, ({ params }) => {
    return HttpResponse.json({ ...mockAnalysisCompleted, id: params.id as string });
  }),

  http.get(`${API_BASE_URL}/history/:userId`, () => {
    return HttpResponse.json(mockHistory);
  }),

  http.get(`${API_BASE_URL}/tickers`, () => {
    return HttpResponse.json(mockTickers);
  }),

  http.get(`${API_BASE_URL}/chat/sessions/:reportId`, () => {
    return HttpResponse.json([]);
  }),

  http.get(`${API_BASE_URL}/chat/history/:sessionId`, () => {
    return HttpResponse.json([]);
  }),

  http.post(`${API_BASE_URL}/chat/send`, () => {
    return new HttpResponse('data: {"type":"token","content":"Hello"}\n\n', {
      headers: { 'Content-Type': 'text/event-stream' },
    });
  }),
];
