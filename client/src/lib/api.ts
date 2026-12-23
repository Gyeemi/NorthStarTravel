export class ApiError extends Error {
  constructor(public status: number, message: string, public fieldErrors?: Record<string, string>) {
    super(message);
  }
}

let csrf: string | null = null;
export const setCsrf = (t: string | null) => (csrf = t);

async function ensureCsrf() {
  if (csrf) return csrf;
  const r = await fetch('/api/auth/csrf', { credentials: 'same-origin' });
  csrf = (await r.json()).csrfToken;
  return csrf!;
}

export async function api<T = any>(method: string, url: string, body?: unknown, opts: { retry?: boolean } = {}): Promise<T> {
  const headers: Record<string, string> = {};
  const isForm = body instanceof FormData;
  if (body !== undefined && !isForm) headers['Content-Type'] = 'application/json';
  if (method !== 'GET') headers['X-CSRF-Token'] = await ensureCsrf();
  let res: Response;
  try {
    res = await fetch(url, { method, headers, credentials: 'same-origin', body: body === undefined ? undefined : isForm ? (body as FormData) : JSON.stringify(body) });
  } catch {
    throw new ApiError(0, 'Cannot reach the server. Check your internet connection and try again.');
  }
  const text = await res.text();
  let data: any = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    /* non-JSON */
  }
  if (!res.ok) {
    if (res.status === 403 && /security token/i.test(data?.error ?? '') && opts.retry !== false) {
      csrf = null;
      return api(method, url, body, { retry: false });
    }
    if (res.status === 401 && url.startsWith('/api/admin')) window.dispatchEvent(new Event('nst:unauthorized'));
    throw new ApiError(res.status, data?.error ?? `Request failed (${res.status})`, data?.fieldErrors);
  }
  return data as T;
}

export const get = <T = any>(u: string) => api<T>('GET', u);
export const post = <T = any>(u: string, b?: unknown) => api<T>('POST', u, b ?? {});
export const put = <T = any>(u: string, b?: unknown) => api<T>('PUT', u, b ?? {});
export const patch = <T = any>(u: string, b?: unknown) => api<T>('PATCH', u, b ?? {});
export const del = <T = any>(u: string) => api<T>('DELETE', u);

export function qs(params: Record<string, string | number | boolean | null | undefined>) {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== null && v !== '') p.set(k, String(v));
  const s = p.toString();
  return s ? '?' + s : '';
}

/** Upload with progress events (fetch cannot report upload progress). */
export function uploadFiles(url: string, field: string, files: File[], onProgress: (pct: number) => void): Promise<any> {
  return new Promise(async (resolve, reject) => {
    const token = await ensureCsrf();
    const fd = new FormData();
    files.forEach((f) => fd.append(field, f));
    const xhr = new XMLHttpRequest();
    xhr.open('POST', url);
    xhr.setRequestHeader('X-CSRF-Token', token);
    xhr.withCredentials = true;
    xhr.upload.onprogress = (e) => e.lengthComputable && onProgress(Math.round((e.loaded / e.total) * 100));
    xhr.onerror = () => reject(new ApiError(0, 'Upload failed – check your connection.'));
    xhr.onload = () => {
      let data: any = null;
      try {
        data = JSON.parse(xhr.responseText);
      } catch {
        /* ignore */
      }
      if (xhr.status >= 200 && xhr.status < 300) resolve(data);
      else if (data?.errors?.length) resolve(data); // per-file errors
      else reject(new ApiError(xhr.status, data?.error ?? `Upload failed (${xhr.status})`));
    };
    xhr.send(fd);
  });
}
