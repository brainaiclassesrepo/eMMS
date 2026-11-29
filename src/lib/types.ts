export type Role = "admin" | "teacher";
export type Lang = "en" | "hi";

export interface Profile {
  id: string;
  school_id: string;
  email: string;
  full_name: string | null;
  role: Role;
  language: Lang;
}
export interface School {
  id: string;
  name: string;
  board: string;
  academic_year: string;
  logo_url: string | null;
  website: string | null;
  setup_complete: boolean;
  settings: { ai_monthly_limit: number; attention_threshold: number; whatsapp_phone_number_id: string | null; whatsapp_enabled: boolean; whatsapp_template?: string | null; whatsapp_template_lang?: string | null };
}
export interface Section { id: string; class_id: string; name: string }
export interface Subject { id: string; class_id: string; name: string; name_hi: string | null; code: string; color: string; sort_order: number }
export interface Book {
  id: string; class_id: string; subject_id: string | null; title: string; source_type: "fetched" | "uploaded";
  kind: string; source_url: string | null; ncert_code: string | null; cover_url: string | null; edition: string | null;
  file_hash: string | null; storage_path: string | null; downloaded_at: string | null; status: string; progress: number;
  status_detail: string | null; chapter_count: number; created_at: string;
  update_available?: boolean; linked_chapter_id?: string | null; medium?: string | null;
}
export interface Chapter {
  id: string; book_id: string; subject_id: string | null; number: number; title: string; page_start: number | null;
  page_end: number | null; page_count: number | null; source_url: string | null; storage_path: string | null; status: string;
}
export interface Topic { id: string; chapter_id: string; title: string; sort_order: number }
export interface Student { id: string; section_id: string; roll_no: number; name: string; parent_name: string | null; parent_whatsapp: string | null; notes: string | null }
export interface Assessment {
  id: string; class_id: string; subject_id: string | null; material_id: string | null; name: string; type: string; date: string;
  max_marks: number; section_ids: string[]; chapter_weights: { chapter_id: string; weight: number }[];
}
export interface Mark { assessment_id: string; student_id: string; score: number | null; status: "present" | "absent" | "not_submitted" }
export type MaterialType = "worksheet" | "exam" | "cheat_sheet" | "explainer" | "remedial";
export interface Material {
  id: string; class_id: string; type: MaterialType; title: string; subject_id: string | null; chapter_ids: string[]; section_ids: string[];
  language: "en" | "hi" | "bilingual"; difficulty: string; options: Record<string, unknown>; content: Record<string, unknown>;
  version: number; status: string; created_by: string | null; created_at: string; updated_at: string;
}
