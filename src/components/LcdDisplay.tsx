// 模拟 LCD 显示组件 - 显示当前 UI 状态
"use client";

import { Badge } from "@/components/ui/badge";
import { Monitor } from "lucide-react";
import { UiState } from "@/lib/uiState";
import { NotificationLevel } from "@/lib/messages";
import { stripAnsi } from "@/lib/utils";

interface LcdDisplayProps {
  uiState: UiState;
}

// 获取 lastNotification（用于显示最近的消息）
function getLastNotification(state: UiState): { level: NotificationLevel; message: string } | undefined {
  return state.lastNotification;
}

// Badge 颜色
function getBadgeColor(state: UiState): string {
  switch (state.type) {
    case "Idle":
      return "bg-gray-600";
    case "Working":
      return "bg-green-600";
    case "WaitingInput":
      return "bg-yellow-600";
    case "WaitingChoice":
      return state.isToolConfirm ? "bg-orange-600" : "bg-blue-600";
    case "WaitingChoiceAllowCustom":
      return "bg-purple-600";
    default:
      return "bg-gray-600";
  }
}

// Badge 标签
function getBadgeLabel(state: UiState): string {
  switch (state.type) {
    case "Idle":
      return "Idle";
    case "Working":
      return "Working";
    case "WaitingInput":
      return "Waiting Input";
    case "WaitingChoice":
      return state.isToolConfirm
        ? `Tool Confirm`
        : `Choice`;
    case "WaitingChoiceAllowCustom":
      return "Choice+Custom";
    default:
      return "Unknown";
  }
}

// Notification 区域背景颜色
function getNotificationBgColor(level: NotificationLevel): string {
  switch (level) {
    case "success":
      return "bg-cyan-900 text-cyan-100";
    case "info":
      return "bg-blue-900 text-blue-100";
    case "warning":
      return "bg-orange-900 text-orange-100";
    case "error":
      return "bg-red-900 text-red-100";
    case "custom":
      return "bg-purple-900 text-purple-100";
    default:
      return "bg-gray-700 text-gray-100";
  }
}

// 渲染带光标的输入文本
function renderInputWithCursor(input: string, cursorPos: number | null): React.ReactNode {
  if (cursorPos === null) {
    return input || "(empty)";
  }

  const pos = Math.max(0, Math.min(cursorPos, input.length));
  const before = input.slice(0, pos);

  // 光标在末尾时显示块状光标
  if (pos === input.length) {
    return (
      <>
        {before}
        <span className="inline-block w-2 h-4 bg-green-400 animate-pulse align-middle">&nbsp;</span>
      </>
    );
  }

  // 光标在字符上时高亮该字符
  const atCursor = input[pos];
  const after = input.slice(pos + 1);

  return (
    <>
      {before}
      <span className="bg-green-400 text-gray-900">{atCursor}</span>
      {after}
    </>
  );
}

// 渲染输入框区域内容
function renderInputArea(state: UiState): React.ReactNode {
  switch (state.type) {
    case "WaitingInput":
      return renderInputWithCursor(state.currentInput || "", state.cursorPos);
    case "WaitingChoiceAllowCustom":
      if (state.selectedIndex === -1) {
        return renderInputWithCursor(state.customInput || "", state.cursorPos);
      }
      return <span className="text-gray-500">(selecting option...)</span>;
    case "Working":
      return <span className="text-gray-500">(waiting...)</span>;
    case "Idle":
      return <span className="text-gray-500">(idle)</span>;
    case "WaitingChoice":
      return <span className="text-gray-500">(selecting...)</span>;
    default:
      return <span className="text-gray-500">(no input)</span>;
  }
}

