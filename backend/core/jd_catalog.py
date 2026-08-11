from dataclasses import dataclass


@dataclass(frozen=True)
class JDField:
    key: str
    label: str
    required: bool = False
    kind: str = "textarea"
    options: tuple[str, ...] = ()
    default_visible: bool = True









CATALOG: list[JDField] = [
    JDField("company", "Company Name", required=True, kind="text"),
    JDField(
        "location", "Location (or Remote / Hybrid / On-site)",
        required=True, kind="text",
    ),
    JDField(
        "employment_type", "Employment Type",
        required=True, kind="select",
        options=("Full-time", "Part-time", "Contract", "Internship"),
    ),
    JDField("summary", "Role Summary / Overview", required=True),
    JDField("responsibilities", "Key Responsibilities", required=True),
    JDField("skills_required", "Required Skills & Technologies", required=True),
    JDField("application_instructions", "Application Instructions / Contact", required=True),
    JDField("department", "Department / Team", kind="text"),
    JDField("skills_preferred", "Preferred / Nice-to-Have Skills"),
    JDField("qualifications", "Qualifications & Education"),
    JDField("experience", "Experience Required", kind="text"),
    JDField("salary", "Salary / Compensation", kind="text"),
    JDField("benefits", "Benefits & Perks"),
    JDField("work_schedule", "Work Schedule / Shift", kind="text"),
    JDField("visa", "Visa / Work Authorization"),
    JDField("travel", "Travel Requirements"),
    JDField("deadline", "Application Deadline", kind="text"),
    JDField("eeo", "Equal Opportunity / Legal Statement"),
    JDField(
        "urgent", "Urgent Hiring / Immediate Joiner",
        kind="select", options=("Yes", "No"),
    ),
    JDField("open_positions", "Number of Open Positions", kind="text"),
    JDField(
        "hiring_priority", "Hiring Priority",
        kind="select", options=("High", "Medium", "Low"),
    ),
    JDField("expected_joining", "Expected Joining Date", kind="text"),
    JDField("recruitment_stage", "Recruitment Stage"),
    JDField("remote_flexibility", "Remote Flexibility", kind="text"),
    JDField("sponsorship", "Sponsorship / Relocation"),
    JDField("growth", "Growth Opportunities"),
    JDField("culture", "Company Culture"),
    JDField("hiring_reason", "Reason for Hiring"),
    
    
    JDField("recruiter_notes", "Recruiter Notes", default_visible=False),
]

CATALOG_BY_KEY: dict[str, JDField] = {f.key: f for f in CATALOG}
REQUIRED_KEYS: list[str] = [f.key for f in CATALOG if f.required]


def build_sections(
    inputs: list[dict[str, object]],
) -> list[dict[str, object]]:
    """Validate recruiter input and normalize it into the stored section shape.

    The list order is the display order; `label` and `required` come from the
    catalog (never the client). Required sections are always shown, so they
    must carry content. Any visible section must have content too; hidden
    sections may keep confidential content the candidate never sees.
    """
    built: list[dict[str, object]] = []
    seen: set[str] = set()
    for order, item in enumerate(inputs):
        key = str(item.get("key", ""))
        field = CATALOG_BY_KEY.get(key)
        if field is None:
            raise ValueError(f"unknown job description field: {key}")
        if key in seen:
            raise ValueError(f"duplicate job description field: {key}")
        content = str(item.get("content", "")).strip()
        visible = field.required or bool(
            item.get("visible", field.default_visible)
        )
        if visible and not content:
            raise ValueError(f"{field.label} cannot be empty while shown in the post")
        if field.required and not content:
            raise ValueError(f"{field.label} is required")
        if field.kind == "select" and content and content not in field.options:
            raise ValueError(f"invalid value for {field.label}")
        seen.add(key)
        built.append(
            {
                "key": field.key,
                "label": field.label,
                "content": content,
                "required": field.required,
                "visible": visible,
                "order": order,
            }
        )
    missing = [CATALOG_BY_KEY[k].label for k in REQUIRED_KEYS if k not in seen]
    if missing:
        raise ValueError(f"missing required fields: {', '.join(missing)}")
    return built


def project_columns(
    sections: list[dict[str, object]] | None,
) -> tuple[str, str | None, str | None]:
    """Project the structured JD back onto the legacy card columns.

    The browse card and admin previews keep using the scalar columns, so a
    hidden location/salary must not leak: their projection is None while hidden.
    """
    by_key = {str(s["key"]): s for s in sections or []}
    description = str(by_key.get("summary", {}).get("content", ""))
    loc = by_key.get("location")
    location = str(loc["content"]) if loc and loc.get("visible") else None
    sal = by_key.get("salary")
    salary_range = str(sal["content"]) if sal and sal.get("visible") else None
    return description, location, salary_range


def legacy_sections(
    description: str,
    location: str | None,
    salary_range: str | None,
) -> list[dict[str, object]]:
    """Backfill sections for rows that predate the structured JD."""
    sections: list[dict[str, object]] = []

    def add(key: str, content: str, visible: bool) -> None:
        field = CATALOG_BY_KEY[key]
        sections.append(
            {
                "key": field.key,
                "label": field.label,
                "content": content,
                "required": field.required,
                "visible": visible,
                "order": len(sections),
            }
        )

    add("summary", description, True)
    if location:
        add("location", location, True)
    if salary_range:
        add("salary", salary_range, True)
    present = {str(s["key"]) for s in sections}
    for key in REQUIRED_KEYS:
        if key not in present:
            
            
            
            add(key, "", True)
    return sections


def public_sections(
    sections: list[dict[str, object]] | None,
) -> list[dict[str, object]]:
    """Candidate-facing subset: visible, non-empty, in stored order."""
    return [
        s for s in (sections or []) if s.get("visible") and s.get("content")
    ]
