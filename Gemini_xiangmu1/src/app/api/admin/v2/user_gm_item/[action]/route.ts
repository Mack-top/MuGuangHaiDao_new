import { NextRequest, NextResponse } from "next/server";
import { POST as handleGmPost } from "@/app/api/admin/gm/route";

export const dynamic = "force-dynamic";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ action: string }> }
) {
  const { action } = await context.params;
  const searchParams = req.nextUrl.searchParams;
  const uid = searchParams.get("uid") || "10086001";
  const body = await req.json().catch(() => ({}));

  const payload: Record<string, unknown> = { ...body };
  searchParams.forEach((v, k) => {
    payload[k] = isNaN(Number(v)) ? v : Number(v);
  });

  const proxyReq = new NextRequest(req.url, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      operatorUid: String(payload.operatorUid || "10086001"),
      targetUid: String(uid),
      gmCommand: action,
      payload,
    }),
  });

  const res = await handleGmPost(proxyReq);
  const data = await res.json();
  return NextResponse.json(data, { status: res.status });
}
