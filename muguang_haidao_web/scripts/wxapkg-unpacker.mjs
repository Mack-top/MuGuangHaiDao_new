import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const PROJECT_ROOT = path.resolve(__dirname, "..");
export const REPO_ROOT = path.resolve(PROJECT_ROOT, "..");
export const WXAPKG_DIR_223 = path.join(REPO_ROOT, "暮光海岛", "包体_wxapkg", "223");
export const UNPACK_CACHE_DIR = path.join(PROJECT_ROOT, ".cache", "unpacked_223");
export const PUBLIC_MAIN_ASSETS_DIR = path.join(PROJECT_ROOT, "public", "assets", "main");

export const WX_APP_ID = "wx40672c6f884bb771";

/**
 * Decrypt a V1MMWX encrypted WeChat MiniGame .wxapkg buffer.
 * - PBKDF2-SHA1(wxid, "saltiest", 1000, 32) -> AES-256-CBC key
 * - IV: "the iv: 16 bytes"
 * - First 1024 bytes after 6-byte "V1MMWX" signature decrypted with PKCS7 auto-padding (1023 plain bytes)
 * - Remaining bytes XORed with wxid.charCodeAt(wxid.length - 2) (0x37 = '7')
 */
export function decryptWxapkg(rawBuf, wxid = WX_APP_ID) {
  const sig = rawBuf.subarray(0, 6).toString("utf8");
  if (sig !== "V1MMWX") {
    return rawBuf;
  }
  const key = crypto.pbkdf2Sync(wxid, "saltiest", 1000, 32, "sha1");
  const iv = Buffer.from("the iv: 16 bytes", "utf8");
  const decipher = crypto.createDecipheriv("aes-256-cbc", key, iv);
  const decHead = Buffer.concat([
    decipher.update(rawBuf.subarray(6, 6 + 1024)),
    decipher.final(),
  ]);
  const xorKey = wxid.length >= 2 ? wxid.charCodeAt(wxid.length - 2) : 0x66;
  const rest = Buffer.allocUnsafe(rawBuf.length - 1030);
  for (let i = 0; i < rest.length; i++) {
    rest[i] = rawBuf[1030 + i] ^ xorKey;
  }
  return Buffer.concat([decHead, rest]);
}

/**
 * Parse and unpack standard wxapkg binary container (0xBE ... 0xED).
 */
export function unpackWxapkgBuffer(plainBuf, outDir) {
  if (plainBuf[0] !== 0xbe || plainBuf[13] !== 0xed) {
    throw new Error(
      `Invalid wxapkg header markers: 0x${plainBuf[0]?.toString(16)} / 0x${plainBuf[13]?.toString(16)}`
    );
  }
  const fileCount = plainBuf.readUInt32BE(14);
  let cursor = 18;
  const entries = [];
  for (let i = 0; i < fileCount; i++) {
    const nameLen = plainBuf.readUInt32BE(cursor);
    cursor += 4;
    const name = plainBuf.subarray(cursor, cursor + nameLen).toString("utf8");
    cursor += nameLen;
    const offset = plainBuf.readUInt32BE(cursor);
    cursor += 4;
    const size = plainBuf.readUInt32BE(cursor);
    cursor += 4;
    entries.push({ name, offset, size });
  }

  for (const entry of entries) {
    const relPath = entry.name.replace(/^\/+/, "");
    const targetPath = path.join(outDir, relPath);
    fs.mkdirSync(path.dirname(targetPath), { recursive: true });
    fs.writeFileSync(targetPath, plainBuf.subarray(entry.offset, entry.offset + entry.size));
  }
  return entries;
}

