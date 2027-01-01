import api from './api';
import type { ApiResponse } from '../types/api';
import type { AuthUser } from '../context/AuthContext';

export interface LoginRequest {
  email: string;
  password: string;
}

export interface RegisterRequest {
  fullName: string;
  email: string;
  password: string;
  organizationName: string;
}

export interface AuthResponse {
  token: string;
  tokenType: string;
  expiresIn: number;
  user: AuthUser & { firstName: string; lastName: string };
}

export const authService = {
  async login(request: LoginRequest): Promise<AuthResponse> {
    const { data } = await api.post<ApiResponse<AuthResponse>>('/auth/login', request);
    return data.data;
  },

  async register(request: RegisterRequest): Promise<AuthResponse> {
    // Backend expects firstName + lastName separated
    const nameParts = request.fullName.trim().split(' ');
    const firstName = nameParts[0];
    const lastName = nameParts.slice(1).join(' ') || nameParts[0];

    const { data } = await api.post<ApiResponse<AuthResponse>>('/auth/register', {
      firstName,
      lastName,
      email: request.email,
      password: request.password,
      organizationName: request.organizationName,
    });
    return data.data;
  },

  async getMe(): Promise<AuthUser> {
    const { data } = await api.get<ApiResponse<AuthUser>>('/auth/me');
    return data.data;
  },
};
