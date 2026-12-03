import crypto from 'node:crypto';
import type { IncomingMessage } from 'node:http';
import type { Socket } from 'node:net';
import type { Duplex } from 'node:stream';

const WS_GUID = '258EAFA5-E914-47DA-95CA-C5AB0DC85B11';
const MAX_PAYLOAD_BYTES = 512 * 1024; // 512 KB (plenty for largest WebRTC SDP)
const HEARTBEAT_INTERVAL_MS = 25_000;

export class MiniWebSocket {
  private socket: Duplex;
  private recvBuf: Buffer = Buffer.alloc(0);
  private fragments: Buffer[] = [];
  private fragmentBytes = 0;
  private closed = false;
  private alive = true;
  private heartbeatTimer: ReturnType<typeof setInterval> | null = null;

  public onMessage: ((text: string) => void) | null = null;
  public onClose: (() => void) | null = null;

  constructor(socket: Duplex, initialHead?: Buffer) {
    this.socket = socket;
    const netSocket = socket as Socket;
    if (typeof netSocket.setNoDelay === 'function') {
      netSocket.setNoDelay(true);
    }
    if (typeof netSocket.setKeepAlive === 'function') {
      netSocket.setKeepAlive(true, 30_000);
    }

    socket.on('data', (chunk: Buffer) => {
      this.handleData(chunk);
    });
    socket.on('close', () => {
      this.finalizeClose();
    });
    socket.on('end', () => {
      this.finalizeClose();
    });
    socket.on('error', () => {
      this.finalizeClose();
    });

    this.heartbeatTimer = setInterval(() => {
      if (this.closed) return;
      if (!this.alive) {
        this.close(1001, 'Ping timeout');
        return;
      }
      this.alive = false;
      this.sendFrame(0x9, Buffer.alloc(0));
    }, HEARTBEAT_INTERVAL_MS);

    if (initialHead && initialHead.length > 0) {
      this.handleData(initialHead);
    }
  }

  public get isOpen(): boolean {
    return !this.closed && this.socket.writable;
  }

  public send(data: string | Record<string, unknown>): void {
    if (!this.isOpen) return;
    const str = typeof data === 'string' ? data : JSON.stringify(data);
    const payload = Buffer.from(str, 'utf8');
    this.sendFrame(0x1, payload);
  }

  public close(code = 1000, reason = ''): void {
    if (this.closed) return;
    const reasonBuf = Buffer.from(reason.slice(0, 120), 'utf8');
    const payload = Buffer.alloc(2 + reasonBuf.length);
    payload.writeUInt16BE(code, 0);
    reasonBuf.copy(payload, 2);
    this.sendFrame(0x8, payload);
    this.finalizeClose();
    setTimeout(() => {
      if (!this.socket.destroyed) {
        this.socket.destroy();
      }
    }, 250);
  }

  private finalizeClose(): void {
    if (this.closed) return;
    this.closed = true;
    if (this.heartbeatTimer) {
      clearInterval(this.heartbeatTimer);
      this.heartbeatTimer = null;
    }
    this.fragments = [];
    this.recvBuf = Buffer.alloc(0);
    if (!this.socket.destroyed) {
      try {
        this.socket.end();
      } catch {
        // Ignore socket teardown errors
      }
    }
    this.onClose?.();
  }

  private sendFrame(opcode: number, payload: Buffer): void {
    if (this.closed || !this.socket.writable) return;
    const len = payload.length;
    let header: Buffer;

    if (len < 126) {
      header = Buffer.alloc(2);
      header[0] = 0x80 | (opcode & 0x0f);
      header[1] = len;
    } else if (len < 65536) {
      header = Buffer.alloc(4);
      header[0] = 0x80 | (opcode & 0x0f);
      header[1] = 126;
      header.writeUInt16BE(len, 2);
    } else {
      header = Buffer.alloc(10);
      header[0] = 0x80 | (opcode & 0x0f);
      header[1] = 127;
      header.writeBigUInt64BE(BigInt(len), 2);
    }

    try {
      this.socket.write(Buffer.concat([header, payload]));
    } catch {
      this.finalizeClose();
    }
  }

