export type ApplicationStatus =
  | 'submitted'
  | 'reviewing'
  | 'interview'
  | 'offer'
  | 'rejected'

export type JobStatus = 'open' | 'closed'

export interface Job {
  id: number
  title: string
  description: string
  location: string | null
  salary_range: string | null
  created_at: string
}

export interface JobListPage {
  items: Job[]
  next_cursor: string | null
}

export interface ApplicationOut {
  id: number
  job_id: number
  job_title: string
  status: ApplicationStatus
  created_at: string
  updated_at: string
}

export interface ApplicationStatusOut {
  job_id: number
  job_title: string
  status: ApplicationStatus
  updated_at: string
}

export interface CandidateOut {
  id: number
  email: string
  full_name: string
}

export interface RecruiterOut {
  id: number
  email: string
  full_name: string
}

export interface JobCreate {
  title: string
  description: string
  location?: string | null
  salary_range?: string | null
}

export interface JobUpdate {
  title?: string
  description?: string
  location?: string | null
  salary_range?: string | null
  status?: JobStatus
}

export interface JobAdminOut extends JobCreate {
  id: number
  recruiter_id: number
  status: JobStatus
  created_at: string
  updated_at: string
}

export interface JobAdminListPage {
  items: JobAdminOut[]
  next_cursor: string | null
}

export interface ReviewItem {
  id: number
  job_id: number
  candidate_id: number
  candidate_name: string
  candidate_email: string
  resume_url: string
  status: ApplicationStatus
  notes: string | null
  created_at: string
  updated_at: string
}

export interface ReviewPage {
  items: ReviewItem[]
  next_cursor: string | null
}

export interface ReviewUpdate {
  status?: ApplicationStatus
  notes?: string | null
}
