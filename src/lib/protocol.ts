// MessagePack 编解码工具
import { encode, decode } from "@msgpack/msgpack";
import { ClientMessage, ServerMessage } from "./messages";

// 将各种格式的二进制数据转换为 Uint8Array
export function toUint8Array(data: unknown): Uint8Array {
  if (data instanceof Uint8Array) {
    return data;
  }
  if (data instanceof ArrayBuffer) {
    return new Uint8Array(data);
  }
  if (ArrayBuffer.isView(data)) {
    return new Uint8Array(data.buffer, data.byteOffset, data.byteLength);
  }
  if (Array.isArray(data)) {
    return new Uint8Array(data as number[]);
  }
  throw new Error("Cannot convert to Uint8Array");
}

// 编码客户端消息为 MessagePack 二进制
export function encodeClientMessage(msg: ClientMessage): Uint8Array {
  return encode(msg);
}

// 解码 MessagePack 二进制为服务器消息
export function decodeServerMessage(data: ArrayBuffer | Uint8Array): ServerMessage {
  const bytes = data instanceof ArrayBuffer ? new Uint8Array(data) : data;
  const decoded = decode(bytes) as Record<string, unknown>;

  // 处理二进制数据字段
  if (decoded.type === "pty_out" && decoded.data) {
    decoded.data = toUint8Array(decoded.data);
  } else if (decoded.type === "screen_image" && decoded.data) {
    const imgData = decoded.data as Record<string, unknown>;
    if (imgData.data) {
      imgData.data = toUint8Array(imgData.data);
    }
  }

  return decoded as ServerMessage;
}

// 将服务器消息转换为可读的 JSON 格式（用于显示）
export function serverMessageToJson(msg: ServerMessage): string {
  // 转换 Uint8Array 为可读格式
  const serializable: Record<string, unknown> = { type: msg.type };

  switch (msg.type) {
    case "pty_out":
      serializable.data = {
        bytes: msg.data.length,
        preview: bytesToPreview(msg.data, 50),
      };
      break;
    case "screen_image":
      serializable.data = {
        format: msg.data.format,
        bytes: msg.data.data.length,
      };
      break;
    case "notification":
      serializable.data = msg.data;
      break;
    case "get_input":
      serializable.data = msg.data;
      break;
    case "asr_result":
      serializable.data = msg.data;
      break;
    case "choices":
      serializable.data = msg.data;
      break;
    case "status":
      serializable.data = msg.data;
      break;
  }

  return JSON.stringify(serializable, null, 2);
}

// 将字节数组转为预览字符串
export function bytesToPreview(data: unknown, maxLen: number): string {
  try {
    const bytes = toUint8Array(data);
    const decoder = new TextDecoder("utf-8", { fatal: false });
    const text = decoder.decode(bytes.slice(0, maxLen));
    // 过滤不可打印字符
    return text.replace(/[^\x20-\x7E]/g, ".");
  } catch {
    return String(data);
  }
}

// 计算音频数据块的时长（假设 16kHz, 16-bit PCM, mono）
export function calculateAudioDuration(bytes: Uint8Array): number {
  // 每个采样点 2 bytes (16-bit), 16000 Hz
  const samples = bytes.length / 2;
  return samples / 16000; // 秒
}

// 通知级别对应颜色
export function notificationLevelColor(
  level: string,
  customColor?: number
): string {
  const colors: Record<string, string> = {
    info: "#3498db",
    success: "#27ae60",
    warning: "#f39c12",
    error: "#e74c3c",
  };

  if (level === "custom" && customColor !== undefined) {
    // RGB big-endian to CSS color
    const r = (customColor >> 16) & 0xff;
    const g = (customColor >> 8) & 0xff;
    const b = customColor & 0xff;
    return `rgb(${r}, ${g}, ${b})`;
  }

  return colors[level] || colors.info;
}