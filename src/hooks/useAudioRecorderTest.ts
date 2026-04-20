// 音频录制测试 hook - 采集音频并保存为 WAV 文件
"use client";
import { useCallback, useRef, useState } from "react";

export interface AudioRecorderTestResult {
  isRecording: boolean;
  wavBlob: Blob | null;
  duration: number;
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

// 创建 WAV Blob
function createWavBlob(chunks: Uint8Array[], sampleRate: number): Blob {
  // 合并所有 chunks
  const totalLength = chunks.reduce((sum, c) => sum + c.length, 0);

  // 创建 WAV header + data
  const buffer = new ArrayBuffer(44 + totalLength);
  const view = new DataView(buffer);

  // RIFF header
  writeString(view, 0, "RIFF");
  view.setUint32(4, buffer.byteLength - 8, true);
  writeString(view, 8, "WAVE");

  // fmt chunk
  writeString(view, 12, "fmt ");
  view.setUint32(16, 16, true); // chunk size
  view.setUint16(20, 1, true); // PCM format
  view.setUint16(22, 1, true); // mono
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true); // byte rate
  view.setUint16(32, 2, true); // block align
  view.setUint16(34, 16, true); // bits per sample

  // data chunk
  writeString(view, 36, "data");
  view.setUint32(40, totalLength, true);

  // 合并 PCM 数据
  const pcmData = new Uint8Array(buffer, 44);
  let offset = 0;
  for (const chunk of chunks) {
    pcmData.set(chunk, offset);
    offset += chunk.length;
  }

  return new Blob([buffer], { type: "audio/wav" });
}

function writeString(view: DataView, offset: number, str: string) {
  for (let i = 0; i < str.length; i++) {
    view.setUint8(offset + i, str.charCodeAt(i));
  }
}

export function useAudioRecorderTest(): AudioRecorderTestResult {
  const [isRecording, setIsRecording] = useState(false);
  const [wavBlob, setWavBlob] = useState<Blob | null>(null);
  const [duration, setDuration] = useState(0);

  // 使用 ref 解决 stale state bug
  const isRecordingRef = useRef(false);
  const audioChunksRef = useRef<Uint8Array[]>([]);
  const audioContextRef = useRef<AudioContext | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const processorRef = useRef<ScriptProcessorNode | null>(null);
  const sourceRef = useRef<MediaStreamAudioSourceNode | null>(null);
  const startTimeRef = useRef(0);

  const start = useCallback(async () => {
    try {
      // 获取麦克风权限
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
      streamRef.current = stream;

      // 创建 AudioContext（16kHz）
      const audioContext = new AudioContext({ sampleRate: 16000 });
      audioContextRef.current = audioContext;

      console.log(`AudioContext sample rate: ${audioContext.sampleRate}`);

      // 创建音频源
      const source = audioContext.createMediaStreamSource(stream);
      sourceRef.current = source;

      // 创建处理器节点
      const processor = audioContext.createScriptProcessor(4096, 1, 1);
      processorRef.current = processor;

      // 重置数据
      audioChunksRef.current = [];
      startTimeRef.current = Date.now();

      // 处理音频数据
      processor.onaudioprocess = (e) => {
        if (!isRecordingRef.current) return;

        const float32Data = e.inputBuffer.getChannelData(0);
        const pcmBytes = float32ToInt16Pcm(float32Data);
        audioChunksRef.current.push(pcmBytes);

        console.log(
          `Audio chunk: ${pcmBytes.length} bytes, ${audioChunksRef.current.length} chunks total`
        );
      };

      // 连接节点
      source.connect(processor);
      processor.connect(audioContext.destination);

      // 开始录制
      isRecordingRef.current = true;
      setIsRecording(true);
      console.log("Recording started");
    } catch (err) {
      console.error("Failed to start recording:", err);
    }
  }, []);

  const stop = useCallback(() => {
    // 停止录制
    isRecordingRef.current = false;
    console.log("Recording stopped");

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

    // 合并为 WAV
    const chunks = audioChunksRef.current;
    console.log(`Total chunks: ${chunks.length}`);

    if (chunks.length > 0) {
      const wavBlob = createWavBlob(chunks, 16000);
      setWavBlob(wavBlob);
      const durationSeconds = (Date.now() - startTimeRef.current) / 1000;
      setDuration(durationSeconds);
      console.log(`WAV file created: ${wavBlob.size} bytes, ${durationSeconds}s`);
    }

    setIsRecording(false);
  }, []);

  return {
    isRecording,
    wavBlob,
    duration,
    start,
    stop,
  };
}