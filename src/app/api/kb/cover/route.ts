import { NextResponse } from "next/server";
import { downloadBytes, NCERT_BASE } from "@/lib/kb/ncert";

/** Serves NCERT cover images through our server (works even where the browser can't reach ncert.nic.in). */
export async function GET(req: Request) {
  const code = new URL(req.url).searchParams.get("code") ?? "";
  if (!/^[a-z0-9]{3,16}$/.test(code)) return new NextResponse("Bad code", { status: 400 });
  try {
    const bytes = await downloadBytes(`${NCERT_BASE}/textbook/pdf/${code}cc.jpg`, 2);
    return new NextResponse(Buffer.from(bytes), { headers: { "content-type": "image/jpeg", "cache-control": "public, max-age=2592000, immutable" } });
  } catch {
    return new NextResponse(null, { status: 404 });
  }
}
