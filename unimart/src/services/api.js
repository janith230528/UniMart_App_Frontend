import { getToken } from './storage';
import { warmResponseImages } from './photoCache';

const DEFAULT_API_URL = 'https://unimart-backend-8ubb.onrender.com/api';

let customBaseUrl = null;

export function setCustomBaseUrl(url) {
  customBaseUrl = url;
}

export function getBaseUrl() {
  const url = customBaseUrl || process.env.EXPO_PUBLIC_API_URL?.trim();
  if (url) return url.replace(/\/+$/, '');

  // Local development requires an explicit host. Metro may use a tunnel.
  const ip = process.env.EXPO_PUBLIC_BACKEND_IP?.trim();
  return ip ? 'http://' + ip + ':5000/api' : DEFAULT_API_URL;
}

/**
 * Standard API Request wrapper with automatic token handling and error parsing
 * @param {string} endpoint - e.g. '/auth/login' or '/health'
 * @param {object} options - fetch options
 */
export async function apiRequest(endpoint, options = {}) {
  const baseUrl = getBaseUrl();
  const url = `${baseUrl}${endpoint.startsWith('/') ? endpoint : `/${endpoint}`}`;
  const { timeoutMs = 45000, ...requestOptions } = options;
  const isFormData =
    typeof FormData !== 'undefined' && requestOptions.body instanceof FormData;

  console.log(`[API] ${options.method || 'GET'} ${url}`);

  const headers = {
    ...(!isFormData && { 'Content-Type': 'application/json' }),
    ...(options.headers || {}),
  };

  // Attach JWT Bearer token if not already explicitly provided
  if (!headers.Authorization) {
    const token = await getToken();
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }
  }

  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

    const response = await fetch(url, {
      ...requestOptions,
      headers,
      signal: controller.signal,
    });

    clearTimeout(timeoutId);

    let data = null;
    const contentType = response.headers.get('content-type');
    if (contentType && contentType.includes('application/json')) {
      data = await response.json();
    } else {
      const text = await response.text();
      data = { message: text };
    }

    if (!response.ok) {
      const errorMessage =
        data?.message ||
        (data?.error ? (typeof data.error === 'string' ? data.error : JSON.stringify(data.error)) : null) ||
        `Request failed with status ${response.status}`;

      const error = new Error(errorMessage);
      error.status = response.status;
      error.data = data;
      throw error;
    }

    warmResponseImages(data);
    return data;
  } catch (error) {
    if (
      error.name === 'AbortError' ||
      error.message?.includes('canceled') ||
      error.message?.includes('cancelled')
    ) {
      const timeoutError = new Error(
        `Connection timed out reaching backend at ${baseUrl}. Ensure your backend server is running and reachable.`
      );
      timeoutError.status = 408;
      throw timeoutError;
    }

    // Network / connection refused errors
    if (
      error.message &&
      (error.message.includes('Network request failed') ||
        error.message.includes('fetch failed'))
    ) {
      const networkError = new Error(
        `Cannot connect to backend at ${baseUrl}. Ensure your backend server is running.`
      );
      networkError.status = 0;
      throw networkError;
    }

    throw error;
  }
}
