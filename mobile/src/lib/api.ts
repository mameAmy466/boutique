import { API_URL } from './config';
import { getItem, setItem } from './storage';
import type { ApiErrorBody } from './types';

const TOKEN_KEY = 'myboutique_token';
let token: string | null = null;
let onUnauthorized: (() => void) | null = null;

export async function loadToken() {
  token = await getItem(TOKEN_KEY);
  return token;
}

export async function saveToken(value: string | null) {
  token = value;
  await setItem(TOKEN_KEY, value);
}

export function setUnauthorizedHandler(handler: (() => void) | null) {
  onUnauthorized = handler;
}

export class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
    public body: ApiErrorBody | null,
  ) {
    super(message);
  }
}

async function request<T>(method: string, path: string, data?: unknown): Promise<T> {
  const headers: Record<string, string> = { Accept: 'application/json' };
  if (data !== undefined) headers['Content-Type'] = 'application/json';
  if (token) headers.Authorization = `Bearer ${token}`;

  let response: Response;
  try {
    response = await fetch(`${API_URL}${path}`, {
      method,
      headers,
      body: data === undefined ? undefined : JSON.stringify(data),
    });
  } catch {
    throw new ApiError('Serveur injoignable. Vérifiez votre connexion internet.', 0, null);
  }

  if (response.status === 204) return undefined as T;
  const body = await response.json().catch(() => null);

  if (!response.ok) {
    if (response.status === 401 && token) onUnauthorized?.();
    throw new ApiError(errorMessage(body) ?? `Erreur ${response.status}`, response.status, body);
  }
  return body as T;
}

function errorMessage(body: ApiErrorBody | null): string | null {
  if (!body) return null;
  if (body.errors) {
    const first = Object.values(body.errors)[0];
    if (first?.[0]) return first[0];
  }
  return body.message ?? null;
}

export const api = {
  get: <T>(path: string) => request<T>('GET', path),
  post: <T>(path: string, data?: unknown) => request<T>('POST', path, data ?? {}),
  put: <T>(path: string, data?: unknown) => request<T>('PUT', path, data ?? {}),
};
