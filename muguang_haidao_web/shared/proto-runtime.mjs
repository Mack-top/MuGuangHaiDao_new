import fs from "node:fs";
import vm from "node:vm";
import path from "node:path";
import { referenceDir, referenceReady } from "../scripts/prepare-reference.mjs";
import { ensureUnpackedAssets } from "../scripts/wxapkg-unpacker.mjs";

const runtimeCache = new Map();

/**
 * Extract the inner body of `define("src/chunks/bundle.d4bd3.js", ...)` from main game.js
 */
function extractMainChunkBundle(mainJs) {
  const match = mainJs.match(/define\("src\/chunks\/bundle\.[a-z0-9]+\.js", function\(require, module, exports\)\{/);
  if (!match) throw new Error("Cannot locate src/chunks/bundle in main game.js");
  const marker = match[0];
  const s = match.index;
  const re = /define\("[^"]+", function\(require, module, exports\)\{/g;
  re.lastIndex = s + marker.length;
  const nextMatch = re.exec(mainJs);
  const chunkEnd = mainJs.lastIndexOf("});", nextMatch ? nextMatch.index : mainJs.length);
  return mainJs.slice(s + marker.length, chunkEnd);
}

/**
 * Extract a named System.register("chunks:///_virtual/<name>", ...) module from script game.js
 */
function extractVirtualModule(scriptJs, name) {
  const marker = `System.register("chunks:///_virtual/${name}"`;
  const s = scriptJs.indexOf(marker);
  if (s === -1) throw new Error(`Cannot locate virtual module ${name}`);
  const n = scriptJs.indexOf("System.register(", s + 20);
  return n === -1 ? scriptJs.slice(s) : scriptJs.slice(s, n);
}

/**
 * Automatically synthesize missing `.decode` from pbjs `.encode.toString()` (for Client2Server)
 * and missing `.encode` from pbjs `.decode.toString()` (for Server2Client).
 */
function synthesizeBidirectionalCodecs(pb, rootNamespaces) {
  const resolveNestedType = (nsName, clsName) => {
    const ns = rootNamespaces[nsName];
    if (!ns || !ns[clsName]) {
      throw new Error(`Unresolved nested proto type: ${nsName}.${clsName}`);
    }
    return ns[clsName];
  };

  // 1. Synthesize missing .encode on Server2Client classes from their .decode source
  for (const [nsName, nsObj] of Object.entries(rootNamespaces)) {
    if (!nsObj || typeof nsObj !== "object") continue;
    for (const [clsName, Cls] of Object.entries(nsObj)) {
      if (typeof Cls !== "function") continue;
      if (!Cls.encode && typeof Cls.decode === "function") {
        const src = Cls.decode.toString();
        const fields = parseDecodeFields(src);
        Cls.encode = function synthesizedEncode(message, writer) {
          if (!writer) writer = pb.Writer.create();
          if (!message) return writer;
          for (const f of fields) {
            const val = message[f.prop];
            if (val === undefined || val === null) continue;
            if (f.repeated) {
              if (!Array.isArray(val) || val.length === 0) continue;
              if (f.kind === "scalar") {
                const wt = scalarWireType(f.type);
                if (wt === 0) {
                  // packed varint repeated field
                  writer.uint32((f.id << 3) | 2).fork();
                  for (let i = 0; i < val.length; i++) {
                    writer[f.type](val[i]);
                  }
                  writer.ldelim();
                } else {
                  for (let i = 0; i < val.length; i++) {
                    writer.uint32((f.id << 3) | wt)[f.type](val[i]);
                  }
                }
              } else {
                const SubCls = resolveNestedType(f.refNs, f.refCls);
                for (let i = 0; i < val.length; i++) {
                  SubCls.encode(val[i], writer.uint32((f.id << 3) | 2).fork()).ldelim();
                }
              }
            } else {
              if (f.kind === "scalar") {
                const wt = scalarWireType(f.type);
                writer.uint32((f.id << 3) | wt)[f.type](val);
              } else {
                const SubCls = resolveNestedType(f.refNs, f.refCls);
                SubCls.encode(val, writer.uint32((f.id << 3) | 2).fork()).ldelim();
              }
            }
          }
          return writer;
        };
      }

      // 2. Synthesize missing .decode on Client2Server classes from their .encode source
      if (!Cls.decode && typeof Cls.encode === "function") {
        const src = Cls.encode.toString();
        const fields = parseEncodeFields(src);
        const fieldById = new Map(fields.map((f) => [f.id, f]));
        Cls.decode = function synthesizedDecode(reader, length) {
          if (!(reader instanceof pb.Reader)) reader = pb.Reader.create(reader);
          const end = length === undefined ? reader.len : reader.pos + length;
          const out = new Cls();
          while (reader.pos < end) {
            const tag = reader.uint32();
            const fieldId = tag >>> 3;
            const wireType = tag & 7;
            const f = fieldById.get(fieldId);
            if (!f) {
              reader.skipType(wireType);
              continue;
            }
            if (f.repeated) {
              if (!Array.isArray(out[f.prop]) || out[f.prop] === pb.util.emptyArray) {
                out[f.prop] = [];
              }
              if (f.kind === "scalar") {
                if (wireType === 2 && scalarWireType(f.type) !== 2) {
                  const packEnd = reader.uint32() + reader.pos;
                  while (reader.pos < packEnd) {
                    out[f.prop].push(normalizeDecodedScalar(reader[f.type]()));
                  }
                } else {
                  out[f.prop].push(normalizeDecodedScalar(reader[f.type]()));
                }
              } else {
                const SubCls = resolveNestedType(f.refNs, f.refCls);
                out[f.prop].push(SubCls.decode(reader, reader.uint32()));
              }
            } else {
              if (f.kind === "scalar") {
                out[f.prop] = normalizeDecodedScalar(reader[f.type]());
              } else {
                const SubCls = resolveNestedType(f.refNs, f.refCls);
                out[f.prop] = SubCls.decode(reader, reader.uint32());
              }
            }
          }
          return out;
        };
      }
    }
  }
  return rootNamespaces;
}

function normalizeDecodedScalar(v) {
  if (v && typeof v === "object" && typeof v.toNumber === "function") {
    return v.toNumber();
  }
  return v;
}

function scalarWireType(type) {
  switch (type) {
    case "string":
    case "bytes":
      return 2;
    case "double":
    case "fixed64":
    case "sfixed64":
      return 1;
    case "float":
    case "fixed32":
    case "sfixed32":
      return 5;
    default:
      return 0;
  }
}

function parseDecodeFields(src) {
  const fields = [];
  const caseRegex = /case\s+(\d+):([\s\S]*?)break;/g;
  let m;
  while ((m = caseRegex.exec(src)) !== null) {
    const id = Number(m[1]);
    const body = m[2];

    // Repeated nested message: o.prop.push(x.ns.Cls.decode(e,e.uint32()))
    const repMsg = body.match(/\.([a-zA-Z0-9_]+)\.push\([a-zA-Z0-9_$]+\.([a-zA-Z0-9_]+)\.([a-zA-Z0-9_]+)\.decode\(/);
    if (repMsg) {
      fields.push({ id, prop: repMsg[1], repeated: true, kind: "message", refNs: repMsg[2], refCls: repMsg[3] });
      continue;
    }

    // Repeated scalar: o.prop.push(e.int32())
    const repScalar = body.match(/\.([a-zA-Z0-9_]+)\.push\([a-zA-Z0-9_$]+\.([a-zA-Z0-9_]+)\(\)\)/);
    if (repScalar) {
      fields.push({ id, prop: repScalar[1], repeated: true, kind: "scalar", type: repScalar[2] });
      continue;
    }

    // Single nested message: o.prop=x.ns.Cls.decode(e,e.uint32())
    const singleMsg = body.match(/\.([a-zA-Z0-9_]+)=[a-zA-Z0-9_$]+\.([a-zA-Z0-9_]+)\.([a-zA-Z0-9_]+)\.decode\(/);
    if (singleMsg) {
      fields.push({ id, prop: singleMsg[1], repeated: false, kind: "message", refNs: singleMsg[2], refCls: singleMsg[3] });
      continue;
    }

    // Single scalar: o.prop=e.string()
    const singleScalar = body.match(/\.([a-zA-Z0-9_]+)=[a-zA-Z0-9_$]+\.([a-zA-Z0-9_]+)\(\)/);
    if (singleScalar) {
      fields.push({ id, prop: singleScalar[1], repeated: false, kind: "scalar", type: singleScalar[2] });
    }
  }
  return fields;
}

function parseEncodeFields(src) {
  const fields = [];
  const seen = new Set();

  // 1. Packed repeated scalar: if(null!=t.PROP&&t.PROP.length){e.uint32(TAG).fork();for(...)e.TYPE(t.PROP[...]);e.ldelim()}
  const packedRe =
    /([a-zA-Z0-9_$]+)\.([a-zA-Z0-9_]+)\.length\)\{[a-zA-Z0-9_$]+\.uint32\((\d+)\)\.fork\(\);for\([^)]*\)[a-zA-Z0-9_$]+\.([a-zA-Z0-9_]+)\(/g;
  let m;
  while ((m = packedRe.exec(src)) !== null) {
    const prop = m[2];
    const id = Number(m[3]) >>> 3;
    const type = m[4];
    if (!seen.has(id)) {
      seen.add(id);
      fields.push({ id, prop, repeated: true, kind: "scalar", type });
    }
  }

  // 2. Unpacked repeated scalar: for(...;...<t.PROP.length;...)e.uint32(TAG).TYPE(t.PROP[...])
  const unpackedScalarRe =
    /<[a-zA-Z0-9_$]+\.([a-zA-Z0-9_]+)\.length;[^)]*\)[a-zA-Z0-9_$]+\.uint32\((\d+)\)\.([a-zA-Z0-9_]+)\(/g;
  while ((m = unpackedScalarRe.exec(src)) !== null) {
    const prop = m[1];
    const id = Number(m[2]) >>> 3;
    const type = m[3];
    if (!seen.has(id)) {
      seen.add(id);
      fields.push({ id, prop, repeated: true, kind: "scalar", type });
    }
  }

  // 3. Repeated nested message: [nsVar].NS.CLS.encode(t.PROP[r],e.uint32(TAG).fork()).ldelim()
  const repMsgRe =
    /[a-zA-Z0-9_$]+\.([a-zA-Z0-9_]+)\.([a-zA-Z0-9_]+)\.encode\([a-zA-Z0-9_$]+\.([a-zA-Z0-9_]+)\[[a-zA-Z0-9_$]+\],[a-zA-Z0-9_$]+\.uint32\((\d+)\)\.fork\(\)\)\.ldelim\(\)/g;
  while ((m = repMsgRe.exec(src)) !== null) {
    const refNs = m[1];
    const refCls = m[2];
    const prop = m[3];
    const id = Number(m[4]) >>> 3;
    if (!seen.has(id)) {
      seen.add(id);
      fields.push({ id, prop, repeated: true, kind: "message", refNs, refCls });
    }
  }

  // 4. Single nested message: [nsVar].NS.CLS.encode(t.PROP,e.uint32(TAG).fork()).ldelim()
  const singleMsgRe =
    /[a-zA-Z0-9_$]+\.([a-zA-Z0-9_]+)\.([a-zA-Z0-9_]+)\.encode\([a-zA-Z0-9_$]+\.([a-zA-Z0-9_]+),[a-zA-Z0-9_$]+\.uint32\((\d+)\)\.fork\(\)\)\.ldelim\(\)/g;
  while ((m = singleMsgRe.exec(src)) !== null) {
    const refNs = m[1];
    const refCls = m[2];
    const prop = m[3];
    const id = Number(m[4]) >>> 3;
    if (!seen.has(id)) {
      seen.add(id);
      fields.push({ id, prop, repeated: false, kind: "message", refNs, refCls });
    }
  }

  // 5. Single scalar: Object.hasOwnProperty.call(t,"PROP")&&e.uint32(TAG).TYPE(t.PROP)
  const singleScalarRe =
    /hasOwnProperty\.call\([a-zA-Z0-9_$]+,"([a-zA-Z0-9_]+)"\)&&[a-zA-Z0-9_$]+\.uint32\((\d+)\)\.([a-zA-Z0-9_]+)\(/g;
  while ((m = singleScalarRe.exec(src)) !== null) {
    const prop = m[1];
    const id = Number(m[2]) >>> 3;
    const type = m[3];
    if (!seen.has(id)) {
      seen.add(id);
      fields.push({ id, prop, repeated: false, kind: "scalar", type });
    }
  }

  return fields;
}

export function getProtoRuntime(version = "223") {
  if (runtimeCache.has(version)) return runtimeCache.get(version);
  if (!["223", "reference"].includes(version)) throw new Error(`Unknown runtime version: ${version}`);
  if (version === "reference" && !referenceReady()) throw new Error("Run npm run prepare-reference first");
  const { mainJsPath, subScriptPath } = version === "reference"
    ? { mainJsPath:path.join(referenceDir,"web/game.js"), subScriptPath:path.join(referenceDir,"web/subpackages/script/game.js") }
    : ensureUnpackedAssets();
  const mainJs = fs.readFileSync(mainJsPath, "utf8");
  const scriptJs = fs.readFileSync(subScriptPath, "utf8");

  const mainChunkBody = extractMainChunkBundle(mainJs);
  const virtualModuleNames = [
    "proto_com.js",
    "proto_c2s.js",
    "proto_s2c.js",
    "account_proto.js",
    "schemaLuBan.ts",
  ];
  const extractedModules = {};
  for (const name of virtualModuleNames) {
    extractedModules[name] = extractVirtualModule(scriptJs, name);
  }

  const registry = new Map();
  const instances = new Map();
  const System = {
    register(a, b, c) {
      if (typeof a === "string") {
        registry.set(a, { deps: b, declare: c });
      } else {
        const res = b(() => {}, { meta: { url: "bundle" } });
        if (res && res.execute) res.execute();
      }
    },
  };

  const ctx = {
    System,
    require: () => (o) => typeof o,
    console,
    Uint8Array,
    Int8Array,
    Uint16Array,
    Int16Array,
    Uint32Array,
    Int32Array,
    Float32Array,
    Float64Array,
    ArrayBuffer,
    DataView,
    Buffer,
    Math,
    Object,
    String,
    Number,
    Boolean,
    Array,
    Error,
    TypeError,
    RangeError,
    Symbol,
    Map,
    Set,
    Promise,
    Date,
    RegExp,
    parseInt,
    parseFloat,
    isNaN,
    isFinite,
    encodeURIComponent,
    decodeURIComponent,
  };
  ctx.globalThis = ctx;
  ctx.window = ctx;
  ctx.self = ctx;

  vm.runInNewContext(mainChunkBody, ctx);
  for (const code of Object.values(extractedModules)) {
    vm.runInNewContext(code, ctx);
  }

  registry.set("cc", {
    deps: [],
    declare: (_export) => ({
      setters: [],
      execute() {
        _export({ cclegacy: { _RF: { push() {}, pop() {} } } });
      },
    }),
  });

  function resolveId(base, rel) {
    if (!rel.startsWith(".")) return rel;
    const baseDir = base.slice(0, base.lastIndexOf("/") + 1);
    const parts = (baseDir + rel).split("/");
    const out = [];
    for (const p of parts) {
      if (p === "." || p === "") continue;
      if (p === "..") out.pop();
      else out.push(p);
    }
    return out.join("/").replace("chunks:/_virtual/", "chunks:///_virtual/");
  }

  function loadMod(id) {
    if (instances.has(id)) return instances.get(id).exportsObj;
    const entry = registry.get(id);
    if (!entry) throw new Error("Missing module: " + id);
    const exportsObj = {};
    const subscribers = [];
    instances.set(id, { exportsObj, subscribers });
    const _export = (k, v) => {
      if (typeof k === "object" && k !== null) Object.assign(exportsObj, k);
      else exportsObj[k] = v;
      for (const sub of subscribers) sub(exportsObj);
      return v;
    };
    const decl = entry.declare(_export, { id, meta: { url: id } });
    const setters = decl.setters || [];
    entry.deps.forEach((dep, idx) => {
      const depId = resolveId(id, dep);
      const depInst = loadMod(depId);
      if (setters[idx]) {
        setters[idx](depInst);
        const rec = instances.get(depId);
        if (rec) rec.subscribers.push(setters[idx]);
      }
    });
    if (decl.execute) decl.execute();
    return exportsObj;
  }

  loadMod("chunks:///_virtual/crc32.mjs_cjs=&original=.js");
  loadMod("chunks:///_virtual/minimal.mjs_cjs=&original=.js");
  const crc32 = loadMod("chunks:///_virtual/crc32.js").default;
  const pb = loadMod("chunks:///_virtual/minimal.js").default;
  const Long = loadMod("chunks:///_virtual/index.js").default;
  pb.util.Long = Long;
  pb.configure();

  const comMod = loadMod("chunks:///_virtual/proto_com.js");
  const c2sMod = loadMod("chunks:///_virtual/proto_c2s.js");
  const s2cMod = loadMod("chunks:///_virtual/proto_s2c.js");
  const lubanMod = loadMod("chunks:///_virtual/schemaLuBan.ts");

  const rootNamespaces = {
    common: comMod.common,
    protocol: comMod.protocol,
    Client2Server: c2sMod.Client2Server,
    Server2Client: s2cMod.Server2Client,
  };

  synthesizeBidirectionalCodecs(pb, rootNamespaces);

  // Build OpCode lookup tables
  const c2sByOpCode = new Map();
  const s2cByOpCode = new Map();

  for (const [name, Cls] of Object.entries(rootNamespaces.common)) {
    if (Cls?.N?.OpCode !== undefined) {
      if (name === "HeartBeatReqInfo") c2sByOpCode.set(Cls.N.OpCode, { name, Cls, ns: "common" });
      if (name === "HeartBeatAckInfo") s2cByOpCode.set(Cls.N.OpCode, { name, Cls, ns: "common" });
      else if (!s2cByOpCode.has(Cls.N.OpCode)) s2cByOpCode.set(Cls.N.OpCode, { name, Cls, ns: "common" });
    }
  }
  for (const [name, Cls] of Object.entries(rootNamespaces.Client2Server)) {
    if (Cls?.N?.OpCode !== undefined) {
      c2sByOpCode.set(Cls.N.OpCode, { name, Cls, ns: "Client2Server" });
    }
  }
  for (const [name, Cls] of Object.entries(rootNamespaces.Server2Client)) {
    if (Cls?.N?.OpCode !== undefined) {
      s2cByOpCode.set(Cls.N.OpCode, { name, Cls, ns: "Server2Client" });
    }
  }

  function writeUint16BE(buf, offset, val) {
    buf[offset] = (val >>> 8) & 0xff;
    buf[offset + 1] = val & 0xff;
  }
  function writeInt32BE(buf, offset, val) {
    buf[offset] = (val >>> 24) & 0xff;
    buf[offset + 1] = (val >>> 16) & 0xff;
    buf[offset + 2] = (val >>> 8) & 0xff;
    buf[offset + 3] = val & 0xff;
  }
  function readUint16BE(buf, offset) {
    return (buf[offset] << 8) | buf[offset + 1];
  }
  function readInt32BE(buf, offset) {
    return (buf[offset] << 24) | (buf[offset + 1] << 16) | (buf[offset + 2] << 8) | buf[offset + 3];
  }
  function writeCRC32LE(buf, offset, crcVal) {
    buf[offset] = crcVal & 0xff;
    buf[offset + 1] = (crcVal >>> 8) & 0xff;
    buf[offset + 2] = (crcVal >>> 16) & 0xff;
    buf[offset + 3] = (crcVal >>> 24) & 0xff;
  }
  function readCRC32LE(buf, offset) {
    return (
      (buf[offset] |
        (buf[offset + 1] << 8) |
        (buf[offset + 2] << 16) |
        (buf[offset + 3] << 24)) |
      0
    );
  }

  /**
   * Exact binary framing matching `Net.prototype.sendMsg` in `net.ts`
   */
  function packC2SFrame(Cls, payload = {}, msgNo = 0, lastRecvMsgNo = 0) {
    const opCode = Cls.N.OpCode;
    const header = new Uint8Array(10);
    const actualMsgNo = opCode === 1001 ? 0 : msgNo;
    writeUint16BE(header, 0, opCode);
    writeInt32BE(header, 2, actualMsgNo);
    writeInt32BE(header, 6, lastRecvMsgNo);

    const writer = pb.Writer.create();
    writer.bytes(header);
    const inst = payload instanceof Cls ? payload : new Cls(payload);
    const bodyWithHdr = Cls.encode(inst, writer).finish();
    bodyWithHdr[0] = 3; // msg_version = 3

    const crc = crc32.buf(bodyWithHdr);
    const frame = new Uint8Array(bodyWithHdr.length + 4);
    frame.set(bodyWithHdr);
    writeCRC32LE(frame, bodyWithHdr.length, crc);
    return frame;
  }

  /**
   * Unpack a Client->Server binary frame and verify version + CRC32
   */
  function unpackC2SFrame(rawBuf) {
    const buf = rawBuf instanceof Uint8Array ? rawBuf : new Uint8Array(rawBuf);
    if (buf.length < 15) {
      throw new Error(`C2S frame too short (${buf.length} bytes)`);
    }
    const version = buf[0];
    if (version !== 3) {
      throw new Error(`Unexpected C2S msg_version: ${version}`);
    }
    const bodyWithHdr = buf.subarray(0, buf.length - 4);
    const expectedCrc = crc32.buf(bodyWithHdr) | 0;
    const actualCrc = readCRC32LE(buf, buf.length - 4);
    const crcValid = expectedCrc === actualCrc;

    const opCode = readUint16BE(buf, 1);
    const msgNo = readInt32BE(buf, 3);
    const ackNo = readInt32BE(buf, 7);

    const meta = c2sByOpCode.get(opCode);
    let data = null;
    if (meta && meta.Cls.decode) {
      const reader = pb.Reader.create(bodyWithHdr);
      reader.skip(11);
      data = meta.Cls.decode(reader);
    }
    return {
      version,
      opCode,
      msgNo,
      ackNo,
      crc: actualCrc,
      crcValid,
      name: meta ? meta.name : `UnknownOp_${opCode}`,
      data,
    };
  }

  /**
   * Exact binary framing matching `Net.prototype.onReceiveMsg` in `net.ts`
   */
  function packS2CFrame(Cls, payload = {}, msgNo = 0) {
    const opCode = Cls.N.OpCode;
    const inst = payload instanceof Cls ? payload : new Cls(payload);
    const pbBytes = Cls.encode(inst, pb.Writer.create()).finish();

    if (opCode === 1002) {
      // HeartBeatAckInfo special 3-byte header: [255, 0x03, 0xEA]
      const frame = new Uint8Array(3 + pbBytes.length);
      frame[0] = 255;
      writeUint16BE(frame, 1, 1002);
      frame.set(pbBytes, 3);
      return frame;
    }

    const frame = new Uint8Array(6 + pbBytes.length);
    writeInt32BE(frame, 0, msgNo);
    writeUint16BE(frame, 4, opCode);
    frame.set(pbBytes, 6);
    return frame;
  }

  function unpackS2CFrame(rawBuf) {
    const buf = rawBuf instanceof Uint8Array ? rawBuf : new Uint8Array(rawBuf);
    if (buf.length < 3) {
      throw new Error(`S2C frame too short (${buf.length} bytes)`);
    }
    let opCode;
    let msgNo = -1;
    let skipBytes = 6;
    if (buf[0] === 255 && readUint16BE(buf, 1) === 1002) {
      opCode = 1002;
      skipBytes = 3;
    } else {
      msgNo = readInt32BE(buf, 0);
      opCode = readUint16BE(buf, 4);
      skipBytes = 6;
    }
    const meta = s2cByOpCode.get(opCode);
    let data = null;
    if (meta && meta.Cls.decode) {
      const reader = pb.Reader.create(buf);
      reader.skip(skipBytes);
      data = meta.Cls.decode(reader);
    }
    return {
      opCode,
      msgNo,
      name: meta ? meta.name : `UnknownOp_${opCode}`,
      data,
    };
  }

  /**
   * Build self-contained JS bundle for the browser so the Web client runs the exact
   * same original binary protobuf classes, OpCodes, Long, and CRC32 framing!
   */
  function buildBrowserProtoBundle() {
    // Only extract the exact low-level runtime modules needed from mainChunkBody (crc32, long, minimal)
    const neededMainVirtuals = [
      "cjs-loader.mjs",
      "crc32.js",
      "crc32.mjs_cjs=&original=.js",
      "index-minimal.js",
      "index.js",
      "index2.js",
      "index3.js",
      "index4.js",
      "index5.js",
      "index6.js",
      "index7.js",
      "index8.js",
      "longbits.js",
      "minimal.js",
      "minimal.mjs_cjs=&original=.js",
      "minimal2.js",
      "reader_buffer.js",
      "reader.js",
      "roots.js",
      "rpc.js",
      "service.js",
      "writer_buffer.js",
      "writer.js",
    ];

    const subChunks = [];
    for (const vname of neededMainVirtuals) {
      const mStart = mainChunkBody.indexOf(`System.register("chunks:///_virtual/${vname}"`);
      if (mStart === -1) continue;
      const mNext = mainChunkBody.indexOf(`System.register("chunks:///_virtual/`, mStart + 20);
      // In mainChunkBody, the last virtual module is followed by `}\n  };\n});`
      let slice = mNext !== -1 ? mainChunkBody.slice(mStart, mNext) : mainChunkBody.slice(mStart);
      if (mNext === -1) {
        const closeIdx = slice.lastIndexOf("});");
        if (closeIdx !== -1) {
          // Strip outer wrapper closing braces
          const prevClose = slice.lastIndexOf("});", closeIdx - 1);
          if (prevClose !== -1) slice = slice.slice(0, prevClose + 3);
        }
      }
      subChunks.push(slice);
    }

    return `(function(global){
  "use strict";
  var _typeof2 = function(o){ return typeof o; };
  var registry = new Map();
  var instances = new Map();
  var System = {
    register: function(a, b, c) {
      if (typeof a === "string") {
        registry.set(a, { deps: b, declare: c });
      }
    }
  };
  registry.set("cc", {
    deps: [],
    declare: function(_export) {
      return { setters: [], execute: function(){ _export({ cclegacy: { _RF: { push: function(){}, pop: function(){} } } }); } };
    }
  });
  ${subChunks.join("\n")}
  ${extractedModules["proto_com.js"]}
  ${extractedModules["proto_c2s.js"]}
  ${extractedModules["proto_s2c.js"]}

  function resolveId(base, rel) {
    if (rel.indexOf(".") !== 0) return rel;
    var baseDir = base.slice(0, base.lastIndexOf("/") + 1);
    var parts = (baseDir + rel).split("/");
    var out = [];
    for (var i = 0; i < parts.length; i++) {
      var p = parts[i];
      if (p === "." || p === "") continue;
      if (p === "..") out.pop();
      else out.push(p);
    }
    return out.join("/").replace("chunks:/_virtual/", "chunks:///_virtual/");
  }
  function loadMod(id) {
    if (instances.has(id)) return instances.get(id).exportsObj;
    var entry = registry.get(id);
    if (!entry) throw new Error("Missing module: " + id);
    var exportsObj = {};
    var subscribers = [];
    instances.set(id, { exportsObj: exportsObj, subscribers: subscribers });
    var _export = function(k, v) {
      if (typeof k === "object" && k !== null) Object.assign(exportsObj, k);
      else exportsObj[k] = v;
      for (var i = 0; i < subscribers.length; i++) subscribers[i](exportsObj);
      return v;
    };
    var decl = entry.declare(_export, { id: id, meta: { url: id } });
    var setters = decl.setters || [];
    entry.deps.forEach(function(dep, idx) {
      var depId = resolveId(id, dep);
      var depInst = loadMod(depId);
      if (setters[idx]) {
        setters[idx](depInst);
        var rec = instances.get(depId);
        if (rec) rec.subscribers.push(setters[idx]);
      }
    });
    if (decl.execute) decl.execute();
    return exportsObj;
  }

  loadMod("chunks:///_virtual/crc32.mjs_cjs=&original=.js");
  loadMod("chunks:///_virtual/minimal.mjs_cjs=&original=.js");
  var crc32 = loadMod("chunks:///_virtual/crc32.js").default;
  var pb = loadMod("chunks:///_virtual/minimal.js").default;
  var Long = loadMod("chunks:///_virtual/index.js").default;
  pb.util.Long = Long;
  pb.configure();

  var comMod = loadMod("chunks:///_virtual/proto_com.js");
  var c2sMod = loadMod("chunks:///_virtual/proto_c2s.js");
  var s2cMod = loadMod("chunks:///_virtual/proto_s2c.js");

  var s2cByOpCode = new Map();
  Object.keys(comMod.common).forEach(function(k){
    var Cls = comMod.common[k];
    if (Cls && Cls.N && Cls.N.OpCode !== undefined) s2cByOpCode.set(Cls.N.OpCode, { name: k, Cls: Cls });
  });
  Object.keys(s2cMod.Server2Client).forEach(function(k){
    var Cls = s2cMod.Server2Client[k];
    if (Cls && Cls.N && Cls.N.OpCode !== undefined) s2cByOpCode.set(Cls.N.OpCode, { name: k, Cls: Cls });
  });

  function writeUint16BE(buf, offset, val) {
    buf[offset] = (val >>> 8) & 255;
    buf[offset + 1] = val & 255;
  }
  function writeInt32BE(buf, offset, val) {
    buf[offset] = (val >>> 24) & 255;
    buf[offset + 1] = (val >>> 16) & 255;
    buf[offset + 2] = (val >>> 8) & 255;
    buf[offset + 3] = val & 255;
  }
  function readUint16BE(buf, offset) {
    return (buf[offset] << 8) | buf[offset + 1];
  }
  function readInt32BE(buf, offset) {
    return (buf[offset] << 24) | (buf[offset + 1] << 16) | (buf[offset + 2] << 8) | buf[offset + 3];
  }
  function writeCRC32LE(buf, offset, crcVal) {
    buf[offset] = crcVal & 255;
    buf[offset + 1] = (crcVal >>> 8) & 255;
    buf[offset + 2] = (crcVal >>> 16) & 255;
    buf[offset + 3] = (crcVal >>> 24) & 255;
  }

  function packC2SFrame(Cls, payload, msgNo, lastRecvMsgNo) {
    var opCode = Cls.N.OpCode;
    var header = new Uint8Array(10);
    var actualMsgNo = opCode === 1001 ? 0 : msgNo;
    writeUint16BE(header, 0, opCode);
    writeInt32BE(header, 2, actualMsgNo);
    writeInt32BE(header, 6, lastRecvMsgNo);
    var writer = pb.Writer.create();
    writer.bytes(header);
    var inst = payload instanceof Cls ? payload : new Cls(payload || {});
    var bodyWithHdr = Cls.encode(inst, writer).finish();
    bodyWithHdr[0] = 3;
    var crc = crc32.buf(bodyWithHdr);
    var frame = new Uint8Array(bodyWithHdr.length + 4);
    frame.set(bodyWithHdr);
    writeCRC32LE(frame, bodyWithHdr.length, crc);
    return { frame: frame, opCode: opCode, msgNo: actualMsgNo, ackNo: lastRecvMsgNo, crc: crc | 0 };
  }

  function unpackS2CFrame(rawBuf) {
    var buf = rawBuf instanceof Uint8Array ? rawBuf : new Uint8Array(rawBuf);
    var opCode, msgNo = -1, skipBytes = 6;
    if (buf[0] === 255 && readUint16BE(buf, 1) === 1002) {
      opCode = 1002;
      skipBytes = 3;
    } else {
      msgNo = readInt32BE(buf, 0);
      opCode = readUint16BE(buf, 4);
      skipBytes = 6;
    }
    var meta = s2cByOpCode.get(opCode);
    var data = null;
    if (meta && meta.Cls.decode) {
      var reader = pb.Reader.create(buf);
      reader.skip(skipBytes);
      data = meta.Cls.decode(reader);
    }
    return { opCode: opCode, msgNo: msgNo, name: meta ? meta.name : ("UnknownOp_" + opCode), data: data };
  }

  global.MGHD_PROTO = {
    Long: Long,
    pb: pb,
    crc32: crc32,
    common: comMod.common,
    protocol: comMod.protocol,
    Client2Server: c2sMod.Client2Server,
    Server2Client: s2cMod.Server2Client,
    s2cByOpCode: s2cByOpCode,
    packC2SFrame: packC2SFrame,
    unpackS2CFrame: unpackS2CFrame
  };
})(typeof window !== "undefined" ? window : globalThis);`;
  }

  const runtime = {
    pb,
    Long,
    crc32,
    common: rootNamespaces.common,
    protocol: rootNamespaces.protocol,
    Client2Server: rootNamespaces.Client2Server,
    Server2Client: rootNamespaces.Server2Client,
    cfg: lubanMod.cfg,
    c2sByOpCode,
    s2cByOpCode,
    packC2SFrame,
    unpackC2SFrame,
    packS2CFrame,
    unpackS2CFrame,
    buildBrowserProtoBundle,
  };
  runtimeCache.set(version, runtime);
  return runtime;
}
