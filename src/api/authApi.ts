import type { AuthUser } from '../types';
import { http } from './http';
import { setAuthToken } from './authToken';

export interface LoginResponse {
  token?: string;
  userId?: number;
  login?: string;
}

export interface LoginResult extends LoginResponse {
  user: AuthUser;
}

export async function loginRequest(login: string, password: string): Promise<LoginResult> {
  const response = await http.post<LoginResponse>('/api/auth/login', {
    login,
    passwordHash: password,
  });
  const data = response.data ?? {};
  // Токен нужен общему интерсептору (./http.ts), чтобы последующие запросы
  // уходили с заголовком Authorization.
  setAuthToken(data.token ?? null);
  return {
    ...data,
    user: { userId: data.userId ?? 0, login: data.login ?? login },
  };
}

export async function logoutRequest(): Promise<void> {
  try {
    await http.post('/api/auth/logout');
  } finally {
    // Локальный токен не должен переживать выход, даже если запрос упал.
    setAuthToken(null);
  }
}
