import axios, { type AxiosInstance } from 'axios';
import { env } from '../config/env.js';

export interface BackendHealthResponse {
  status: string;
  service: string;
  database?: {
    status: string;
    name: string;
  };
  timestamp?: string;
}

export interface DashboardStats {
  registeredFarmers: number;
  totalDoctors: number;
  animalsTreated: number;
  registeredVillages: number;
}

export interface DashboardStatsResponse {
  status: string;
  data: DashboardStats;
  timestamp?: string;
}

export class BackendClient {
  private readonly http: AxiosInstance;
  public readonly baseUrl: string;

  constructor(baseUrl: string = env.backendApiUrl) {
    this.baseUrl = baseUrl.replace(/\/+$/, '');
    this.http = axios.create({
      baseURL: this.baseUrl,
      timeout: 5000,
      headers: {
        'Content-Type': 'application/json',
      },
    });
  }

  async checkHealth(): Promise<{ reachable: boolean; data?: BackendHealthResponse; error?: string }> {
    try {
      const response = await this.http.get<BackendHealthResponse>('/health');
      return {
        reachable: true,
        data: response.data,
      };
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unknown error';
      return {
        reachable: false,
        error: message,
      };
    }
  }

  async getDashboardStats(): Promise<DashboardStats> {
    const response = await this.http.get<DashboardStatsResponse>('/dashboard/stats');
    return response.data.data;
  }

  getHttpClient(): AxiosInstance {
    return this.http;
  }
}

export const backendClient = new BackendClient();
