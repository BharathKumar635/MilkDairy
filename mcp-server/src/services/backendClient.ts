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

export interface DoctorRecord {
  doctorId: string;
  doctorName: string;
  phoneNumber: string;
  professionalDetails?: string;
  registrationDate?: string;
}

export interface FarmerRecord {
  farmerId: string;
  farmerName: string;
  phoneNumber: string;
  village: string;
  address?: string;
  registrationDate?: string;
}

export interface AnimalRecord {
  animalId: string;
  animalType: 'Cow' | 'Buffalo';
  animalName?: string;
  breed?: string;
  age?: number;
  gender?: 'Female' | 'Male';
  farmerName: string;
  mobileNumber: string;
  village?: string;
  registrationDate?: string;
}

export interface ApiResponse<T> {
  status: string;
  message?: string;
  count?: number;
  data: T;
  timestamp?: string;
}

export function extractBackendErrorMessage(error: unknown): string {
  if (axios.isAxiosError(error)) {
    const data = error.response?.data as
      | { message?: string; details?: Array<{ field?: string; message?: string }> }
      | undefined;
    if (data?.message) {
      if (Array.isArray(data.details) && data.details.length > 0) {
        const detailText = data.details
          .map((d) => (d.field ? `${d.field}: ${d.message}` : d.message))
          .filter(Boolean)
          .join('; ');
        return `${data.message} (${detailText})`;
      }
      return data.message;
    }
    return error.message;
  }
  return error instanceof Error ? error.message : 'Unknown backend error';
}

export class BackendClient {
  private readonly http: AxiosInstance;
  public readonly baseUrl: string;

  constructor(baseUrl: string = env.backendApiUrl) {
    this.baseUrl = baseUrl.replace(/\/+$/, '');
    this.http = axios.create({
      baseURL: this.baseUrl,
      timeout: 8000,
      headers: {
        'Content-Type': 'application/json',
      },
    });
  }

  async checkHealth(): Promise<{ reachable: boolean; data?: BackendHealthResponse; error?: string }> {
    try {
      const response = await this.http.get<BackendHealthResponse>('/health');
      return { reachable: true, data: response.data };
    } catch (error) {
      return { reachable: false, error: extractBackendErrorMessage(error) };
    }
  }

  async getDashboardStats(): Promise<DashboardStats> {
    const response = await this.http.get<ApiResponse<DashboardStats>>('/dashboard/stats');
    return response.data.data;
  }

  // Doctors
  async createDoctor(payload: {
    doctorName: string;
    phoneNumber: string;
    professionalDetails?: string;
  }): Promise<ApiResponse<DoctorRecord>> {
    const response = await this.http.post<ApiResponse<DoctorRecord>>('/doctors', payload);
    return response.data;
  }

  async updateDoctor(
    doctorId: string,
    payload: {
      doctorName?: string;
      phoneNumber?: string;
      professionalDetails?: string;
    }
  ): Promise<ApiResponse<DoctorRecord>> {
    const response = await this.http.put<ApiResponse<DoctorRecord>>(
      `/doctors/${encodeURIComponent(doctorId)}`,
      payload
    );
    return response.data;
  }

  async deleteDoctor(doctorId: string): Promise<ApiResponse<DoctorRecord>> {
    const response = await this.http.delete<ApiResponse<DoctorRecord>>(
      `/doctors/${encodeURIComponent(doctorId)}`
    );
    return response.data;
  }

  // Farmers
  async listFarmers(village?: string): Promise<ApiResponse<FarmerRecord[]>> {
    const response = await this.http.get<ApiResponse<FarmerRecord[]>>('/farmers', {
      params: village ? { village } : undefined,
    });
    return response.data;
  }

  async createFarmer(payload: {
    farmerName: string;
    phoneNumber: string;
    village: string;
    address?: string;
  }): Promise<ApiResponse<FarmerRecord>> {
    const response = await this.http.post<ApiResponse<FarmerRecord>>('/farmers', payload);
    return response.data;
  }

  async updateFarmer(
    farmerId: string,
    payload: {
      farmerName?: string;
      phoneNumber?: string;
      village?: string;
      address?: string;
    }
  ): Promise<ApiResponse<FarmerRecord>> {
    const response = await this.http.put<ApiResponse<FarmerRecord>>(
      `/farmers/${encodeURIComponent(farmerId)}`,
      payload
    );
    return response.data;
  }

  async deleteFarmer(farmerId: string): Promise<ApiResponse<FarmerRecord>> {
    const response = await this.http.delete<ApiResponse<FarmerRecord>>(
      `/farmers/${encodeURIComponent(farmerId)}`
    );
    return response.data;
  }

  // Animals / Cows
  async createAnimal(payload: {
    farmerName: string;
    mobileNumber: string;
    animalType?: 'Cow' | 'Buffalo';
    animalName?: string;
    breed?: string;
    age?: number;
    gender?: 'Female' | 'Male';
    village?: string;
  }): Promise<ApiResponse<AnimalRecord>> {
    const response = await this.http.post<ApiResponse<AnimalRecord>>('/animals', payload);
    return response.data;
  }

  async updateAnimal(
    animalId: string,
    payload: {
      farmerName?: string;
      mobileNumber?: string;
      animalType?: 'Cow' | 'Buffalo';
      animalName?: string;
      breed?: string;
      age?: number;
      gender?: 'Female' | 'Male';
      village?: string;
    }
  ): Promise<ApiResponse<AnimalRecord>> {
    const response = await this.http.put<ApiResponse<AnimalRecord>>(
      `/animals/${encodeURIComponent(animalId)}`,
      payload
    );
    return response.data;
  }

  async deleteAnimal(animalId: string): Promise<ApiResponse<AnimalRecord>> {
    const response = await this.http.delete<ApiResponse<AnimalRecord>>(
      `/animals/${encodeURIComponent(animalId)}`
    );
    return response.data;
  }

  getHttpClient(): AxiosInstance {
    return this.http;
  }
}

export const backendClient = new BackendClient();
