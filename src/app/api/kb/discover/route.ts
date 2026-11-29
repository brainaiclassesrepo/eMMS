import { z } from "zod";
import { apiAuth, handle } from "@/lib/actions/api";
import { discoverNcertBooks } from "@/lib/kb/ncert";
import { CLASS_GRADE, CLASS_ID } from "@/lib/config";
import { findSchoolBookList } from "@/lib/kb/school-list";

export const maxDuration = 60;

export async function POST(req: Request) {
  return handle(async () => {
    const { supabase, profile } = await apiAuth({ admin: true });
    const body = z.object({ schoolUrl: z.string().optional() }).parse(await req.json().catch(() => ({})));
    const [ncert, school, existing] = await Promise.all([
      discoverNcertBooks(CLASS_GRADE),
      findSchoolBookList(supabase, profile.school_id, body.schoolUrl),
      supabase.from("books").select("ncert_code").eq("class_id", CLASS_ID).not("ncert_code", "is", null),
    ]);
    const have = new Set((existing.data ?? []).map((b) => b.ncert_code));
    return { ncert: ncert.map((b) => ({ ...b, alreadyAdded: have.has(b.code) })), school };
  });
}
