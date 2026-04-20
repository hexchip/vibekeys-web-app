// 主页面 - VibeKeys WebSocket Debug Client
"use client";
import { useState, useEffect, useRef, useCallback } from "react";
import { ConnectionBar } from "@/components/ConnectionBar";
import { PtyTerminal, PtyTerminalRef } from "@/components/PtyTerminal";
import { MessageLog } from "@/components/MessageLog";
import { LcdDisplay } from "@/components/LcdDisplay";
import { ActionPanel } from "@/components/ActionPanel";
import { SerialPortPanel } from "@/components/SerialPortPanel";
import { AudioRecorderTest } from "@/components/AudioRecorderTest";
import { useWebSocket } from "@/hooks/useWebSocket";
import { useAudioRecorder } from "@/hooks/useAudioRecorder";
import { useSerialPort } from "@/hooks/useSerialPort";
import { ClientMessageFactory, MessageLogEntry, SerialLogEntry, ServerMessage } from "@/lib/messages";
import { UiState, createInitialState, updateStateFromServerMessage, computeMessagesToSend, computeNewState } from "@/lib/uiState";
import { InputEvent } from "@/lib/inputEvent";
import { uiStateToRenderData } from "@/lib/serialProtocol";

export default function HomePage() {
  // 状态
  const [messages, setMessages] = useState<MessageLogEntry[]>([]);
  const [debugMode, setDebugMode] = useState(false);
  const [uiState, setUiState] = useState<UiState>(createInitialState());
  const [serialAvailable, setSerialAvailable] = useState(false);
  const [serialLogs, setSerialLogs] = useState<SerialLogEntry[]>([]);

  // PTY 终端 ref
  const ptyTerminalRef = useRef<PtyTerminalRef>(null);
  // debugMode ref 用于在 callback 中访问最新值
  const debugModeRef = useRef(debugMode);
  // uiState ref 用于在 callback 中获取最新状态（避免 stale closure）
  const uiStateRef = useRef(uiState);

  // 同步 refs
  useEffect(() => {
    debugModeRef.current = debugMode;
  }, [debugMode]);

  useEffect(() => {
    uiStateRef.current = uiState;
  }, [uiState]);

  // 检测 Web Serial API 可用性（客户端）
  useEffect(() => {
    setSerialAvailable("serial" in navigator);
  }, []);

  // 处理收到的消息
  const handleServerMessage = useCallback((msg: ServerMessage) => {
    // 对于不改变状态的高频消息，只处理副作用
    if (msg.type === "pty_out") {
      // 写入 PTY 终端
      ptyTerminalRef.current?.write(msg.data);
      // 仅在 debug 模式下存储到消息日志
      if (debugModeRef.current) {
        const entry: MessageLogEntry = {
          id: crypto.randomUUID(),
          timestamp: new Date(),
          message: msg,
        };
        setMessages((prev) => [...prev.slice(-100), entry]);
      }
      return; // 提前返回，跳过状态更新
    }

    if (msg.type === "status" || msg.type === "screen_image") {
      // 这些消息不改变 UI 状态，只在 debug 模式下记录
      if (debugModeRef.current) {
        const entry: MessageLogEntry = {
          id: crypto.randomUUID(),
          timestamp: new Date(),
          message: msg,
        };
        setMessages((prev) => [...prev.slice(-100), entry]);
      }
      return;
    }

    // 关键消息：打印日志
    console.log("[handleServerMessage] Received:", msg.type);

    // 更新 UI 状态
    setUiState((prevUiState) => {
      console.log("[handleServerMessage] prevUiState.type:", prevUiState.type, "lastNotification:", prevUiState.lastNotification);
      const newUiState = updateStateFromServerMessage(prevUiState, msg.type, msg.data);
      console.log("[handleServerMessage] newUiState.type:", newUiState.type, "lastNotification:", newUiState.lastNotification);
      return newUiState;
    });

    // 存储到消息日志
    const entry: MessageLogEntry = {
      id: crypto.randomUUID(),
      timestamp: new Date(),
      message: msg,
    };
    setMessages((prev) => [...prev.slice(-100), entry]);
  }, []);

  // WebSocket 连接
  const { state: connectionState, connect, disconnect, send, isConnected } = useWebSocket({
    onMessage: handleServerMessage,
  });

  // 音频录制
  const { isRecording, error: audioError, audioStats, start: startRecording, stop: stopRecording } =
    useAudioRecorder({
      onSend: send,
      sampleRate: 16000,
    });

  // 音频录制函数 ref（用于串口事件回调）
  const startRecordingRef = useRef(startRecording);
  const stopRecordingRef = useRef(stopRecording);
  const isRecordingRef = useRef(isRecording);

  useEffect(() => {
    startRecordingRef.current = startRecording;
    stopRecordingRef.current = stopRecording;
    isRecordingRef.current = isRecording;
  }, [startRecording, stopRecording, isRecording]);

  // 处理输入事件（统一入口，可来自串口、键盘等）
  const dispatchInputEvent = useCallback((event: InputEvent, source: string = "serial", rawCommand?: string) => {
    // Debug 模式下记录日志
    if (debugModeRef.current) {
      const entry: SerialLogEntry = {
        id: crypto.randomUUID(),
        timestamp: new Date(),
        event,
        rawCommand: rawCommand || event,
      };
      setSerialLogs((prev) => [...prev.slice(-50), entry]);
    }

    console.log(`[${source}] InputEvent:`, event);

    // 处理 MIC_START/MIC_STOP 事件（独立于 UI 状态）
    if (event === "MIC_START") {
      if (!isRecordingRef.current) {
        console.log("[Input] MIC_START, starting recording");
        startRecordingRef.current();
      }
      return;
    }
    if (event === "MIC_STOP") {
      if (isRecordingRef.current) {
        console.log("[Input] MIC_STOP, stopping recording");
        stopRecordingRef.current();
      }
      return;
    }

    // 1. 计算要发送的消息（使用 ref 获取最新状态）
    const messages = computeMessagesToSend(uiStateRef.current, event);

    // 2. 发送消息（副作用在 setState 外部执行）
    for (const msg of messages) {
      send(msg);
    }

    // 3. 更新状态（纯函数 updater，StrictMode 双重调用无副作用）
    setUiState((prev) => computeNewState(prev, event));
  }, [send]);

  // 串口事件回调
  const onSerialEvent = useCallback((event: InputEvent, rawCommand: string) => {
    dispatchInputEvent(event, "Serial", rawCommand);
  }, [dispatchInputEvent]);

  // Serial Port 连接
  const {
    state: serialState,
    connect: connectSerial,
    disconnect: disconnectSerial,
    isAvailable: isSerialAvailable,
    isConnected: isSerialConnected,
    send: serialSend,
  } = useSerialPort({
    onEvent: onSerialEvent,
  });

  // 将 UI 状态同步到串口设备
  useEffect(() => {
    if (isSerialConnected && serialSend) {
      const renderData = uiStateToRenderData(uiState);
      const json = JSON.stringify(renderData);
      console.log("[Serial] Sending render data:", json.length, "bytes");
      serialSend(json);
    }
  }, [uiState, isSerialConnected, serialSend]);

  // PTY 输入处理 - 用户在终端输入时发送到服务器
  const handlePtyData = useCallback(
    (data: string) => {
      send(ClientMessageFactory.ptyInput(data));
    },
    [send]
  );

  return (
    <div className="min-h-screen bg-gray-900 text-gray-100 flex flex-col">
      {/* 连接控制栏 */}
      <ConnectionBar
        connected={isConnected}
        url={connectionState.url}
        error={connectionState.error}
        onConnect={connect}
        onDisconnect={disconnect}
      />

      {/* 主内容区 */}
      <main className="flex flex-1 p-4 gap-4 overflow-hidden">
        {/* 左侧：PTY 终端 + LCD 显示 + 消息日志 */}
        <section className="flex-1 flex flex-col gap-4 min-w-0 min-h-0">
          {/* PTY 终端 */}
          <PtyTerminal ref={ptyTerminalRef} onData={handlePtyData} />

          {/* LCD 显示 */}
          <LcdDisplay uiState={uiState} />

          {/* 消息日志 */}
          <MessageLog
            messages={messages}
            serialLogs={serialLogs}
            debugMode={debugMode}
            onToggleDebug={() => setDebugMode(!debugMode)}
          />
        </section>

        {/* 右侧：控制面板 */}
        <section className="w-[350px] flex-shrink-0 border border-gray-700 rounded bg-gray-800 overflow-y-auto p-4 flex flex-col gap-4">
          {/* Serial Port 面板 */}
          <SerialPortPanel
            serialState={serialState}
            onConnect={() => connectSerial(115200)}
            onDisconnect={disconnectSerial}
            isSerialAvailable={serialAvailable}
          />

          {/* Action 面板 */}
          <ActionPanel
            connected={isConnected}
            send={send}
            isRecording={isRecording}
            startRecording={startRecording}
            stopRecording={stopRecording}
            audioStats={audioStats}
            dispatchInputEvent={(event) => dispatchInputEvent(event, "Button")}
          />

          {/* Audio Test */}
          <AudioRecorderTest />
        </section>
      </main>

      {/* 状态栏 */}
      <footer className="flex items-center justify-between px-4 py-2 border-t border-gray-700 bg-gray-800 text-sm text-gray-400">
        <div>
          {isConnected ? (
            <span className="text-green-400">Connected to {connectionState.url}</span>
          ) : (
            <span>Disconnected</span>
          )}
        </div>
        <div className="flex items-center gap-4">
          {audioError && <span className="text-red-400">{audioError}</span>}
          <span>{messages.length} messages received</span>
        </div>
      </footer>
    </div>
  );
}