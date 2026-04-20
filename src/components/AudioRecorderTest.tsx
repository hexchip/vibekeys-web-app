// 音频录制测试组件 - 采集音频并保存为 WAV 文件
"use client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Mic, MicOff, Download } from "lucide-react";
import { useAudioRecorderTest } from "@/hooks/useAudioRecorderTest";

export function AudioRecorderTest() {
  const { isRecording, wavBlob, duration, start, stop } = useAudioRecorderTest();

  const download = () => {
    if (!wavBlob) return;
    const url = URL.createObjectURL(wavBlob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `recording_${Date.now()}.wav`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <Card className="bg-gray-800 border-gray-700">
      <CardHeader className="p-3">
        <CardTitle className="text-sm text-gray-300 flex items-center gap-2">
          {isRecording ? (
            <MicOff className="h-4 w-4 text-red-400 animate-pulse" />
          ) : (
            <Mic className="h-4 w-4" />
          )}
          Audio Test (Save to File)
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
            onClick={start}
            disabled={isRecording}
            variant="outline"
            className="flex-1 gap-2"
          >
            <Mic className="h-4 w-4" />
            Start
          </Button>
          <Button
            onClick={stop}
            disabled={!isRecording}
            variant="destructive"
            className="flex-1 gap-2"
          >
            <MicOff className="h-4 w-4" />
            Stop
          </Button>
        </div>

        {wavBlob && (
          <div className="space-y-2">
            <p className="text-xs text-gray-400">
              {duration.toFixed(1)}s, {(wavBlob.size / 1024).toFixed(1)} KB
            </p>
            <Button onClick={download} variant="outline" className="w-full gap-2">
              <Download className="h-4 w-4" />
              Download WAV
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  );
}