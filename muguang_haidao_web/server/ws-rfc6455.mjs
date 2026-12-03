import crypto from 'node:crypto';

// Minimal binary WebSocket transport: masked client frames, fragmentation, control frames.
export function acceptWebSocket(req, socket, head, onMessage) {
  const key = req.headers['sec-websocket-key'];
  if (req.method !== 'GET' || req.headers.upgrade?.toLowerCase() !== 'websocket' || req.headers['sec-websocket-version'] !== '13' || !key) {
    socket.end('HTTP/1.1 400 Bad Request\r\nConnection: close\r\n\r\n'); return;
  }
  const accept = crypto.createHash('sha1').update(key + '258EAFA5-E914-47DA-95CA-C5AB0DC85B11').digest('base64');
  socket.write('HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ' + accept + '\r\n\r\n');
  let buffer = Buffer.alloc(0), fragments = [], fragmented = false, fragmentSize = 0;
  const limit = 1024 * 1024;
  const send = (opcode, data = Buffer.alloc(0)) => {
    if (socket.destroyed) return;
    data = Buffer.from(data); let header;
    if (data.length < 126) { header = Buffer.from([0x80 | opcode, data.length]); }
    else if (data.length <= 65535) { header = Buffer.alloc(4); header[0] = 0x80 | opcode; header[1] = 126; header.writeUInt16BE(data.length, 2); }
    else { header = Buffer.alloc(10); header[0] = 0x80 | opcode; header[1] = 127; header.writeBigUInt64BE(BigInt(data.length), 2); }
    socket.write(Buffer.concat([header, data]));
  };
  const close = (code = 1002) => { let b = Buffer.alloc(2); b.writeUInt16BE(code); send(8, b); socket.end(); };
  const receive = (chunk) => {
    buffer = Buffer.concat([buffer, chunk]);
    while (buffer.length >= 2) {
      let b0 = buffer[0], b1 = buffer[1], fin = !!(b0 & 128), op = b0 & 15, len = b1 & 127, pos = 2;
      if ((b0 & 112) || !(b1 & 128)) return close();
      if (len === 126) { if (buffer.length < 4) return; len = buffer.readUInt16BE(2); pos = 4; }
      else if (len === 127) { if (buffer.length < 10) return; let n = buffer.readBigUInt64BE(2); if (n > BigInt(limit)) return close(1009); len = Number(n); pos = 10; }
      if (len > limit || fragmentSize + len > limit) return close(1009);
      if (op >= 8 && (!fin || len > 125)) return close();
      if (buffer.length < pos + 4 + len) return;
      let mask = buffer.subarray(pos, pos + 4); pos += 4;
      let data = Buffer.alloc(len); for (let i = 0; i < len; i++) data[i] = buffer[pos + i] ^ mask[i % 4];
      buffer = buffer.subarray(pos + len);
      if (op === 8) { send(8, data); socket.end(); return; }
      if (op === 9) { send(10, data); continue; }
      if (op === 10) continue;
      if (op === 2 && !fragmented) { if (fin) onMessage(data, send, close); else { fragmented = true; fragments = [data]; fragmentSize = len; } }
      else if (op === 0 && fragmented) { fragments.push(data); fragmentSize += len; if (fin) { let all = Buffer.concat(fragments); fragmented = false; fragments = []; fragmentSize = 0; onMessage(all, send, close); } }
      else return close(op === 1 ? 1003 : 1002);
    }
  };
  socket.on('data', receive); socket.on('error', () => {});
  if (head?.length) receive(head);
  return { send, close };
}
