// 消息类型定义 - 与 VibeKeys firmware protocol.rs 对应

// 通知级别
export type NotificationLevel = "info" | "success" | "warning" | "error" | "custom";

// 图片格式
export type ImageFormat = "png" | "jpeg" | "gif";

// ========== 客户端 -> 服务器消息 ==========

export type ClientMessage =
  | { type: "sync"; data: Record<string, never> }
  | { type: "pty_in"; data: Uint8Array }
  | { type: "voice_input_start"; data: { sample_rate?: number } }
  | { type: "voice_input_chunk"; data: Uint8Array }
  | { type: "voice_input_end"; data: Record<string, never> }
  | { type: "input_text"; data: string }
  | { type: "choice"; data: { index: number } }
  | {
      type: "choices";
      data: { index: number[]; custom_input?: string | null; multi_select: boolean };
    }
  | { type: "change_dir"; data: string };

// 客户端消息构造函数
export const ClientMessageFactory = {
  sync(): ClientMessage {
    return { type: "sync", data: {} };
  },

  ptyInput(text: string): ClientMessage {
    return { type: "pty_in", data: new TextEncoder().encode(text) };
  },

  ptyInputBytes(bytes: Uint8Array): ClientMessage {
    return { type: "pty_in", data: bytes };
  },

  voiceInputStart(sampleRate?: number): ClientMessage {
    return { type: "voice_input_start", data: { sample_rate: sampleRate } };
  },

  voiceInputChunk(bytes: Uint8Array): ClientMessage {
    return { type: "voice_input_chunk", data: bytes };
  },

  voiceInputEnd(): ClientMessage {
    return { type: "voice_input_end", data: {} };
  },

  inputText(text: string): ClientMessage {
    return { type: "input_text", data: text };
  },

  choice(index: number): ClientMessage {
    return { type: "choice", data: { index } };
  },

  choices(
    indices: number[],
    customInput?: string | null,
    multiSelect: boolean = false
  ): ClientMessage {
    return {
      type: "choices",
      data: { index: indices, custom_input: customInput, multi_select: multiSelect },
    };
  },

  changeDir(path: string): ClientMessage {
    return { type: "change_dir", data: path };
  },
};

// ========== 服务器 -> 客户端消息 ==========

export interface NotificationData {
  level: NotificationLevel;
  message: string;
  title?: string;
  color?: number; // RGB big-endian: 0xRRGGBB
}

export interface ScreenImageData {
  data: Uint8Array;
  format: ImageFormat;
}

export interface GetInputData {
  prompt: string;
}

export interface ChoicesData {
  id?: string;
  title: string;
  options: string[];
  multi_select: boolean;
  allow_custom_input: boolean;
}

export type ServerMessage =
  | { type: "pty_out"; data: Uint8Array }
  | { type: "screen_image"; data: ScreenImageData }
  | { type: "notification"; data: NotificationData }
  | { type: "get_input"; data: GetInputData }
  | { type: "asr_result"; data: string }
  | { type: "choices"; data: ChoicesData }
  | { type: "status"; data: string };

// ========== UI 状态类型 ==========

export interface MessageLogEntry {
  id: string;
  timestamp: Date;
  message: ServerMessage;
  raw?: Uint8Array; // 原始数据，用于调试
}

// 串口事件日志条目
export interface SerialLogEntry {
  id: string;
  timestamp: Date;
  event: string; // SerialEvent 类型名称
  rawCommand?: string; // 原始命令字符串
}

export interface ConnectionState {
  connected: boolean;
  url: string;
  error?: string;
}