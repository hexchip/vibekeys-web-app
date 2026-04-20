// 连接控制栏组件
"use client";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Plug, PlugZap, Loader2 } from "lucide-react";

interface ConnectionBarProps {
  connected: boolean;
  url?: string;
  error?: string;
  onConnect: (url: string) => void;
  onDisconnect: () => void;
}

export function ConnectionBar({
  connected,
  url = "",
  error,
  onConnect,
  onDisconnect,
}: ConnectionBarProps) {
  const [inputUrl, setInputUrl] = useState(url || "ws://localhost:8765");

  const handleConnect = () => {
    if (inputUrl.trim()) {
      onConnect(inputUrl.trim());
    }
  };

  const handleDisconnect = () => {
    onDisconnect();
  };

  return (
    <div className="flex items-center gap-4 p-4 border-b border-gray-700 bg-gray-800">
      <Input
        type="text"
        placeholder="ws://localhost:8765"
        value={inputUrl}
        onChange={(e) => setInputUrl(e.target.value)}
        disabled={connected}
        className="flex-1 max-w-md bg-gray-900 border-gray-700 text-gray-100 placeholder-gray-500"
      />

      {connected ? (
        <Button
          variant="destructive"
          onClick={handleDisconnect}
          className="gap-2"
        >
          <PlugZap className="h-4 w-4" />
          Disconnect
        </Button>
      ) : (
        <Button onClick={handleConnect} className="gap-2">
          <Plug className="h-4 w-4" />
          Connect
        </Button>
      )}

      <div className="flex items-center gap-2">
        {connected ? (
          <Badge variant="default" className="bg-green-600 gap-1">
            <span className="w-2 h-2 rounded-full bg-green-400 animate-pulse" />
            Connected
          </Badge>
        ) : (
          <Badge variant="secondary" className="bg-gray-600 gap-1">
            <span className="w-2 h-2 rounded-full bg-gray-400" />
            Disconnected
          </Badge>
        )}

        {error && (
          <Badge variant="destructive" className="gap-1">
            {error}
          </Badge>
        )}
      </div>
    </div>
  );
}