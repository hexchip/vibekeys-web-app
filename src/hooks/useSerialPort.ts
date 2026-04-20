// Serial Port 连接管理 hook
"use client";

import { useCallback, useRef, useState, useEffect } from "react";
import { InputEvent, SerialProtocolParser, createSerialParser } from "@/lib/inputEvent";

export interface SerialPortInfo {
  vendorId?: number;
  productId?: number;
  manufacturer?: string;
  product?: string;
}

export interface SerialConnectionState {
  connected: boolean;
  portInfo?: SerialPortInfo;
  error?: string;
}

export interface UseSerialPortOptions {
  onEvent?: (event: InputEvent, rawCommand: string) => void;
  onConnect?: () => void;
  onDisconnect?: () => void;
  onError?: (error: string) => void;
}

export function useSerialPort(options?: UseSerialPortOptions) {
  const [state, setState] = useState<SerialConnectionState>({
    connected: false,
  });

  const portRef = useRef<SerialPort | null>(null);
  const readerRef = useRef<ReadableStreamDefaultReader<Uint8Array> | null>(null);
  const parserRef = useRef<SerialProtocolParser>(createSerialParser());
  const readingRef = useRef<boolean>(false);

  // 更新回调 refs
  const eventCallbackRef = useRef(options?.onEvent);
  const connectCallbackRef = useRef(options?.onConnect);
  const disconnectCallbackRef = useRef(options?.onDisconnect);
  const errorCallbackRef = useRef(options?.onError);

  useEffect(() => {
    eventCallbackRef.current = options?.onEvent;
    connectCallbackRef.current = options?.onConnect;
    disconnectCallbackRef.current = options?.onDisconnect;
    errorCallbackRef.current = options?.onError;
  }, [options?.onEvent, options?.onConnect, options?.onDisconnect, options?.onError]);

  // 检查 Web Serial API 是否可用
  const isAvailable = useCallback(() => {
    return "serial" in navigator;
  }, []);

  // 连接到串口设备
  const connect = useCallback(async (baudRate: number = 115200) => {
    if (!isAvailable()) {
      const errorMsg = "Web Serial API is not available in this browser";
      setState({ connected: false, error: errorMsg });
      errorCallbackRef.current?.(errorMsg);
      return false;
    }

    try {
      // 请求用户选择串口设备
      const port = await navigator.serial.requestPort();

      // 打开串口
      await port.open({ baudRate });

      // 获取设备信息
      const info = port.getInfo();
      const portInfo: SerialPortInfo = {
        vendorId: info.usbVendorId,
        productId: info.usbProductId,
      };

      portRef.current = port;
      parserRef.current.reset();
      readingRef.current = true;

      console.log("[Serial] Connected successfully, port info:", portInfo);

      setState({ connected: true, portInfo, error: undefined });
      connectCallbackRef.current?.();

      // 开始读取数据
      readLoop();

      return true;
    } catch (err) {
      const errorMsg = err instanceof Error ? err.message : "Failed to connect";
      setState({ connected: false, error: errorMsg });
      errorCallbackRef.current?.(errorMsg);
      return false;
    }
  }, [isAvailable]);

  // 读取数据循环
  const readLoop = useCallback(async () => {
    const port = portRef.current;
    if (!port || !readingRef.current) {
      console.log("[Serial] readLoop: port or reading flag is false, exiting");
      return;
    }

    console.log("[Serial] readLoop started, waiting for data...");

    try {
      const reader = port.readable?.getReader();
      if (!reader) {
        console.error("[Serial] Failed to get reader from port.readable");
        throw new Error("Failed to get reader from port");
      }

      console.log("[Serial] Reader obtained, entering read loop");
      readerRef.current = reader;

      while (readingRef.current) {
        const { value, done } = await reader.read();

        if (done) {
          console.log("[Serial] Read stream ended (done=true)");
          break;
        }

        if (value) {
          // 调试：输出原始字节数据
          console.log("[Serial] Received bytes:", value.length, value);

          // 尝试解码为文本
          try {
            const text = new TextDecoder("utf-8").decode(value);
            console.log("[Serial] Decoded text:", JSON.stringify(text));
          } catch (e) {
            console.log("[Serial] Failed to decode as text:", e);
          }

          // 使用解析器处理数据
          const results = parserRef.current.feed(value);
          console.log("[Serial] Parsed events:", results);

          // 触发事件回调
          for (const { event, rawCommand } of results) {
            console.log("[Serial] Dispatching event:", event, "raw:", rawCommand);
            eventCallbackRef.current?.(event, rawCommand);
          }
        }
      }
    } catch (err) {
      if (readingRef.current) {
        const errorMsg = err instanceof Error ? err.message : "Read error";
        setState((prev) => ({ ...prev, error: errorMsg }));
        errorCallbackRef.current?.(errorMsg);
      }
    }
  }, []);

  // 断开连接
  const disconnect = useCallback(async () => {
    readingRef.current = false;

    // 取消读取器
    if (readerRef.current) {
      try {
        await readerRef.current.cancel();
      } catch {
        // 忽略取消错误
      }
      readerRef.current = null;
    }

    // 关闭串口
    if (portRef.current) {
      try {
        await portRef.current.close();
      } catch {
        // 忽略关闭错误
      }
      portRef.current = null;
    }

    parserRef.current.reset();
    setState({ connected: false, portInfo: undefined, error: undefined });
    disconnectCallbackRef.current?.();
  }, []);

  // 清理
  useEffect(() => {
    return () => {
      readingRef.current = false;
      if (readerRef.current) {
        readerRef.current.cancel().catch(() => {});
      }
      if (portRef.current) {
        portRef.current.close().catch(() => {});
      }
    };
  }, []);

  // 发送数据到串口设备
  const send = useCallback(async (data: string): Promise<boolean> => {
    const port = portRef.current;
    if (!port || !port.writable) {
      console.warn("[Serial] Cannot send: port not writable");
      return false;
    }

    try {
      const writer = port.writable.getWriter();
      try {
        const encoded = new TextEncoder().encode(data + "\n");
        await writer.write(encoded);
        console.log("[Serial] Sent:", data.length, "bytes");
        return true;
      } finally {
        writer.releaseLock();
      }
    } catch (err) {
      console.error("[Serial] Send error:", err);
      return false;
    }
  }, []);

  return {
    state,
    connect,
    disconnect,
    isAvailable,
    isConnected: state.connected,
    send,
  };
}