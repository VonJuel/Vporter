const TOKEN_KEY = 'sdesk_token';

export const tokenStorage = {
  get: () => localStorage.getItem(TOKEN_KEY),
  set: (token: string) => localStorage.setItem(TOKEN_KEY, token),
  clear: () => localStorage.removeItem(TOKEN_KEY),
};

export class ApiError extends Error {
  constructor(message: string, public status: number) { super(message); }
}

export async function api<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = tokenStorage.get();
  const response = await fetch(`/api${path}`, {
    ...options,
    headers: {
      ...(options.body ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...options.headers,
    },
  });
  if (response.status === 204) return undefined as T;
  const data = await response.json().catch(() => ({ error: 'Сервер вернул некорректный ответ' }));
  if (!response.ok) {
    if (response.status === 401 && token && !path.startsWith('/auth/login')) {
      tokenStorage.clear();
      window.dispatchEvent(new Event('auth:expired'));
    }
    throw new ApiError(data.error || `Ошибка ${response.status}`, response.status);
  }
  return data as T;
}

export const jsonBody = (method: string, data: unknown): RequestInit => ({
  method,
  body: JSON.stringify(data),
});
