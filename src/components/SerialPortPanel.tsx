// Serial Port 面板组件
"use client";

import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Usb, Unplug } from "lucide-react";
import { SerialConnectionState } from "@/hooks/useSerialPort";

interface SerialPortPanelProps {
  serialState: SerialConnectionState;
  onConnect: () => void;
  onDisconnect: () => void;
  isSerialAvailable: boolean;
}

export function SerialPortPanel({
  serialState,
  onConnect,
  onDisconnect,
  isSerialAvailable,
}: SerialPortPanelProps) {
  const { connected, portInfo, error } = serialState;

  // 格式化设备信息
  const formatPortInfo = () => {
    if (!portInfo) return null;
    const parts: string[] = [];
    if (portInfo.vendorId) {
      parts.push(`VID: ${portInfo.vendorId.toString(16).toUpperCase()}`);
    }
    if (portInfo.productId) {
      parts.push(`PID: ${portInfo.productId.toString(16).toUpperCase()}`);
    }
    return parts.join(" | ");
  };

  return (
    <Card className="bg-gray-800 border-gray-700">
      <CardHeader className="pb-3">
        <CardTitle className="text-sm flex items-center gap-2">
          <Usb className="h-4 w-4" />
          Serial Port Device
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        {/* 连接状态 */}
        <div className="flex items-center gap-2">
          {connected ? (
            <>
              <Badge variant="default" className="bg-green-600 gap-1">
                <span className="w-2 h-2 rounded-full bg-green-400 animate-pulse" />
                Connected
              </Badge>
              {formatPortInfo() && (
                <span className="text-xs text-gray-400">{formatPortInfo()}</span>
              )}
              <Button
                variant="outline"
                size="sm"
                onClick={onDisconnect}
                className="gap-1 ml-auto"
              >
                <Unplug className="h-3 w-3" />
                Disconnect
              </Button>
            </>
          ) : (
            <>
              <Badge variant="secondary" className="bg-gray-600 gap-1">
                <span className="w-2 h-2 rounded-full bg-gray-400" />
                Disconnected
              </Badge>
              {isSerialAvailable ? (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={onConnect}
                  className="gap-1 ml-auto"
                >
                  <Usb className="h-3 w-3" />
                  Connect
                </Button>
              ) : (
                <Badge variant="destructive" className="ml-auto">
                  Web Serial API unavailable
                </Badge>
              )}
            </>
          )}
        </div>

        {/* 错误显示 */}
        {error && (
          <Badge variant="destructive" className="w-full justify-center">
            {error}
          </Badge>
        )}
      </CardContent>
    </Card>
  );
}