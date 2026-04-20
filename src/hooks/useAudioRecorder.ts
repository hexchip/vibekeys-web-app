// 音频录制 hook - 使用 Web Audio API 捕获 16kHz 16-bit PCM 音频
"use client";
import { useCallback, useRef, useState } from "react";
import { ClientMessage } from "@/lib/messages";

export interface UseAudioRecorderOptions {
  onSend: (msg: ClientMessage) => void;
  sampleRate?: number;
}

export interface AudioRecorderResult {
  isRecording: boolean;
  error: string | null;
  audioStats: {
    chunksSent: number;
    totalBytes: number;
    totalDuration: number;
  };
  start: () => Promise<void>;
  stop: () => void;
}

// Float32 转 Int16 PCM (little-endian)
function float32ToInt16Pcm(float32: Float32Array): Uint8Array {
  const result = new Uint8Array(float32.length * 2);
  for (let i = 0; i < float32.length; i++) {
    const s = Math.max(-1, Math.min(1, float32[i]));
    const int16 = s < 0 ? s * 0x8000 : s * 0x7fff;
    // Little-endian: low byte first, high byte second
    result[i * 2] = int16 & 0xff;           // low byte
    result[i * 2 + 1] = (int16 >> 8) & 0xff; // high byte
  }
  return result;
}

export function useAudioRecorder(options: UseAudioRecorderOptions): AudioRecorderResult {
  const { onSend, sampleRate = 16000 } = options;

  const [isRecording, setIsRecording] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [audioStats, setAudioStats] = useState({
    chunksSent: 0,
    totalBytes: 0,
    totalDuration: 0,
  });

  // 使用 ref 解决 stale state bug
  const isRecordingRef = useRef(false);
  const audioContextRef = useRef<AudioContext | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const processorRef = useRef<ScriptProcessorNode | null>(null);
  const sourceRef = useRef<MediaStreamAudioSourceNode | null>(null);
  const startTimeRef = useRef(0);
  const statsRef = useRef({ chunksSent: 0, totalBytes: 0, totalDuration: 0 });

  // 开始录制
  const start = useCallback(async () => {
    try {
      setError(null);

      // 获取麦克风权限
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
      streamRef.current = stream;

      // 创建 AudioContext（指定采样率）
      const audioContext = new AudioContext({ sampleRate });
      audioContextRef.current = audioContext;

      // 如果实际采样率不是我们期望的，需要警告
      if (audioContext.sampleRate !== sampleRate) {
        console.warn(
          `AudioContext sample rate is ${audioContext.sampleRate}, expected ${sampleRate}. Audio will be resampled.`
        );
      }

      // 创建音频源
      const source = audioContext.createMediaStreamSource(stream);
      sourceRef.current = source;

      // 创建处理器节点
      // bufferSize: 4096 (每块约 256ms at 16kHz)
      const processor = audioContext.createScriptProcessor(4096, 1, 1);
      processorRef.current = processor;

      // 发送开始消息
      onSend({
        type: "voice_input_start",
        data: { sample_rate: sampleRate },
      });

      // 重置统计
      statsRef.current = { chunksSent: 0, totalBytes: 0, totalDuration: 0 };
      startTimeRef.current = Date.now();
      setAudioStats({ chunksSent: 0, totalBytes: 0, totalDuration: 0 });

      // 处理音频数据
      processor.onaudioprocess = (e) => {
        if (!isRecordingRef.current) return;

        const float32Data = e.inputBuffer.getChannelData(0);
        // 直接转换为 little-endian PCM Uint8Array
        const pcmBytes = float32ToInt16Pcm(float32Data);

        console.log(`[Audio] Chunk: ${pcmBytes.length} bytes`);

        // 发送音频数据块
        onSend({
          type: "voice_input_chunk",
          data: pcmBytes,
        });

        // 更新统计（使用 ref）
        statsRef.current.chunksSent++;
        statsRef.current.totalBytes += pcmBytes.length;
        statsRef.current.totalDuration += pcmBytes.length / (sampleRate * 2);

        // 每隔 10 个 chunk 更新 UI state
        if (statsRef.current.chunksSent % 10 === 0) {
          setAudioStats({ ...statsRef.current });
        }
      };

      // 连接节点
      source.connect(processor);
      processor.connect(audioContext.destination);

      // 设置录制状态
      isRecordingRef.current = true;
      setIsRecording(true);
      console.log("Audio recording started");
    } catch (err) {
      const errorMsg = err instanceof Error ? err.message : "Failed to start recording";
      setError(errorMsg);
      console.error("Audio recording error:", err);
    }
  }, [onSend, sampleRate]);

  // 停止录制
  const stop = useCallback(() => {
    // 设置录制状态
    isRecordingRef.current = false;
    console.log("Audio recording stopped");

    // 发送结束消息
    onSend({
      type: "voice_input_end",
      data: {},
    });

    // 更新最终统计
    setAudioStats({ ...statsRef.current });

    // 清理音频资源
    if (processorRef.current) {
      processorRef.current.disconnect();
      processorRef.current = null;
    }

    if (sourceRef.current) {
      sourceRef.current.disconnect();
      sourceRef.current = null;
    }

    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }

    if (audioContextRef.current) {
      audioContextRef.current.close();
      audioContextRef.current = null;
    }

    setIsRecording(false);
  }, [onSend]);

  return {
    isRecording,
    error,
    audioStats,
    start,
    stop,
  };
}