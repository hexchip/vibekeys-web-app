// UI 状态管理 - 映射固件 lcd.rs 的状态逻辑
//
// 状态机流程：
// 1. 服务端发送 choices 消息
// 2. 前端根据 allow_custom_input 进入 WaitingChoice 或 WaitingChoiceAllowCustom
// 3. 用户通过串口设备操作 (ROTATE_UP/DOWN 选择, GUI 切换, ACCEPT 确认)
// 4. 发送 ClientMessage 到服务端
//
// 特殊处理：空 options 时自动添加工具确认选项

import { InputEvent } from "./inputEvent";
import { ChoicesData, NotificationLevel } from "./messages";
import { ClientMessage, ClientMessageFactory } from "./messages";

// 工具确认选项（当后端返回空 options 时使用）
export const TOOL_CONFIRM_OPTIONS = [
  "Yes",
  "Yes, and don't ask again",
  "No",
];

// UI 状态类型定义
export type UiState =
  | { type: "Idle"; lastNotification?: { level: NotificationLevel; message: string } }
  | { type: "Working"; notification: { level: NotificationLevel; message: string } | null; lastNotification?: { level: NotificationLevel; message: string } }
  | { type: "WaitingInput"; currentInput: string; cursorPos: number; lastNotification?: { level: NotificationLevel; message: string } }
  | {
      type: "WaitingChoice";
      title: string;
      options: string[];
      selectedIndex: number;
      scrollOffset: number;
      multiSelect: boolean;
      selectedIndices: number[];
      isToolConfirm: boolean;
      lastNotification?: { level: NotificationLevel; message: string };
    }
  | {
      type: "WaitingChoiceAllowCustom";
      title: string;
      options: string[];
      selectedIndex: number;
      scrollOffset: number;
      multiSelect: boolean;
      selectedIndices: number[];
      customInput: string;
      cursorPos: number;
      lastNotification?: { level: NotificationLevel; message: string };
    };

// 事件处理结果
export interface SerialEventResult {
  newState: UiState;
  messages: ClientMessage[]; // 需要发送的消息（可能为空）
}

/**
 * 创建初始状态
 */
export function createInitialState(): UiState {
  return { type: "Idle" };
}

/**
 * 获取应保存的 lastNotification（优先使用 Working 的当前 notification）
 */
function getLastNotificationToPreserve(state: UiState): { level: NotificationLevel; message: string } | undefined {
  if (state.type === "Working" && state.notification) {
    return state.notification;
  }
  return state.lastNotification;
}

// ========== 消息计算（纯函数） ==========

/**
 * 计算输入事件需要发送的消息（纯函数，无副作用）
 */
export function computeMessagesToSend(state: UiState, event: InputEvent): ClientMessage[] {
  const messages: ClientMessage[] = [];

  switch (state.type) {
    case "Idle": {
      if (event === "GUI") {
        messages.push(ClientMessageFactory.sync());
      } else if (event === "SWITCH_MODE") {
        messages.push(ClientMessageFactory.ptyInputBytes(new Uint8Array([0x1b, 0x5b, 0x5a])));
      }
      break;
    }

    case "WaitingInput": {
      if (event === "ACCEPT" && state.currentInput.length > 0) {
        messages.push(ClientMessageFactory.inputText(state.currentInput));
      } else if (event === "SWITCH_MODE") {
        messages.push(ClientMessageFactory.ptyInputBytes(new Uint8Array([0x1b, 0x5b, 0x5a])));
      }
      break;
    }

    case "WaitingChoice": {
      if (event === "ACCEPT") {
        if (state.multiSelect) {
          messages.push(ClientMessageFactory.choices(state.selectedIndices, null, true));
        } else {
          messages.push(ClientMessageFactory.choice(state.selectedIndex));
        }
      } else if (event === "ESC") {
        if (state.isToolConfirm) {
          messages.push(ClientMessageFactory.choice(2));
        } else {
          messages.push(ClientMessageFactory.ptyInputBytes(new Uint8Array([0x1b])));
        }
      }
      break;
    }

    case "WaitingChoiceAllowCustom": {
      const isCustomInputMode = state.selectedIndex === -1;

      if (event === "ACCEPT") {
        if (isCustomInputMode && state.customInput.length > 0) {
          messages.push(ClientMessageFactory.inputText(state.customInput));
        } else if (state.multiSelect) {
          const customInputValue = state.customInput.length > 0 ? state.customInput : null;
          messages.push(ClientMessageFactory.choices(state.selectedIndices, customInputValue, true));
        } else {
          messages.push(ClientMessageFactory.choice(state.selectedIndex));
        }
      } else if (event === "ESC" && !isCustomInputMode) {
        messages.push(ClientMessageFactory.ptyInputBytes(new Uint8Array([0x1b])));
      }
      break;
    }

    case "Working": {
      if (event === "GUI") {
        messages.push(ClientMessageFactory.sync());
      } else if (event === "SWITCH_MODE") {
        messages.push(ClientMessageFactory.ptyInputBytes(new Uint8Array([0x1b, 0x5b, 0x5a])));
      }
      break;
    }
  }

  return messages;
}

