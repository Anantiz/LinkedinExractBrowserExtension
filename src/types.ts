export type PageType = "profile" | "job" | "company" | "unknown"

export interface BaseResult {
  page_type: PageType
  url: string
  source_url: string
  extracted_at: string
  raw_text: string
  warnings: string[]
}

export interface ExperienceEntry {
  title: string | null
  company: string | null
  dates: string | null
  location: string | null
  description: string | null
}

export interface EducationEntry {
  school: string | null
  degree: string | null
  dates: string | null
  description: string | null
}

export interface ProfileResult extends BaseResult {
  page_type: "profile"
  name: string | null
  headline: string | null
  location: string | null
  current_role: string | null
  current_company: string | null
  about: string | null
  experience: ExperienceEntry[]
  education: EducationEntry[]
  skills: string[] | null
  profile_url: string
}

export interface JobResult extends BaseResult {
  page_type: "job"
  job_id: string | null
  title: string | null
  company: string | null
  location: string | null
  workplace_type: string | null
  employment_type: string | null
  posted: string | null
  applicants: string | null
  description: string | null
}

export interface CompanyResult extends BaseResult {
  page_type: "company"
  name: string | null
  tagline: string | null
  industry: string | null
  size: string | null
  headquarters: string | null
  website: string | null
  about: string | null
}

export interface GenericResult extends BaseResult {
  page_type: "unknown"
}

export type PageJSON = ProfileResult | JobResult | CompanyResult | GenericResult

/** What the content script hands back to the popup. */
export interface ExtractionResult {
  title: string
  markdown: string
  json: PageJSON
}
