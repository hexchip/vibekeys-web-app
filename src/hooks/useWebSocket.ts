// WebSocket 连接管理 hook
"use client";
import { useCallback, useRef, useState, useEffect } from "react";
import { encodeClientMessage, decodeServerMessage } from "@/lib/protocol";
import { ClientMessage, ServerMessage, ConnectionState } from "@/lib/messages";

export interface UseWebSocketOptions {
  onMessage?: (msg: ServerMessage) => void;
  onConnect?: () => void;
  onDisconnect?: () => void;
  onError?: (error: string) => void;
}

export function useWebSocket(options?: UseWebSocketOptions) {
  const [state, setState] = useState<ConnectionState>({
    connected: false,
    url: "",
  });

  const wsRef = useRef<WebSocket | null>(null);
  const messageCallbackRef = useRef(options?.onMessage);

  // 更新回调 ref
  useEffect(() => {
    messageCallbackRef.current = options?.onMessage;
  }, [options?.onMessage]);

  // 连接到服务器
  const connect = useCallback(
    (url: string) => {
      if (wsRef.current) {
        wsRef.current.close();
      }

      setState({ connected: false, url, error: undefined });

      try {
        const ws = new WebSocket(url);
        ws.binaryType = "arraybuffer";

        ws.onopen = () => {
          setState((prev) => ({ ...prev, connected: true, error: undefined }));
          options?.onConnect?.();
        };

        ws.onclose = () => {
          setState((prev) => ({ ...prev, connected: false }));
          options?.onDisconnect?.();
          wsRef.current = null;
        };

        ws.onerror = (e) => {
          const errorMsg = "WebSocket connection error";
          setState((prev) => ({ ...prev, error: errorMsg }));
          options?.onError?.(errorMsg);
        };

        ws.onmessage = (e) => {
          try {
            const msg = decodeServerMessage(e.data);
            // 过滤高频消息，避免刷屏
            if (msg.type !== "pty_out" && msg.type !== "status") {
              console.log("[WS] Decoded message:", msg.type, JSON.stringify(msg.data).slice(0, 200));
            }
            messageCallbackRef.current?.(msg);
          } catch (err) {
            console.error("[WS] Failed to decode message:", err);
          }
        };

        wsRef.current = ws;
      } catch (err) {
        const errorMsg = err instanceof Error ? err.message : "Connection failed";
        setState((prev) => ({ ...prev, error: errorMsg }));
        options?.onError?.(errorMsg);
      }
    },
    [options?.onConnect, options?.onDisconnect, options?.onError]
  );

  // 断开连接
  const disconnect = useCallback(() => {
    if (wsRef.current) {
      wsRef.current.close();
      wsRef.current = null;
    }
    setState((prev) => ({ ...prev, connected: false }));
  }, []);

  // 发送消息
  const send = useCallback((msg: ClientMessage) => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      const encoded = encodeClientMessage(msg);
      wsRef.current.send(encoded);
      return true;
    }
    return false;
  }, []);

  // 清理
  useEffect(() => {
    return () => {
      if (wsRef.current) {
        wsRef.current.close();
      }
    };
  }, []);

  return {
    state,
    connect,
    disconnect,
    send,
    isConnected: state.connected,
  };
}