// ========== 状态计算（纯函数） ==========

/**
 * 计算输入事件后的新状态（纯函数，无副作用）
 */
export function computeNewState(state: UiState, event: InputEvent): UiState {
  switch (state.type) {
    case "Idle": {
      // Idle 状态下，大部分事件无状态变化
      return state;
    }

    case "WaitingInput": {
      switch (event) {
        case "ACCEPT": {
          return {
            type: "Working",
            notification: null,
            lastNotification: state.lastNotification,
          };
        }
        case "ESC": {
          return { ...state, currentInput: "", cursorPos: 0 };
        }
        case "ROTATE_UP": {
          return { ...state, cursorPos: Math.max(0, state.cursorPos - 1) };
        }
        case "ROTATE_DOWN": {
          return { ...state, cursorPos: Math.min(state.currentInput.length, state.cursorPos + 1) };
        }
        case "BACKSPACE": {
          if (state.cursorPos > 0 && state.currentInput.length > 0) {
            const newInput =
              state.currentInput.slice(0, state.cursorPos - 1) +
              state.currentInput.slice(state.cursorPos);
            return { ...state, currentInput: newInput, cursorPos: state.cursorPos - 1 };
          }
          return state;
        }
        case "ULTRA_THINK": {
          const prefix = "UltraThink ";
          const newInput = prefix + state.currentInput;
          return { ...state, currentInput: newInput, cursorPos: prefix.length + state.cursorPos };
        }
        default:
          return state;
      }
    }

    case "WaitingChoice": {
      switch (event) {
        case "ACCEPT": {
          return {
            type: "Working",
            notification: null,
            lastNotification: state.lastNotification,
          };
        }
        case "ESC": {
          return { type: "Working", notification: null };
        }
        case "ROTATE_UP": {
          return { ...state, selectedIndex: Math.max(0, state.selectedIndex - 1) };
        }
        case "ROTATE_DOWN": {
          return { ...state, selectedIndex: Math.min(state.options.length - 1, state.selectedIndex + 1) };
        }
        case "ROTATE_PUSH": {
          return { ...state, scrollOffset: 0 };
        }
        case "GUI": {
          if (state.multiSelect) {
            const newSelectedIndices = state.selectedIndices.includes(state.selectedIndex)
              ? state.selectedIndices.filter((i) => i !== state.selectedIndex)
              : [...state.selectedIndices, state.selectedIndex];
            return { ...state, selectedIndices: newSelectedIndices };
          } else {
            return { ...state, selectedIndex: (state.selectedIndex + 1) % state.options.length };
          }
        }
        default:
          return state;
      }
    }

    case "WaitingChoiceAllowCustom": {
      const isCustomInputMode = state.selectedIndex === -1;

      switch (event) {
        case "ACCEPT": {
          return {
            type: "Working",
            notification: null,
            lastNotification: state.lastNotification,
          };
        }
        case "ESC": {
          if (isCustomInputMode) {
            return { ...state, customInput: "", cursorPos: 0 };
          } else {
            return {
              type: "Working",
              notification: null,
              lastNotification: state.lastNotification,
            };
          }
        }
        case "ROTATE_UP": {
          if (isCustomInputMode) {
            return { ...state, cursorPos: Math.max(0, state.cursorPos - 1) };
          } else {
            return { ...state, selectedIndex: Math.max(-1, state.selectedIndex - 1) };
          }
        }
        case "ROTATE_DOWN": {
          if (isCustomInputMode) {
            return { ...state, cursorPos: Math.min(state.customInput.length, state.cursorPos + 1) };
          } else {
            return { ...state, selectedIndex: Math.min(state.options.length - 1, state.selectedIndex + 1) };
          }
        }
        case "ROTATE_PUSH": {
          return { ...state, scrollOffset: 0 };
        }
        case "BACKSPACE": {
          if (isCustomInputMode && state.cursorPos > 0 && state.customInput.length > 0) {
            const newInput =
              state.customInput.slice(0, state.cursorPos - 1) +
              state.customInput.slice(state.cursorPos);
            return { ...state, customInput: newInput, cursorPos: state.cursorPos - 1 };
          }
          return state;
        }
        case "ULTRA_THINK": {
          if (isCustomInputMode) {
            const prefix = "UltraThink ";
            const newInput = prefix + state.customInput;
            return { ...state, customInput: newInput, cursorPos: prefix.length + state.cursorPos };
          }
          return state;
        }
        case "GUI": {
          if (state.multiSelect && !isCustomInputMode) {
            const newSelectedIndices = state.selectedIndices.includes(state.selectedIndex)
              ? state.selectedIndices.filter((i) => i !== state.selectedIndex)
              : [...state.selectedIndices, state.selectedIndex];
            return { ...state, selectedIndices: newSelectedIndices };
          } else {
            // 循环切换：选项0 → 选项1 → ... → 自定义输入(-1) → 选项0
            const newSelectedIndex = (state.selectedIndex + 1) % (state.options.length + 1);
            return {
              ...state,
              selectedIndex: newSelectedIndex === state.options.length ? -1 : newSelectedIndex,
            };
          }
        }
        default:
          return state;
      }
    }

    case "Working": {
      // Working 状态下，大部分事件无状态变化
      return state;
    }

    default:
      return state;
  }
}

