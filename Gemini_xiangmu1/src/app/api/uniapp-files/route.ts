import { NextResponse } from "next/server";
import fs from "fs";
import path from "path";

export const dynamic = "force-dynamic";

const UNIAPP_FILES = [
  "package.json",
  "manifest.json",
  "pages.json",
  "App.vue",
  "main.js",
  "utils/env.js",
  "utils/http.js",
  "store/gameModules.js",
  "pages/index/index.vue",
  "pages/cultivate/index.vue",
  "pages/beach/index.vue",
  "pages/contest/index.vue",
  "pages/activity/index.vue",
  "pages/gm/index.vue",
];

export async function GET() {
  try {
    const baseDir = path.join(process.cwd(), "uniapp-muguang-haidao");
    const files = UNIAPP_FILES.map((relPath) => {
      const fullPath = path.join(baseDir, relPath);
      const content = fs.existsSync(fullPath)
        ? fs.readFileSync(fullPath, "utf8")
        : "// File not found";
      return {
        path: `uniapp-muguang-haidao/${relPath}`,
        relativePath: relPath,
        size: Buffer.byteLength(content, "utf8"),
        content,
      };
    });

    return NextResponse.json({
      ok: true,
      projectRoot: "uniapp-muguang-haidao/",
      totalFiles: files.length,
      files,
    });
  } catch (error) {
    return NextResponse.json(
      {
        ok: false,
        error: error instanceof Error ? error.message : "Failed to read UniApp project",
      },
      { status: 500 }
    );
  }
}
