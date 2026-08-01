import type {
  ApplicationOut,
  ApplicationStatus,
  ApplicationStatusOut,
  CandidateOut,
  JobAdminListPage,
  JobAdminOut,
  JobListPage,
  JobUpdate,
  RecruiterOut,
  ReviewItem,
  ReviewPage,
  ReviewUpdate,
} from './types'

const API_BASE: string = (import.meta.env.VITE_API_BASE_URL as string) ?? '/api'

export interface ApiError extends Error {
  status: number
  code?: string
  retryAfter?: number
}

function toError(status: number, payload: unknown, retryAfter: string | null): ApiError {
  const raw = (payload as { detail?: unknown })?.detail
  let detail = 'request failed'
  if (typeof raw === 'string') {
    detail = raw
  } else if (Array.isArray(raw)) {
    const msgs = raw
      .filter(
        (item): item is { msg?: unknown; loc?: unknown } =>
          typeof item === 'object' && item !== null,
      )
      .map((item) => item.msg)
      .filter((msg): msg is string => typeof msg === 'string')
    if (msgs.length) detail = msgs.join('; ')
  }
  const err = new Error(detail) as ApiError
  err.status = status
  err.code = (payload as { code?: string })?.code
  if (retryAfter) err.retryAfter = Number(retryAfter) || undefined
  return err
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  let res: Response
  try {
    res = await fetch(`${API_BASE}${path}`, {
      credentials: 'same-origin',
      ...init,
      headers: { 'Content-Type': 'application/json', ...(init.headers ?? {}) },
    })
  } catch {
    throw toError(0, { detail: 'cannot reach the server, try again shortly' }, null)
  }
  if (res.status === 204) {
    return undefined as T
  }
  const text = await res.text()
  let payload: unknown = null
  if (text) {
    try {
      payload = JSON.parse(text)
    } catch {
      payload = null
    }
  }
  if (!res.ok) {
    throw toError(res.status, payload, res.headers.get('retry-after'))
  }
  return payload as T
}

const json = (method: string, body?: unknown): RequestInit => ({
  method,
  body: body === undefined ? undefined : JSON.stringify(body),
})

function encodeQuery(params: Record<string, string | number | null | undefined>): string {
  const parts = Object.entries(params)
    .filter(([, v]) => v !== null && v !== undefined && v !== '')
    .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(String(v))}`)
  return parts.length ? `?${parts.join('&')}` : ''
}

export const api = {
  listJobs: (cursor?: string, limit = 20): Promise<JobListPage> =>
    request(`/jobs${encodeQuery({ cursor, limit })}`),

  apply: (
    jobId: number,
    body: {
      name: string
      email: string
      resume_url: string
      password: string
      password_confirm: string
    },
  ): Promise<ApplicationOut> => request(`/jobs/${jobId}/apply`, json('POST', body)),

  lookupStatus: (email: string): Promise<ApplicationStatusOut[]> =>
    request(`/applications/status${encodeQuery({ email })}`),

  candidateLogin: (email: string, password: string): Promise<CandidateOut> =>
    request('/auth/candidate/login', json('POST', { email, password })),

  candidateMe: (): Promise<CandidateOut> => request('/auth/candidate/me'),

  myApplications: (): Promise<ApplicationStatusOut[]> =>
    request('/applications/me'),

  login: (email: string, password: string): Promise<RecruiterOut> =>
    request('/auth/login', json('POST', { email, password })),

  me: (): Promise<RecruiterOut> => request('/auth/me'),

  logout: (): Promise<{ detail: string }> => request('/auth/logout', json('POST')),

  recruiterJobs: (cursor?: string, limit = 20): Promise<JobAdminListPage> =>
    request(`/recruiters/jobs${encodeQuery({ cursor, limit })}`),

  createJob: (
    body: { title: string; description: string; location?: string | null; salary_range?: string | null },
  ): Promise<JobAdminOut> => request('/recruiters/jobs', json('POST', body)),

  updateJob: (jobId: number, body: JobUpdate): Promise<JobAdminOut> =>
    request(`/recruiters/jobs/${jobId}`, json('PATCH', body)),

  reviewApplications: (
    jobId: number,
    cursor?: string,
    status?: ApplicationStatus,
    limit = 50,
  ): Promise<ReviewPage> =>
    request(
      `/recruiters/jobs/${jobId}/applications${encodeQuery({ cursor, status, limit })}`,
    ),

  updateApplication: (
    jobId: number,
    applicationId: number,
    body: ReviewUpdate,
  ): Promise<ReviewItem> =>
    request(
      `/recruiters/jobs/${jobId}/applications/${applicationId}`,
      json('PATCH', body),
    ),
}
