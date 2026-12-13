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
  animalsTreated: number;
  registeredVillages: number;
  totalAnimals: number;
}

export interface MilkProductRecord {
  productId: string;
  productName: string;
  manufacturingDate?: string | null;
  expiryDate?: string | null;
  price?: number | null;
  imageUrl?: string;
  imageStorage?: ImageStorageMeta;
  createdAt?: string;
}

export interface FarmerRecord {
  farmerId: string;
  farmerName: string;
  phoneNumber: string;
  village: string;
  address?: string;
  imageUrl?: string;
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
  imageUrl?: string;
  registrationDate?: string;
}

export interface MedicineRecord {
  medicineId: string;
  medicineName: string;
  brandName: string;
  expiryDate?: string | null;
  manufacturingDate?: string | null;
  cost?: number | null;
  orderNumber: string;
  description?: string;
  medicineType?: string;
  imageUrl?: string;
  imageStorage?: ImageStorageMeta;
  createdAt?: string;
}

export interface FeedProductRecord {
  productId: string;
  productName: string;
  productBrand: string;
  numberOfCages?: number | null;
  numberOfKgs?: number | null;
  price?: number | null;
  weight?: string;
  manufacturingDate?: string | null;
  expiryDate?: string | null;
  productType?: string;
  description?: string;
  imageUrl?: string;
  imageStorage?: ImageStorageMeta;
  createdAt?: string;
}

export interface ImageStorageMeta {
  provider: string;
  publicId: string;
}

export interface UploadedImageResult {
  filename: string;
  imageUrl: string;
  storageProvider: string;
  storagePublicId: string;
  mimetype: string;
  size: number;
}

export type UpdateCategory = 'milk_product' | 'farmer' | 'animal' | 'medicine' | 'feed_product';

export interface PendingUpdateRecord {
  updateId: string;
  category: UpdateCategory;
  generatedId: string;
  payload: Record<string, unknown>;
  imageUrl?: string;
  imageStorage?: ImageStorageMeta;
  status: 'pending' | 'processing' | 'approved' | 'cancelled';
  source: string;
  createdAt?: string;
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
  private readonly uploadTimeoutMs: number;

  constructor(
    baseUrl: string = env.backendApiUrl,
    options?: {
      uploadTimeoutMs?: number;
    }
  ) {
    this.baseUrl = baseUrl.replace(/\/+$/, '');
    this.uploadTimeoutMs = options?.uploadTimeoutMs ?? 15000;
    this.http = axios.create({
      baseURL: this.baseUrl,
      timeout: 15000,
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

  async uploadImage(
    buffer: Buffer,
    filename: string,
    mimeType: string,
    timeoutMs: number = this.uploadTimeoutMs
  ): Promise<UploadedImageResult> {
    const formData = new FormData();
    const bytes = new Uint8Array(buffer);
    const blob = new Blob([bytes], { type: mimeType });
    formData.append('image', blob, filename);

    let response: Response;
    try {
      response = await fetch(`${this.baseUrl}/uploads`, {
        method: 'POST',
        body: formData,
        signal: AbortSignal.timeout(timeoutMs),
      });
    } catch (error) {
      if (
        error instanceof Error &&
        (error.name === 'TimeoutError' || error.name === 'AbortError')
      ) {
        throw new Error(`Backend image upload timed out after ${timeoutMs}ms`);
      }
      throw error;
    }

    const parsed = (await response.json().catch(() => ({}))) as {
      message?: string;
      data?: UploadedImageResult;
    };

    if (!response.ok || !parsed.data?.imageUrl) {
      throw new Error(parsed.message || `Backend image upload failed with status ${response.status}`);
    }

    return parsed.data;
  }

  async createPendingUpdate(
    category: UpdateCategory,
    payload: Record<string, unknown>,
    imageMeta?: { imageUrl?: string; imageStorage?: ImageStorageMeta }
  ): Promise<ApiResponse<PendingUpdateRecord>> {
    const response = await this.http.post<ApiResponse<PendingUpdateRecord>>('/updates', {
      category,
      payload,
      ...(imageMeta?.imageUrl ? { imageUrl: imageMeta.imageUrl } : {}),
      ...(imageMeta?.imageStorage ? { imageStorage: imageMeta.imageStorage } : {}),
      source: 'mcp',
    });
    return response.data;
  }

  // Milk Products
  async listMilkProducts(search?: string): Promise<ApiResponse<MilkProductRecord[]>> {
    const response = await this.http.get<ApiResponse<MilkProductRecord[]>>('/milk-products', {
      params: search ? { search } : undefined,
    });
    return response.data;
  }

  async updateMilkProduct(
    productId: string,
    payload: Record<string, unknown>
  ): Promise<ApiResponse<MilkProductRecord>> {
    const response = await this.http.put<ApiResponse<MilkProductRecord>>(
      `/milk-products/${encodeURIComponent(productId)}`,
      payload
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

  // Medicines
  async listMedicines(search?: string): Promise<ApiResponse<MedicineRecord[]>> {
    const response = await this.http.get<ApiResponse<MedicineRecord[]>>('/medicines', {
      params: search ? { search } : undefined,
    });
    return response.data;
  }

  async updateMedicine(
    medicineId: string,
    payload: Record<string, unknown>
  ): Promise<ApiResponse<MedicineRecord>> {
    const response = await this.http.put<ApiResponse<MedicineRecord>>(
      `/medicines/${encodeURIComponent(medicineId)}`,
      payload
    );
    return response.data;
  }

  // Feed & Products
  async listFeedProducts(search?: string): Promise<ApiResponse<FeedProductRecord[]>> {
    const response = await this.http.get<ApiResponse<FeedProductRecord[]>>('/feed-products', {
      params: search ? { search } : undefined,
    });
    return response.data;
  }

  async updateFeedProduct(
    productId: string,
    payload: Record<string, unknown>
  ): Promise<ApiResponse<FeedProductRecord>> {
    const response = await this.http.put<ApiResponse<FeedProductRecord>>(
      `/feed-products/${encodeURIComponent(productId)}`,
      payload
    );
    return response.data;
  }

  getHttpClient(): AxiosInstance {
    return this.http;
  }
}

export const backendClient = new BackendClient();
