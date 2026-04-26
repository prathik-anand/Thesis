import '@testing-library/jest-dom';
import { beforeAll, afterEach, afterAll, vi } from 'vitest';
import axios from 'axios';
import { server } from './src/mocks/server';

// Force axios to use the fetch adapter so MSW can intercept requests in jsdom
axios.defaults.adapter = 'fetch';

// jsdom does not implement EventSource — provide a minimal stub
class EventSourceStub {
  url: string;
  onmessage: ((e: MessageEvent) => void) | null = null;
  onerror: ((e: Event) => void) | null = null;
  readyState = 0;
  constructor(url: string) { this.url = url; }
  close() { this.readyState = 2; }
  static readonly CONNECTING = 0;
  static readonly OPEN = 1;
  static readonly CLOSED = 2;
  addEventListener() {}
  removeEventListener() {}
  dispatchEvent() { return false; }
}
(globalThis as any).EventSource = EventSourceStub;

beforeAll(() => server.listen({ onUnhandledRequest: 'warn' }));
afterEach(() => server.resetHandlers());
afterAll(() => server.close());
