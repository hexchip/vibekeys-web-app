// PTY 终端组件 - 使用 xterm.js
"use client";
import { useEffect, useRef, useCallback, forwardRef, useImperativeHandle } from "react";
import { Terminal } from "@xterm/xterm";
import { FitAddon } from "@xterm/addon-fit";
import "@xterm/xterm/css/xterm.css";
import { toUint8Array } from "@/lib/protocol";

interface PtyTerminalProps {
  onData?: (data: string) => void;
}

export interface PtyTerminalRef {
  write: (data: Uint8Array) => void;
  clear: () => void;
  resize: () => void;
}

export const PtyTerminal = forwardRef<PtyTerminalRef, PtyTerminalProps>(
  function PtyTerminal({ onData }, ref) {
    const containerRef = useRef<HTMLDivElement>(null);
    const terminalRef = useRef<Terminal | null>(null);
    const fitAddonRef = useRef<FitAddon | null>(null);

    // 初始化终端
    useEffect(() => {
      if (!containerRef.current) return;

      const term = new Terminal({
        cols: 80,
        rows: 15,
        fontSize: 14,
        fontFamily: "Consolas, 'Courier New', monospace",
        theme: {
          background: "#1e1e1e",
          foreground: "#d4d4d4",
          cursor: "#d4d4d4",
          cursorAccent: "#1e1e1e",
          black: "#000000",
          red: "#cd0000",
          green: "#00cd00",
          yellow: "#cdcd00",
          blue: "#0000ee",
          magenta: "#cd00cd",
          cyan: "#00cdcd",
          white: "#e5e5e5",
          brightBlack: "#7f7f7f",
          brightRed: "#ff0000",
          brightGreen: "#00ff00",
          brightYellow: "#ffff00",
          brightBlue: "#5c5cff",
          brightMagenta: "#ff00ff",
          brightCyan: "#00ffff",
          brightWhite: "#ffffff",
        },
        convertEol: true,
        cursorBlink: true,
        scrollback: 1000,
      });

      const fitAddon = new FitAddon();
      term.loadAddon(fitAddon);
      fitAddonRef.current = fitAddon;

      term.open(containerRef.current);
      fitAddon.fit();

      terminalRef.current = term;

      // 监听用户输入
      term.onData((data) => {
        onData?.(data);
      });

      // 窗口大小变化时自动调整
      const handleResize = () => {
        fitAddon.fit();
      };
      window.addEventListener("resize", handleResize);

      return () => {
        window.removeEventListener("resize", handleResize);
        term.dispose();
        terminalRef.current = null;
      };
    }, [onData]);

    // 暴露方法给父组件
    useImperativeHandle(
      ref,
      () => ({
        write: (data: Uint8Array) => {
          try {
            const bytes = toUint8Array(data);
            const text = new TextDecoder().decode(bytes);
            terminalRef.current?.write(text);
          } catch (e) {
            console.error("Failed to decode PTY data:", e);
          }
        },
        clear: () => {
          terminalRef.current?.clear();
        },
        resize: () => {
          fitAddonRef.current?.fit();
        },
      }),
      []
    );

    return (
      <div className="flex flex-col">
        <div className="flex items-center justify-between px-2 py-1 bg-gray-800 border border-gray-700 rounded-t text-sm">
          <span className="text-gray-400">PTY Output</span>
          <button
            onClick={() => terminalRef.current?.clear()}
            className="text-gray-400 hover:text-gray-200 px-2"
          >
            Clear
          </button>
        </div>
        <div
          ref={containerRef}
          className="h-[300px] w-full rounded-b border border-gray-700 border-t-0 bg-[#1e1e1e] overflow-hidden"
        />
      </div>
    );
  }
);