const NATIVE_SPRITE_ALIASES = {
  "074fd756-287c-44c3-b911-98e971481c06.0d1c3.png": "loading_icon4.png",
  "18fab38b-96d1-4eaa-92d8-49c5e016da8b.5c1a9.png": "loading_icon2.png",
  "3de968d9-3069-49d3-b0af-67f770d6aab6.36901.png": "loading_icon6.png",
  "3e85ec96-ff6c-40f2-ae8e-cc9ae7f75d7f.682f9.png": "loading_progress.png",
  "4790b99e-f796-4657-b7c2-a8b0fec044d2.775cf.png": "qing_qiu.png",
  "adbcf618-3336-4f98-9b60-9dcd0e7a598e.ff6ad.png": "loading_progress_bar_bg.png",
  "c259a263-c3c3-4d7f-8e14-7bb942a66033.43d65.png": "loadingIcon.png",
  "cf6995ee-d05f-4933-b6c9-e966dedcc96f.43469.png": "loading_icon1.png",
  "d9089dd7-dcff-445a-b7c1-1426c85dfc10.e6cf2.png": "tong_yong_di_ban1.png",
  "e0309a73-0192-46c8-a862-3d1746ca5d60.d4e77.png": "loading_icon3.png",
  "e17a4b97-da17-4b41-a412-66d7ae70fbf8.14b94.png": "tong_yong_di_ban2.png",
  "fd164209-0411-4980-8ac4-822805be16dd.12572.png": "loading_icon7.png",
  "fe846793-0272-450a-a0fa-b4866a7ae3c6.a6c03.png": "loading_icon5.png",
};

/**
 * Ensure v223 wxapkg packages are unpacked into .cache/unpacked_223 and
 * copy the 14 local PNG UI sprites into public/assets/main/ with exact scene sprite names.
 */
export function ensureUnpackedAssets() {
  const mainJsPath = path.join(UNPACK_CACHE_DIR, "game.js");
  const subScriptPath = path.join(UNPACK_CACHE_DIR, "subpackages", "script", "game.js");

  if (!fs.existsSync(mainJsPath) || !fs.existsSync(subScriptPath)) {
    fs.mkdirSync(UNPACK_CACHE_DIR, { recursive: true });
    const pkgs = [
      "__WITHOUT_MULTI_PLUGINCODE__.wxapkg",
      "_subpackages_script_.wxapkg",
    ];
    for (const pkgName of pkgs) {
      const pkgPath = path.join(WXAPKG_DIR_223, pkgName);
      if (!fs.existsSync(pkgPath)) {
        throw new Error(`Missing source wxapkg file: ${pkgPath}`);
      }
      const raw = fs.readFileSync(pkgPath);
      const plain = decryptWxapkg(raw, WX_APP_ID);
      unpackWxapkgBuffer(plain, UNPACK_CACHE_DIR);
    }
  }

  fs.mkdirSync(PUBLIC_MAIN_ASSETS_DIR, { recursive: true });
  const logoSrc = path.join(UNPACK_CACHE_DIR, "logo.60ff9.png");
  if (fs.existsSync(logoSrc)) {
    fs.copyFileSync(logoSrc, path.join(PUBLIC_MAIN_ASSETS_DIR, "logo.60ff9.png"));
  }

  const nativeRoot = path.join(UNPACK_CACHE_DIR, "assets", "main", "native");
  if (fs.existsSync(nativeRoot)) {
    for (const sub of fs.readdirSync(nativeRoot)) {
      const subDir = path.join(nativeRoot, sub);
      if (!fs.statSync(subDir).isDirectory()) continue;
      for (const fname of fs.readdirSync(subDir)) {
        if (!fname.endsWith(".png")) continue;
        const alias = NATIVE_SPRITE_ALIASES[fname];
        const srcFile = path.join(subDir, fname);
        if (alias) {
          fs.copyFileSync(srcFile, path.join(PUBLIC_MAIN_ASSETS_DIR, alias));
        }
      }
    }
  }

  return {
    unpackDir: UNPACK_CACHE_DIR,
    mainJsPath,
    subScriptPath,
    publicMainAssetsDir: PUBLIC_MAIN_ASSETS_DIR,
  };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const info = ensureUnpackedAssets();
  console.log("[wxapkg-unpacker] Ready:", info);
}
