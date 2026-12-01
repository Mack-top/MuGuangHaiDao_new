import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { chatGroups, gmAuditLogs } from "@/db/schema";
import { ensureSeeded } from "@/lib/seed";
import { eq, desc } from "drizzle-orm";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await ensureSeeded();
    const list = await db.select().from(chatGroups).orderBy(desc(chatGroups.id));
    return NextResponse.json({
      err_code: 0,
      data: {
        list,
        total: list.length,
      },
    });
  } catch (error) {
    return NextResponse.json(
      {
        err_code: 500,
        err_msg: error instanceof Error ? error.message : "Query group list failed",
      },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    await ensureSeeded();
    const body = await request.json();
    const action = body.action || "publish";

    // 1. 申请读写凭证: C2LS_GetGroupQrcodeAuth -> LS2C_GetGroupQrcodeAuth_Ack
    if (action === "auth") {
      return NextResponse.json({
        err_code: 0,
        data: {
          writeCode: `wc_mg_${Date.now()}`,
          writeExpireTime: Date.now() + 1800000,
          readCode: `rc_mg_${Date.now()}`,
          readExpireTime: Date.now() + 86400000,
          projectCode: "proj__T8pni3-vQnkkBDV",
        },
      });
    }

    // 2. 发布群二维码: /client/group-qrcode/publish-with-qrcode
    if (action === "publish") {
      const { ownerUid, ownerName, name, desc, tagIds, recommendScore } = body;
      if (!name || !name.trim()) {
        return NextResponse.json(
          { err_code: 400, err_msg: "请输入社群名称" },
          { status: 400 }
        );
      }

      const [inserted] = await db
        .insert(chatGroups)
        .values({
          ownerUid: ownerUid || "u_muguang_10001",
          ownerName: ownerName || "暮光岛主·阿菇",
          ownerType: 1,
          name: name.trim(),
          desc: (desc || "欢迎加入暮光海岛互助社群！").trim(),
          tagIds: Array.isArray(tagIds) ? tagIds.join(",") : tagIds || "互助交流,助培",
          avatarUrl: "🏝️",
          writeCode: `wc_mg_${Date.now()}`,
          readCode: `rc_mg_${Date.now()}`,
          recommendScore: Number(recommendScore || 2500),
          status: "published",
        })
        .returning();

      return NextResponse.json({
        err_code: 0,
        message: `社群二维码【${inserted.name}】发布成功！`,
        data: inserted,
      });
    }

    // 3. 撤回群二维码: /client/group-qrcode/revoke
    if (action === "revoke") {
      const id = Number(body.id);
      await db
        .update(chatGroups)
        .set({ status: "revoked" })
        .where(eq(chatGroups.id, id));

      await db.insert(gmAuditLogs).values({
        operatorUid: body.operatorUid || "u_muguang_10001",
        operatorRole: body.operatorRole || "gm_operator",
        targetUid: String(id),
        funcName: "ChatGroupService.requestRevoke",
        endpoint: "POST /api/client/group-qrcode (revoke)",
        payload: JSON.stringify({ id }),
        status: "SUCCESS",
        message: `已撤回下架群二维码 ID:${id}`,
      });

      return NextResponse.json({
        err_code: 0,
        message: `群二维码 (ID:${id}) 已撤回下架`,
      });
    }

    return NextResponse.json(
      { err_code: 400, err_msg: "Unknown action" },
      { status: 400 }
    );
  } catch (error) {
    return NextResponse.json(
      {
        err_code: 500,
        err_msg: error instanceof Error ? error.message : "ChatGroup operation failed",
      },
      { status: 500 }
    );
  }
}