// Choices 选项列表渲染组件
function ChoicesView({ state }: { state: UiState }) {
  if (state.type !== "WaitingChoice" && state.type !== "WaitingChoiceAllowCustom") {
    return null;
  }

  const maxVisible = 5;
  const selectedIndex = state.selectedIndex;

  // 计算可见区域起始索引
  let startIndex: number;
  if (selectedIndex === -1) {
    startIndex = Math.max(0, state.options.length - maxVisible);
  } else {
    startIndex = Math.max(0, Math.min(selectedIndex, state.options.length - maxVisible));
  }

  const visibleOptions = state.options.slice(startIndex, startIndex + maxVisible);

  return (
    <div className="text-sm font-mono space-y-0.5 border border-gray-700 rounded p-1.5 bg-gray-900">
      {/* 标题 */}
      <div className="text-gray-400 text-xs mb-1 truncate">
        {stripAnsi(state.title)}
      </div>

      {/* 选项列表 */}
      {visibleOptions.map((option, i) => {
        const actualIndex = startIndex + i;
        const isSelected = actualIndex === selectedIndex;
        const isMultiSelected = state.selectedIndices.includes(actualIndex);

        return (
          <div
            key={actualIndex}
            className={`flex items-center gap-1 ${isSelected ? "text-cyan-400" : "text-gray-400"}`}
          >
            <span className="w-4 shrink-0 text-center">
              {state.multiSelect
                ? (isMultiSelected ? "☑" : "☐")
                : (isSelected ? ">" : " ")
              }
            </span>
            <span className="truncate">{stripAnsi(option)}</span>
          </div>
        );
      })}

      {/* 自定义输入指示 */}
      {state.type === "WaitingChoiceAllowCustom" && selectedIndex === -1 && (
        <div className="text-purple-400 flex items-center gap-1">
          <span className="w-4 shrink-0 text-center">{">"}</span>
          <span className="truncate">Custom input...</span>
        </div>
      )}

      {/* 更多选项提示 */}
      {state.options.length > maxVisible && startIndex > 0 && (
        <div className="text-gray-500 text-xs">↑ more above</div>
      )}
      {state.options.length > maxVisible && startIndex + maxVisible < state.options.length && (
        <div className="text-gray-500 text-xs">↓ more below</div>
      )}
    </div>
  );
}

export function LcdDisplay({ uiState }: LcdDisplayProps) {
  const badgeColor = getBadgeColor(uiState);
  const badgeLabel = getBadgeLabel(uiState);

  return (
    <div className="border border-gray-700 rounded bg-gray-800 shrink-0">
      {/* 标题栏 */}
      <div className="flex items-center px-2 py-1 border-b border-gray-700 text-sm">
        <Monitor className="h-3 w-3 mr-2 text-gray-400" />
        <span className="text-gray-400">LCD Display</span>
        <Badge className={`${badgeColor} text-xs ml-auto`}>
          {badgeLabel}
        </Badge>
      </div>

      {/* LCD 内容区域 */}
      <div className="p-2 space-y-1.5">
        {/* Notification 区域 */}
        {uiState.type === "Working" && uiState.notification && (
          <div className={`${getNotificationBgColor(uiState.notification.level)} p-1.5 rounded text-sm font-mono truncate`}>
            {stripAnsi(uiState.notification.message)}
          </div>
        )}
        {/* Working 状态下 notification 为 null 时显示 lastNotification */}
        {uiState.type === "Working" && !uiState.notification && uiState.lastNotification && (
          <div className={`${getNotificationBgColor(uiState.lastNotification.level)} p-1.5 rounded text-sm font-mono truncate opacity-70`}>
            {stripAnsi(uiState.lastNotification.message)}
          </div>
        )}
        {/* 其他状态显示 lastNotification */}
        {uiState.type !== "Working" && getLastNotification(uiState) && (
          <div className={`${getNotificationBgColor(getLastNotification(uiState)!.level)} p-1.5 rounded text-sm font-mono truncate opacity-70`}>
            {stripAnsi(getLastNotification(uiState)!.message)}
          </div>
        )}

        {/* Choices 区域 */}
        {(uiState.type === "WaitingChoice" || uiState.type === "WaitingChoiceAllowCustom") && (
          <ChoicesView state={uiState} />
        )}

        {/* 输入框区域 (底部) */}
        <div className="border border-gray-700 rounded p-1.5 bg-gray-900 min-h-[1.5rem]">
          <div className="text-sm font-mono overflow-hidden">
            {renderInputArea(uiState)}
          </div>
        </div>
      </div>
    </div>
  );
}