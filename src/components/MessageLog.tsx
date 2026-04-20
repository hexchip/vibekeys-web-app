// 消息日志组件 - 显示从服务器收到的消息
"use client";
import { useState, useRef, useEffect } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { MessageLogEntry, SerialLogEntry, ServerMessage } from "@/lib/messages";
import { serverMessageToJson, toUint8Array } from "@/lib/protocol";
import { stripAnsi } from "@/lib/utils";
import { Clock, Terminal, Image, Bell, MessageSquare, AudioWaveform, ListChecks, Activity, Bug, BugOff, Usb, ChevronDown, ChevronRight } from "lucide-react";

interface MessageLogProps {
  messages: MessageLogEntry[];
  serialLogs?: SerialLogEntry[];
  maxMessages?: number;
  debugMode: boolean;
  onToggleDebug: () => void;
}

// 消息类型图标
function MessageIcon(type: string) {
  switch (type) {
    case "pty_out":
      return <Terminal className="h-3 w-3" />;
    case "screen_image":
      return <Image className="h-3 w-3" />;
    case "notification":
      return <Bell className="h-3 w-3" />;
    case "get_input":
      return <MessageSquare className="h-3 w-3" />;
    case "asr_result":
      return <AudioWaveform className="h-3 w-3" />;
    case "choices":
      return <ListChecks className="h-3 w-3" />;
    case "status":
      return <Activity className="h-3 w-3" />;
    default:
      return <Clock className="h-3 w-3" />;
  }
}

// 消息类型颜色
function MessageColor(type: string): string {
  switch (type) {
    case "pty_out":
      return "bg-gray-500";
    case "screen_image":
      return "bg-purple-500";
    case "notification":
      return "bg-blue-500";
    case "get_input":
      return "bg-yellow-500";
    case "asr_result":
      return "bg-green-500";
    case "choices":
      return "bg-orange-500";
    case "status":
      return "bg-cyan-500";
    default:
      return "bg-gray-500";
  }
}

// 格式化消息内容预览
function MessagePreview(msg: ServerMessage): string {
  switch (msg.type) {
    case "pty_out":
      try {
        const bytes = toUint8Array(msg.data);
        const text = new TextDecoder().decode(bytes);
        return text.length > 50 ? text.slice(0, 50) + "..." : text;
      } catch {
        return String(msg.data);
      }
    case "screen_image":
      return `Image (${msg.data.format}, ${msg.data.data.length} bytes)`;
    case "notification":
      return stripAnsi(msg.data.message);
    case "get_input":
      return `Prompt: ${stripAnsi(msg.data.prompt)}`;
    case "asr_result":
      return stripAnsi(msg.data);
    case "choices":
      return `${stripAnsi(msg.data.title)} (${msg.data.options.length} options)`;
    case "status":
      return stripAnsi(msg.data);
    default:
      return "Unknown message";
  }
}