/**
 * 根据服务器消息更新 UI 状态
 */
export function updateStateFromServerMessage(
  state: UiState,
  messageType: string,
  data: unknown
): UiState {
  switch (messageType) {
    case "get_input": {
      const preserved = getLastNotificationToPreserve(state);
      console.log("[updateState] get_input: preserved lastNotification:", preserved);
      // 进入等待输入状态
      return {
        type: "WaitingInput",
        currentInput: "",
        cursorPos: 0,
        lastNotification: preserved,
      };
    }

    case "choices": {
      const choicesData = data as ChoicesData;
      const prevLastNotification = getLastNotificationToPreserve(state);
      console.log("[updateState] choices: preserved lastNotification:", prevLastNotification);

      // 空 options 表示工具确认对话框，自动添加虚拟选项
      if (choicesData.options.length === 0) {
        return {
          type: "WaitingChoice",
          title: choicesData.title,
          options: TOOL_CONFIRM_OPTIONS,
          selectedIndex: 0,
          scrollOffset: 0,
          multiSelect: false,
          selectedIndices: [],
          isToolConfirm: true,
          lastNotification: prevLastNotification,
        };
      }

      if (choicesData.allow_custom_input) {
        return {
          type: "WaitingChoiceAllowCustom",
          title: choicesData.title,
          options: choicesData.options,
          selectedIndex: 0,
          scrollOffset: 0,
          multiSelect: choicesData.multi_select,
          selectedIndices: [],
          customInput: "",
          cursorPos: 0,
          lastNotification: prevLastNotification,
        };
      } else {
        return {
          type: "WaitingChoice",
          title: choicesData.title,
          options: choicesData.options,
          selectedIndex: 0,
          scrollOffset: 0,
          multiSelect: choicesData.multi_select,
          selectedIndices: [],
          isToolConfirm: false,
          lastNotification: prevLastNotification,
        };
      }
    }

    case "notification": {
      const notificationData = data as { level: NotificationLevel; message: string };
      const newNotification = { level: notificationData.level, message: notificationData.message };

      // 所有状态都保存 lastNotification
      if (state.type === "Working") {
        return {
          ...state,
          notification: newNotification,
          lastNotification: newNotification,
        };
      }
      // 其他状态：只更新 lastNotification
      return {
        ...state,
        lastNotification: newNotification,
      };
    }

    case "asr_result": {
      // ASR 结果插入到输入缓冲区（参考固件 show_asr_result 逻辑）
      const text = data as string;
      if (state.type === "WaitingInput") {
        // 已在输入模式 → 插入到光标位置
        const newInput =
          state.currentInput.slice(0, state.cursorPos) +
          text +
          state.currentInput.slice(state.cursorPos);
        return {
          ...state,
          currentInput: newInput,
          cursorPos: state.cursorPos + text.length,
        };
      } else {
        // Idle 或其他状态 → 切换到 WaitingInput
        return {
          type: "WaitingInput",
          currentInput: text,
          cursorPos: text.length,
          lastNotification: getLastNotificationToPreserve(state),
        };
      }
    }

    case "pty_out":
    case "status":
    case "screen_image":
      // 这些消息不改变 UI 状态，保持原状态
      return state;

    default:
      return state;
  }
}

/**
 * 处理输入事件，返回新状态和需要发送的消息（组合函数）
 * 注意：此函数用于向后兼容，新代码应直接使用 computeMessagesToSend 和 computeNewState
 */
export function handleInputEvent(
  state: UiState,
  event: InputEvent
): SerialEventResult {
  return {
    newState: computeNewState(state, event),
    messages: computeMessagesToSend(state, event),
  };
}

// 向后兼容别名
export const handleSerialEvent = handleInputEvent;