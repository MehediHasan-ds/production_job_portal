export type JDKind = 'text' | 'textarea' | 'select'

export interface JDField {
  key: string
  label: string
  kind: JDKind
  required: boolean
  defaultVisible: boolean
  options?: string[]
}



export const JD_CATALOG: JDField[] = [
  { key: 'company', label: 'Company Name', kind: 'text', required: true, defaultVisible: true },
  { key: 'location', label: 'Location (or Remote / Hybrid / On-site)', kind: 'text', required: true, defaultVisible: true },
  { key: 'employment_type', label: 'Employment Type', kind: 'select', required: true, defaultVisible: true, options: ['Full-time', 'Part-time', 'Contract', 'Internship'] },
  { key: 'summary', label: 'Role Summary / Overview', kind: 'textarea', required: true, defaultVisible: true },
  { key: 'responsibilities', label: 'Key Responsibilities', kind: 'textarea', required: true, defaultVisible: true },
  { key: 'skills_required', label: 'Required Skills & Technologies', kind: 'textarea', required: true, defaultVisible: true },
  { key: 'application_instructions', label: 'Application Instructions / Contact', kind: 'textarea', required: true, defaultVisible: true },
  { key: 'department', label: 'Department / Team', kind: 'text', required: false, defaultVisible: false },
  { key: 'skills_preferred', label: 'Preferred / Nice-to-Have Skills', kind: 'textarea', required: false, defaultVisible: false },
  { key: 'qualifications', label: 'Qualifications & Education', kind: 'textarea', required: false, defaultVisible: false },
  { key: 'experience', label: 'Experience Required', kind: 'text', required: false, defaultVisible: false },
  { key: 'salary', label: 'Salary / Compensation', kind: 'text', required: false, defaultVisible: true },
  { key: 'benefits', label: 'Benefits & Perks', kind: 'textarea', required: false, defaultVisible: false },
  { key: 'work_schedule', label: 'Work Schedule / Shift', kind: 'text', required: false, defaultVisible: false },
  { key: 'visa', label: 'Visa / Work Authorization', kind: 'textarea', required: false, defaultVisible: false },
  { key: 'travel', label: 'Travel Requirements', kind: 'textarea', required: false, defaultVisible: false },
  { key: 'deadline', label: 'Application Deadline', kind: 'text', required: false, defaultVisible: false },
  { key: 'eeo', label: 'Equal Opportunity / Legal Statement', kind: 'textarea', required: false, defaultVisible: false },
  { key: 'urgent', label: 'Urgent Hiring / Immediate Joiner', kind: 'select', required: false, defaultVisible: false, options: ['Yes', 'No'] },
  { key: 'open_positions', label: 'Number of Open Positions', kind: 'text', required: false, defaultVisible: false },
  { key: 'hiring_priority', label: 'Hiring Priority', kind: 'select', required: false, defaultVisible: false, options: ['High', 'Medium', 'Low'] },
  { key: 'expected_joining', label: 'Expected Joining Date', kind: 'text', required: false, defaultVisible: false },
  { key: 'recruitment_stage', label: 'Recruitment Stage', kind: 'textarea', required: false, defaultVisible: false },
  { key: 'remote_flexibility', label: 'Remote Flexibility', kind: 'text', required: false, defaultVisible: false },
  { key: 'sponsorship', label: 'Sponsorship / Relocation', kind: 'textarea', required: false, defaultVisible: false },
  { key: 'growth', label: 'Growth Opportunities', kind: 'textarea', required: false, defaultVisible: false },
  { key: 'culture', label: 'Company Culture', kind: 'textarea', required: false, defaultVisible: false },
  { key: 'hiring_reason', label: 'Reason for Hiring', kind: 'textarea', required: false, defaultVisible: false },
  { key: 'recruiter_notes', label: 'Recruiter Notes', kind: 'textarea', required: false, defaultVisible: false },
]

export function fieldByKey(key: string): JDField | undefined {
  return JD_CATALOG.find((f) => f.key === key)
}