export function MessageLog({ messages, serialLogs = [], maxMessages = 50, debugMode, onToggleDebug }: MessageLogProps) {
  // 展开的消息 ID
  const [expandedId, setExpandedId] = useState<string | null>(null);
  // 展开元素的 ref
  const expandedRef = useRef<HTMLDivElement>(null);

  // 展开时滚动到该元素
  useEffect(() => {
    if (expandedId && expandedRef.current) {
      expandedRef.current.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }, [expandedId]);

  // 只显示最近的消息
  // 非 debug 模式下过滤掉 pty_out
  const filteredMessages = debugMode
    ? messages
    : messages.filter((m) => m.message.type !== "pty_out");
  const displayMessages = filteredMessages.slice(-maxMessages);
  const displaySerialLogs = serialLogs.slice(-maxMessages);

  // 合并消息和串口日志，按时间排序
  const allEntries = debugMode ? [
    ...displayMessages.map((m) => ({ type: 'server' as const, entry: m })),
    ...displaySerialLogs.map((s) => ({ type: 'serial' as const, entry: s })),
  ].sort((a, b) => a.entry.timestamp.getTime() - b.entry.timestamp.getTime()) : [];

  const toggleExpand = (id: string) => {
    setExpandedId(expandedId === id ? null : id);
  };

  return (
    <div className="flex flex-col flex-1 min-h-0 border border-gray-700 rounded bg-gray-800">
      <div className="flex items-center justify-between px-2 py-1 border-b border-gray-700 text-sm shrink-0">
        <span className="text-gray-400">
          {debugMode ? `Debug Mode - ${allEntries.length} entries` : `Received Messages (${filteredMessages.length})`}
        </span>
        <div className="flex items-center gap-2">
          <Button
            variant={debugMode ? "default" : "outline"}
            size="sm"
            onClick={onToggleDebug}
            className={`h-6 px-2 text-xs gap-1 ${!debugMode ? "border-gray-500 text-gray-300 hover:text-white hover:border-gray-400" : ""}`}
          >
            {debugMode ? <Bug className="h-3 w-3" /> : <BugOff className="h-3 w-3" />}
            {debugMode ? "Debug On" : "Debug"}
          </Button>
          {!debugMode && (
            <Badge variant="secondary" className="text-xs">
              {displayMessages.length} shown
            </Badge>
          )}
        </div>
      </div>

      <div className="flex-1 overflow-auto">
        <div className="p-2 space-y-1">
          {debugMode ? (
            allEntries.length === 0 ? (
              <div className="text-gray-500 text-sm text-center py-4">
                No messages or serial events
              </div>
            ) : (
              allEntries.map((item) => {
                const isExpanded = expandedId === item.entry.id;
                const isServer = item.type === 'server';
                const messageEntry = item.entry as MessageLogEntry;
                const serialEntry = item.entry as SerialLogEntry;

                return (
                  <div
                    key={item.entry.id}
                    ref={isExpanded ? expandedRef : null}
                    className="rounded overflow-hidden"
                  >
                    <div
                      className={`flex items-start gap-2 p-2 cursor-pointer select-none ${
                        isServer
                          ? 'bg-gray-900 hover:bg-gray-800'
                          : 'bg-indigo-950 hover:bg-indigo-900'
                      }`}
                      onClick={() => toggleExpand(item.entry.id)}
                    >
                      {isExpanded ? (
                        <ChevronDown className="h-3 w-3 text-gray-500 mt-1 shrink-0" />
                      ) : (
                        <ChevronRight className="h-3 w-3 text-gray-500 mt-1 shrink-0" />
                      )}

                      <Badge
                        variant="default"
                        className={`${isServer ? MessageColor(messageEntry.message.type) : 'bg-indigo-600'} flex items-center gap-1 text-xs shrink-0`}
                      >
                        {isServer ? MessageIcon(messageEntry.message.type) : <Usb className="h-3 w-3" />}
                        {isServer ? messageEntry.message.type : 'SERIAL'}
                      </Badge>

                      <div className="flex-1 min-w-0">
                        <div className={`text-sm truncate ${isServer ? 'text-gray-300' : 'text-indigo-300 font-mono'}`}>
                          {isServer
                            ? MessagePreview(messageEntry.message)
                            : serialEntry.event + (serialEntry.rawCommand !== serialEntry.event ? ` "${serialEntry.rawCommand}"` : '')
                          }
                        </div>
                      </div>

                      <div className="text-xs text-gray-500 shrink-0">
                        {item.entry.timestamp.toLocaleTimeString()}
                      </div>
                    </div>

                    {isExpanded && (
                      <div className={`px-2 pb-2 ${isServer ? 'bg-gray-900' : 'bg-indigo-950'}`}>
                        <pre className="text-xs text-gray-400 bg-gray-950 p-2 rounded overflow-auto max-h-48">
                          {isServer
                            ? serverMessageToJson(messageEntry.message)
                            : JSON.stringify({ event: serialEntry.event, rawCommand: serialEntry.rawCommand }, null, 2)
                          }
                        </pre>
                      </div>
                    )}
                  </div>
                );
              })
            )
          ) : displayMessages.length === 0 ? (
            <div className="text-gray-500 text-sm text-center py-4">
              No messages received
            </div>
          ) : (
            displayMessages.map((entry) => {
              const isExpanded = expandedId === entry.id;

              return (
                <div
                  key={entry.id}
                  ref={isExpanded ? expandedRef : null}
                  className="rounded overflow-hidden"
                >
                  <div
                    className="flex items-start gap-2 p-2 cursor-pointer select-none bg-gray-900 hover:bg-gray-800"
                    onClick={() => toggleExpand(entry.id)}
                  >
                    {isExpanded ? (
                      <ChevronDown className="h-3 w-3 text-gray-500 mt-1 shrink-0" />
                    ) : (
                      <ChevronRight className="h-3 w-3 text-gray-500 mt-1 shrink-0" />
                    )}

                    <Badge
                      variant="default"
                      className={`${MessageColor(entry.message.type)} flex items-center gap-1 text-xs shrink-0`}
                    >
                      {MessageIcon(entry.message.type)}
                      {entry.message.type}
                    </Badge>

                    <div className="flex-1 min-w-0">
                      <div className="text-sm text-gray-300 truncate">
                        {MessagePreview(entry.message)}
                      </div>
                    </div>

                    <div className="text-xs text-gray-500 shrink-0">
                      {entry.timestamp.toLocaleTimeString()}
                    </div>
                  </div>

                  {isExpanded && (
                    <div className="px-2 pb-2 bg-gray-900">
                      <pre className="text-xs text-gray-400 bg-gray-950 p-2 rounded overflow-auto max-h-48">
                        {serverMessageToJson(entry.message)}
                      </pre>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}