  private handleData(chunk: Buffer): void {
    if (this.closed) return;
    this.alive = true;
    this.recvBuf = this.recvBuf.length === 0 ? chunk : Buffer.concat([this.recvBuf, chunk]);

    while (this.recvBuf.length >= 2 && !this.closed) {
      const byte0 = this.recvBuf[0];
      const byte1 = this.recvBuf[1];
      const fin = (byte0 & 0x80) !== 0;
      const rsv = byte0 & 0x70;
      const opcode = byte0 & 0x0f;
      const masked = (byte1 & 0x80) !== 0;
      let len = byte1 & 0x7f;
      let offset = 2;

      if (rsv !== 0) {
        this.close(1002, 'Unsupported RSV bits');
        return;
      }

      if (len === 126) {
        if (this.recvBuf.length < 4) return;
        len = this.recvBuf.readUInt16BE(2);
        offset = 4;
      } else if (len === 127) {
        if (this.recvBuf.length < 10) return;
        const bigLen = this.recvBuf.readBigUInt64BE(2);
        if (bigLen > BigInt(MAX_PAYLOAD_BYTES)) {
          this.close(1009, 'Payload too large');
          return;
        }
        len = Number(bigLen);
        offset = 10;
      }

      if (len > MAX_PAYLOAD_BYTES) {
        this.close(1009, 'Payload too large');
        return;
      }

      const maskLen = masked ? 4 : 0;
      const totalFrameLen = offset + maskLen + len;
      if (this.recvBuf.length < totalFrameLen) {
        return;
      }

      const payload = Buffer.from(
        this.recvBuf.subarray(offset + maskLen, totalFrameLen),
      );
      if (masked) {
        const mask = this.recvBuf.subarray(offset, offset + 4);
        for (let i = 0; i < payload.length; i++) {
          payload[i] ^= mask[i & 3];
        }
      }

      this.recvBuf = this.recvBuf.subarray(totalFrameLen);

      // Control frames (Close 0x8, Ping 0x9, Pong 0xA)
      if (opcode === 0x8) {
        this.close(1000, 'Normal closure');
        return;
      }
      if (opcode === 0x9) {
        this.sendFrame(0x0a, payload);
        continue;
      }
      if (opcode === 0x0a) {
        this.alive = true;
        continue;
      }

      // Data frames (Text 0x1, Binary 0x2, Continuation 0x0)
      if (opcode === 0x1 || opcode === 0x2 || opcode === 0x0) {
        if (this.fragmentBytes + payload.length > MAX_PAYLOAD_BYTES) {
          this.close(1009, 'Message too large');
          return;
        }
        this.fragments.push(payload);
        this.fragmentBytes += payload.length;

        if (fin) {
          const full =
            this.fragments.length === 1
              ? this.fragments[0]
              : Buffer.concat(this.fragments);
          this.fragments = [];
          this.fragmentBytes = 0;
          const text = full.toString('utf8');
          try {
            this.onMessage?.(text);
          } catch (err) {
            console.error('[Cinema WS] message handler error:', err);
          }
        }
      } else {
        this.close(1003, 'Unsupported opcode');
        return;
      }
    }
  }
}

export function acceptWebSocketUpgrade(
  req: IncomingMessage,
  socket: Duplex,
  head: Buffer,
): MiniWebSocket | null {
  const upgrade = req.headers.upgrade?.toLowerCase();
  const key = req.headers['sec-websocket-key'];
  if (upgrade !== 'websocket' || typeof key !== 'string' || !key.trim()) {
    socket.write('HTTP/1.1 400 Bad Request\r\n\r\n');
    socket.destroy();
    return null;
  }

  const acceptKey = crypto
    .createHash('sha1')
    .update(key.trim() + WS_GUID)
    .digest('base64');

  const responseHeaders = [
    'HTTP/1.1 101 Switching Protocols',
    'Upgrade: websocket',
    'Connection: Upgrade',
    `Sec-WebSocket-Accept: ${acceptKey}`,
    '\r\n',
  ].join('\r\n');

  socket.write(responseHeaders);
  return new MiniWebSocket(socket, head);
}

export function rejectUpgrade(socket: Duplex, statusCode: number, message: string): void {
  try {
    socket.write(
      `HTTP/1.1 ${statusCode} ${message}\r\nConnection: close\r\nContent-Type: text/plain\r\n\r\n${message}`,
    );
  } catch {
    // Ignore write failure
  }
  socket.destroy();
}
