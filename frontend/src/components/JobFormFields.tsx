import { Button, Form } from 'react-bootstrap'
import { JD_CATALOG, fieldByKey } from '../jdCatalog'
import type { JobSection, JobSectionPayload } from '../types'

export interface JobSectionDraft {
  key: string
  content: string
  visible: boolean
}

export interface JobFormValues {
  title: string
  sections: JobSectionDraft[]
}

export function defaultSections(): JobSectionDraft[] {
  return JD_CATALOG.map((f) => ({
    key: f.key,
    content: '',
    visible: f.defaultVisible,
  }))
}

export const EMPTY_JOB_FORM: JobFormValues = {
  title: '',
  sections: defaultSections(),
}

export function fromStoredSections(
  sections: JobSection[] | null | undefined,
  legacy: { description: string | null; location: string | null; salary_range: string | null },
): JobSectionDraft[] {
  
  
  
  const sortByCatalog = (drafts: JobSectionDraft[]): JobSectionDraft[] =>
    [...drafts].sort((a, b) => {
      const ra = fieldByKey(a.key)?.required ?? false
      const rb = fieldByKey(b.key)?.required ?? false
      if (ra !== rb) return ra ? -1 : 1
      return JD_CATALOG.findIndex((f) => f.key === a.key) -
        JD_CATALOG.findIndex((f) => f.key === b.key)
    })
  if (sections && sections.length > 0) {
    const drafts: JobSectionDraft[] = sections.map((s) => ({
      key: s.key,
      content: s.content,
      visible: s.visible,
    }))
    const present = new Set(sections.map((s) => s.key))
    for (const f of JD_CATALOG) {
      if (!present.has(f.key)) drafts.push({ key: f.key, content: '', visible: f.defaultVisible })
    }
    
    for (const d of drafts) if (fieldByKey(d.key)?.required) d.visible = true
    return sortByCatalog(drafts)
  }
  const drafts = defaultSections()
  const seed = (key: string, content: string | null) => {
    const draft = drafts.find((d) => d.key === key)
    if (draft && content) draft.content = content
  }
  seed('summary', legacy.description)
  seed('location', legacy.location)
  seed('salary', legacy.salary_range)
  return sortByCatalog(drafts)
}

export function fromJobSections(job: {
  title: string
  sections: JobSection[] | null
  description: string | null
  location: string | null
  salary_range: string | null
}): JobFormValues {
  return {
    title: job.title,
    sections: fromStoredSections(job.sections, job),
  }
}

export function toJobPayload(v: JobFormValues): {
  title: string
  job_sections: JobSectionPayload[]
} {
  return {
    title: v.title.trim(),
    job_sections: v.sections.map((s) => ({
      key: s.key,
      content: s.content.trim(),
      visible: s.visible,
    })),
  }
}

export default function JobFormFields({
  prefix,
  value,
  onChange,
}: {
  prefix: string
  value: JobFormValues
  onChange: (v: JobFormValues) => void
}) {
  const setTitle = (title: string) => onChange({ ...value, title })

  const move = (index: number, delta: number) => {
    const target = index + delta
    if (target < 0 || target >= value.sections.length) return
    const next = [...value.sections]
    ;[next[index], next[target]] = [next[target], next[index]]
    onChange({ ...value, sections: next })
  }

  const update = (index: number, patch: Partial<JobSectionDraft>) => {
    const sections = value.sections.map((s, i) =>
      i === index ? { ...s, ...patch } : s,
    )
    onChange({ ...value, sections })
  }

  return (
    <>
      <Form.Group className="mb-4" controlId={`${prefix}-title`}>
        <Form.Label>
          Title <span className="text-danger">*</span>
        </Form.Label>
        <Form.Control
          value={value.title}
          onChange={(e) => setTitle(e.target.value)}
          required
        />
      </Form.Group>

      <Form.Text className="text-secondary d-block mb-4">
        Fill in the sections below. Optional sections can be hidden from the post and
        reordered with the arrow buttons; required sections are always shown. Hidden
        sections keep their content privately on the server.
      </Form.Text>

      {value.sections.map((s, i) => {
        const field = fieldByKey(s.key)
        if (!field) return null
        const control =
          field.kind === 'select' ? (
            <Form.Select
              value={s.content}
              onChange={(e) => update(i, { content: e.target.value })}
            >
              <option value="">Select</option>
              {field.options?.map((o) => (
                <option key={o} value={o}>
                  {o}
                </option>
              ))}
            </Form.Select>
          ) : field.kind === 'textarea' ? (
            <Form.Control
              as="textarea"
              rows={3}
              value={s.content}
              onChange={(e) => update(i, { content: e.target.value })}
            />
          ) : (
            <Form.Control
              value={s.content}
              onChange={(e) => update(i, { content: e.target.value })}
            />
          )

        return (
          <div key={s.key} className={`jd-box${s.visible ? '' : ' hidden'}`}>
            <div className="d-flex align-items-center flex-wrap gap-2 mb-2">
              <span className="fw-semibold">
                {field.label}
                {field.required && <span className="text-danger"> *</span>}
                {!field.required && <span className="optional-tag"> (optional)</span>}
              </span>
              <span className="ms-auto d-inline-flex gap-2">
                {!field.required && (
                  <>
                    <Button
                      size="sm"
                      variant={s.visible ? 'warning' : 'outline-primary'}
                      onClick={() => update(i, { visible: !s.visible })}
                    >
                      {s.visible ? 'Hide' : 'Show'}
                    </Button>
                    <Button
                      size="sm"
                      variant="outline-primary"
                      aria-label={`Move ${field.label} up`}
                      disabled={i === 0}
                      onClick={() => move(i, -1)}
                    >
                      &#8593;
                    </Button>
                    <Button
                      size="sm"
                      variant="outline-primary"
                      aria-label={`Move ${field.label} down`}
                      disabled={i === value.sections.length - 1}
                      onClick={() => move(i, 1)}
                    >
                      &#8595;
                    </Button>
                  </>
                )}
              </span>
            </div>
            <Form.Text className="text-secondary d-block mb-2">
              {field.required
                ? 'Required - always shown in the post.'
                : s.visible
                  ? 'Shown in the post.'
                  : 'Hidden from candidates.'}
            </Form.Text>
            {control}
          </div>
        )
      })}
    </>
  )
}
