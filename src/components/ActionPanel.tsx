// 控制面板组件 - 发送各种消息到服务器
"use client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  RefreshCw,
  Mic,
  MicOff,
  FolderOpen,
  Check,
  X,
  ChevronUp,
  ChevronDown,
  Circle,
  Delete,
  Brain,
  ArrowLeftRight,
  LayoutGrid,
} from "lucide-react";
import { ClientMessage, ClientMessageFactory } from "@/lib/messages";
import { InputEvent } from "@/lib/inputEvent";

interface ActionPanelProps {
  connected: boolean;
  send: (msg: ClientMessage) => boolean;
  isRecording: boolean;
  startRecording: () => void;
  stopRecording: () => void;
  audioStats: { chunksSent: number; totalBytes: number; totalDuration: number };
  dispatchInputEvent: (event: InputEvent) => void;
}

// InputEvent 按钮配置
const INPUT_EVENT_BUTTONS: { event: InputEvent; label: string; icon: React.ReactNode; variant?: "default" | "outline" | "destructive" }[] = [
  { event: "ACCEPT", label: "Accept", icon: <Check className="h-3 w-3" /> },
  { event: "ESC", label: "Esc", icon: <X className="h-3 w-3" />, variant: "destructive" },
  { event: "ROTATE_UP", label: "Up", icon: <ChevronUp className="h-3 w-3" /> },
  { event: "ROTATE_DOWN", label: "Down", icon: <ChevronDown className="h-3 w-3" /> },
  { event: "ROTATE_PUSH", label: "Push", icon: <Circle className="h-3 w-3" /> },
  { event: "BACKSPACE", label: "Bksp", icon: <Delete className="h-3 w-3" /> },
  { event: "ULTRA_THINK", label: "Think", icon: <Brain className="h-3 w-3" /> },
  { event: "SWITCH_MODE", label: "Mode", icon: <ArrowLeftRight className="h-3 w-3" /> },
  { event: "GUI", label: "GUI", icon: <LayoutGrid className="h-3 w-3" /> },
  { event: "MIC_START", label: "Mic On", icon: <Mic className="h-3 w-3" /> },
  { event: "MIC_STOP", label: "Mic Off", icon: <MicOff className="h-3 w-3" />, variant: "destructive" },
];

export function ActionPanel({
  connected,
  send,
  isRecording,
  startRecording,
  stopRecording,
  audioStats,
  dispatchInputEvent,
}: ActionPanelProps) {
  const handleSync = () => {
    send(ClientMessageFactory.sync());
  };

  return (
    <div className="space-y-4">
      {/* InputEvent 按钮 */}
      <Card className="bg-gray-800 border-gray-700">
        <CardHeader className="p-3">
          <CardTitle className="text-sm text-gray-300">Input Events</CardTitle>
        </CardHeader>
        <CardContent className="p-3 pt-0">
          <div className="grid grid-cols-3 gap-1.5">
            {INPUT_EVENT_BUTTONS.map(({ event, label, icon, variant }) => (
              <Button
                key={event}
                onClick={() => dispatchInputEvent(event)}
                disabled={!connected}
                variant={variant || "outline"}
                size="sm"
                className="h-8 text-xs gap-1"
              >
                {icon}
                {label}
              </Button>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Sync */}
      <Card className="bg-gray-800 border-gray-700">
        <CardHeader className="p-3">
          <CardTitle className="text-sm text-gray-300 flex items-center gap-2">
            <RefreshCw className="h-4 w-4" />
            Sync
          </CardTitle>
        </CardHeader>
        <CardContent className="p-3 pt-0">
          <Button
            onClick={handleSync}
            disabled={!connected}
            variant="outline"
            className="w-full"
          >
            Send Sync
          </Button>
        </CardContent>
      </Card>

      {/* 语音录制 */}
      <Card className="bg-gray-800 border-gray-700">
        <CardHeader className="p-3">
          <CardTitle className="text-sm text-gray-300 flex items-center gap-2">
            {isRecording ? (
              <MicOff className="h-4 w-4 text-red-400 animate-pulse" />
            ) : (
              <Mic className="h-4 w-4" />
            )}
            Voice Input
            {isRecording && (
              <Badge variant="destructive" className="ml-auto animate-pulse">
                Recording
              </Badge>
            )}
          </CardTitle>
        </CardHeader>
        <CardContent className="p-3 pt-0 space-y-2">
          <div className="flex gap-2">
            <Button
              onClick={startRecording}
              disabled={!connected || isRecording}
              variant="outline"
              className="flex-1 gap-2"
            >
              <Mic className="h-4 w-4" />
              Start
            </Button>
            <Button
              onClick={stopRecording}
              disabled={!isRecording}
              variant="destructive"
              className="flex-1 gap-2"
            >
              <MicOff className="h-4 w-4" />
              Stop
            </Button>
          </div>

          {isRecording && (
            <div className="text-xs text-gray-400 flex flex-wrap gap-2">
              <Badge variant="secondary">
                {audioStats.chunksSent} chunks
              </Badge>
              <Badge variant="secondary">
                {(audioStats.totalBytes / 1024).toFixed(1)} KB
              </Badge>
              <Badge variant="secondary">
                {audioStats.totalDuration.toFixed(2)}s
              </Badge>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}