import { ENV } from "@/config/env";

export class ApiClientError extends Error {
  readonly code: string;
  readonly status: number;

  constructor(message: string, code: string, status: number) {
    super(message);
    this.name = "ApiClientError";
    this.code = code;
    this.status = status;
  }
}

export async function apiFetch<T>(path: string, init?: RequestInit): Promise<T> {
  if (!ENV.apiUrl) {
    throw new ApiClientError(
      "NEXT_PUBLIC_API_URL is not configured for live API requests.",
      "API_UNCONFIGURED",
      503,
    );
  }

  const base = ENV.apiUrl.replace(/\/$/, "");
  const url = `${base}${path.startsWith("/") ? path : `/${path}`}`;

  let res: Response;
  try {
    res = await fetch(url, {
      ...init,
      headers: {
        "Content-Type": "application/json",
        ...(init?.headers ?? {}),
      },
    });
  } catch {
    throw new ApiClientError("Network error communicating with PULSE API.", "NETWORK_ERROR", 0);
  }

  let body: unknown = null;
  try {
    body = await res.json();
  } catch {
    if (!res.ok) {
      throw new ApiClientError(`API returned HTTP ${res.status}`, "INVALID_RESPONSE", res.status);
    }
    throw new ApiClientError("Invalid JSON response from API.", "INVALID_RESPONSE", res.status);
  }

  if (!res.ok) {
    const errObj = (body as { error?: { code?: string; message?: string } })?.error;
    throw new ApiClientError(
      errObj?.message ?? `Request failed with status ${res.status}`,
      errObj?.code ?? "API_ERROR",
      res.status,
    );
  }

  if (body === null || typeof body !== "object") {
    throw new ApiClientError("Empty or invalid response payload.", "INVALID_RESPONSE", res.status);
  }

  return body as T;
}
