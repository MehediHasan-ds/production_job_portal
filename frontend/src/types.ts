export type ApplicationStatus =
  | 'submitted'
  | 'reviewing'
  | 'interview'
  | 'offer'
  | 'rejected'

export type JobStatus = 'open' | 'closed'

export interface JobSectionPublic {
  key: string
  label: string
  content: string
}

export interface JobSection extends JobSectionPublic {
  required: boolean
  visible: boolean
  order: number
}

export interface Job {
  id: number
  public_id: string
  title: string
  description: string
  location: string | null
  salary_range: string | null
  public_sections: JobSectionPublic[]
  created_at: string
}

export interface JobListPage {
  items: Job[]
  next_cursor: string | null
}

export interface ApplicationOut {
  id: number
  public_id: string
  job_id: number
  job_public_id: string
  job_title: string
  status: ApplicationStatus
  created_at: string
  updated_at: string
}

export interface ApplicationStatusOut {
  job_id: number
  job_public_id: string
  job_title: string
  status: ApplicationStatus
  updated_at: string
}

export interface CandidateOut {
  id: number
  public_id: string
  email: string
  full_name: string
}

export interface RecruiterOut {
  id: number
  public_id: string
  email: string
  full_name: string
}

export interface JobSectionPayload {
  key: string
  content: string
  visible: boolean
}

export interface JobCreate {
  title: string
  job_sections?: JobSectionPayload[]
  description?: string | null
  location?: string | null
  salary_range?: string | null
}

export interface JobUpdate {
  title?: string
  job_sections?: JobSectionPayload[]
  description?: string | null
  location?: string | null
  salary_range?: string | null
  status?: JobStatus
}

export interface JobAdminOut {
  id: number
  public_id: string
  recruiter_id: number
  title: string
  description: string
  location: string | null
  salary_range: string | null
  sections: JobSection[] | null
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
  public_id: string
  job_id: number
  job_public_id: string
  candidate_id: number
  candidate_public_id: string
  candidate_name: string
  candidate_email: string
  job_title: string
  resume_url: string
  candidate_phone: string | null
  candidate_location: string | null
  linkedin_url: string | null
  portfolio_url: string | null
  cover_letter: string | null
  status: ApplicationStatus
  notes: string | null
  created_at: string
  updated_at: string
}

export interface ReviewPage {
  items: ReviewItem[]
  prev_cursor: string | null
  next_cursor: string | null
  total: number
}

export interface ReviewUpdate {
  status?: ApplicationStatus
  notes?: string | null
}
