// 串口协议 - 重导出自 inputEvent.ts + 渲染数据协议

// 向后兼容重导出
export type { InputEvent, SerialEvent } from "./inputEvent";
export { SerialProtocolParser, createSerialParser } from "./inputEvent";

// ========== 渲染数据协议 ==========

import { UiState } from "./uiState";

// 设备渲染数据格式
export interface LcdRenderData {
  // 当前状态类型
  state: "Idle" | "Working" | "WaitingInput" | "WaitingChoice" | "WaitingChoiceAllowCustom";

  // 通知区域数据
  notification?: {
    level: string;
    message: string;
  };

  // 选择区域数据
  choices?: {
    title: string;
    options: string[];
    selectedIndex: number;
    selectedIndices: number[];
    multiSelect: boolean;
    allowCustomInput: boolean;
    customInput: string;
    cursorPos: number;
  };

  // 输入区域数据
  input?: {
    text: string;
    cursorPos: number;
  };
}

/**
 * 将 UiState 转换为设备渲染数据
 */
export function uiStateToRenderData(state: UiState): LcdRenderData {
  switch (state.type) {
    case "Idle": {
      return {
        state: "Idle",
        notification: state.lastNotification
          ? { level: state.lastNotification.level, message: state.lastNotification.message }
          : undefined,
      };
    }

    case "Working": {
      const notification = state.notification || state.lastNotification;
      return {
        state: "Working",
        notification: notification
          ? { level: notification.level, message: notification.message }
          : undefined,
      };
    }

    case "WaitingInput": {
      return {
        state: "WaitingInput",
        notification: state.lastNotification
          ? { level: state.lastNotification.level, message: state.lastNotification.message }
          : undefined,
        input: {
          text: state.currentInput,
          cursorPos: state.cursorPos,
        },
      };
    }

    case "WaitingChoice": {
      return {
        state: "WaitingChoice",
        notification: state.lastNotification
          ? { level: state.lastNotification.level, message: state.lastNotification.message }
          : undefined,
        choices: {
          title: state.title,
          options: state.options,
          selectedIndex: state.selectedIndex,
          selectedIndices: state.selectedIndices,
          multiSelect: state.multiSelect,
          allowCustomInput: false,
          customInput: "",
          cursorPos: 0,
        },
      };
    }

    case "WaitingChoiceAllowCustom": {
      return {
        state: "WaitingChoiceAllowCustom",
        notification: state.lastNotification
          ? { level: state.lastNotification.level, message: state.lastNotification.message }
          : undefined,
        choices: {
          title: state.title,
          options: state.options,
          selectedIndex: state.selectedIndex,
          selectedIndices: state.selectedIndices,
          multiSelect: state.multiSelect,
          allowCustomInput: true,
          customInput: state.customInput,
          cursorPos: state.cursorPos,
        },
      };
    }

    default:
      return { state: "Idle" };
  }
}