import { auth } from './firebase';

async function getAuthHeaders(): Promise<Record<string, string>> {
  const user = auth.currentUser;
  if (!user) return {};
  const token = await user.getIdToken();
  return {
    Authorization: `Bearer ${token}`,
  };
}

export async function apiFetch<T>(
  url: string,
  options: RequestInit = {},
  requireAuthHeader = true
): Promise<T> {
  const authHeaders = requireAuthHeader ? await getAuthHeaders() : {};
  const headers: Record<string, string> = {
    ...(options.body ? { 'Content-Type': 'application/json' } : {}),
    ...authHeaders,
    ...(options.headers as Record<string, string> | undefined),
  };

  const response = await fetch(url, {
    ...options,
    headers,
  });

  const contentType = response.headers.get('content-type') || '';
  const data = contentType.includes('application/json') ? await response.json() : null;

  if (!response.ok) {
    const errMsg = data?.error || `요청 처리에 실패했습니다 (${response.status})`;
    const err = new Error(errMsg) as Error & { details?: unknown; status?: number };
    err.details = data;
    err.status = response.status;
    throw err;
  }

  return data as T;
}

export async function apiDownloadFile(url: string, fallbackFilename: string): Promise<void> {
  const authHeaders = await getAuthHeaders();
  const response = await fetch(url, {
    headers: authHeaders,
  });

  if (!response.ok) {
    let message = '파일 다운로드에 실패했습니다.';
    try {
      const json = await response.json();
      if (json?.error) message = json.error;
    } catch {
      // ignore non-json error
    }
    throw new Error(message);
  }

  const blob = await response.blob();
  const disposition = response.headers.get('content-disposition') || '';
  const match = disposition.match(/filename="?([^"]+)"?/i);
  const filename = match?.[1] || fallbackFilename;

  const objectUrl = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = objectUrl;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(objectUrl);
}
