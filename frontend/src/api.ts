import axios from 'axios';

export const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000/api/v1';

export interface VetoReason {
    metric: string;
    value: number;
    threshold: number;
    interpretation: string;
}

export interface AnalysisResult {
    id: string;
    ticker: string;
    status: 'processing' | 'completed' | 'failed' | 'vetoed';
    created_at: string;
    summary: string | null;
    report: any;
    logs: any[];
    pipeline_engine?: 'langgraph' | 'crewai';
    veto_reasons?: VetoReason[] | null;
}

const api = axios.create({
    baseURL: API_BASE_URL,
    headers: {
        'Content-Type': 'application/json',
    },
});

export const triggerAnalysis = async (ticker: string, userSessionId: string) => {
    const response = await api.post('/analysis', {
        ticker,
        user_session_id: userSessionId
    });
    return response.data;
};

export const getAnalysisResult = async (id: string) => {
    const response = await api.get(`/analysis/${id}`);
    return response.data;
};

export const getUserHistory = async (userSessionId: string) => {
    const response = await api.get(`/history/${userSessionId}`);
    return response.data;
};

export const getTickers = async () => {
    const response = await api.get('/tickers');
    return response.data;
}

export default api;
