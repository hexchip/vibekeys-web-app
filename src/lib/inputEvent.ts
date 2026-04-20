// 输入事件类型 - 对应固件 Event 枚举
// 抽象层：支持串口、键盘、虚拟按钮等多种输入源

// 输入事件类型
export type InputEvent =
  | "ACCEPT"
  | "ESC"
  | "ROTATE_UP"
  | "ROTATE_DOWN"
  | "ROTATE_PUSH"
  | "BACKSPACE"
  | "ULTRA_THINK"
  | "SWITCH_MODE"
  | "GUI"
  | "MIC_START"
  | "MIC_STOP";

// 向后兼容别名
export type SerialEvent = InputEvent;

// 事件命令映射表（用于串口协议解析）
const COMMAND_MAP: Record<string, InputEvent> = {
  "ACCEPT": "ACCEPT",
  "ESC": "ESC",
  "ROTATE_UP": "ROTATE_UP",
  "ROTATE_DOWN": "ROTATE_DOWN",
  "ROTATE_PUSH": "ROTATE_PUSH",
  "BACKSPACE": "BACKSPACE",
  "ULTRA_THINK": "ULTRA_THINK",
  "SWITCH_MODE": "SWITCH_MODE",
  "GUI": "GUI",
  "MIC_START": "MIC_START",
  "MIC_STOP": "MIC_STOP",
};

/**
 * 串口协议解析器 - 使用状态机模式
 * 将串口字节流解析为文本命令（换行分隔）
 */
export class SerialProtocolParser {
  private buffer: string = "";

  /**
   * 处理接收到的字节流
   * @param data Uint8Array 字节流
   * @returns 解析结果的数组，包含事件和原始命令
   */
  feed(data: Uint8Array): { event: InputEvent; rawCommand: string }[] {
    const results: { event: InputEvent; rawCommand: string }[] = [];

    // 将字节转换为字符串并追加到缓冲区
    const text = new TextDecoder("utf-8").decode(data);
    console.log("[SerialParser] Feed data, buffer before:", JSON.stringify(this.buffer));
    this.buffer += text;
    console.log("[SerialParser] Buffer after append:", JSON.stringify(this.buffer));

    // 调试：显示每个字符的 ASCII 码
    const charCodes = Array.from(this.buffer).map(c => `${c}(${c.charCodeAt(0)})`).join(" ");
    console.log("[SerialParser] Buffer chars:", charCodes);

    // 查找所有完整的命令
    // 支持两种分隔符：
    // 1. 真正的换行符 (ASCII 10)
    // 2. 字面反斜杠+n (ASCII 92 + 110)
    while (true) {
      // 检查真正的换行符 (ASCII 10)
      const newlineIndex = this.buffer.indexOf("\n");
      // 检查字面 \n (反斜杠 ASCII 92 + 字母 n ASCII 110)
      const literalSlash = String.fromCharCode(92); // \
      const literalN = "n";
      const literalSlashN = literalSlash + literalN; // \n (两个字符)
      const literalSlashNIndex = this.buffer.indexOf(literalSlashN);

      console.log("[SerialParser] Searching for delimiters...");
      console.log("[SerialParser]   newline (ASCII 10) index:", newlineIndex);
      console.log("[SerialParser]   literal \\n (92+110) index:", literalSlashNIndex, "searching for:", JSON.stringify(literalSlashN));

      if (newlineIndex === -1 && literalSlashNIndex === -1) {
        // 没有找到任何分隔符
        console.log("[SerialParser] No delimiter found, waiting for more data");
        break;
      }

      // 选择更近的分隔符
      let splitIndex: number;
      let splitLength: number;

      if (newlineIndex !== -1 && (literalSlashNIndex === -1 || newlineIndex < literalSlashNIndex)) {
        // 使用真正的换行符
        splitIndex = newlineIndex;
        splitLength = 1;
        console.log("[SerialParser] Using newline delimiter at", splitIndex);
      } else {
        // 使用字面 \n
        splitIndex = literalSlashNIndex!;
        splitLength = 2;
        console.log("[SerialParser] Using literal \\n delimiter at", splitIndex);
      }

      const command = this.buffer.slice(0, splitIndex).trim();
      this.buffer = this.buffer.slice(splitIndex + splitLength);
      console.log("[SerialParser] Extracted command:", JSON.stringify(command), "remaining buffer:", JSON.stringify(this.buffer));

      // 解析命令
      if (command.length > 0) {
        const event = this.parseCommand(command);
        if (event) {
          console.log("[SerialParser] Parsed event:", event);
          results.push({ event, rawCommand: command });
        } else {
          console.warn(`[SerialParser] Unknown serial command: "${command}"`);
        }
      } else {
        console.log("[SerialParser] Command is empty after trim, skipping");
      }
    }

    console.log("[SerialParser] Results:", results, "Remaining buffer:", JSON.stringify(this.buffer));

    // 防止缓冲区过大（丢弃超长未完成的数据）
    if (this.buffer.length > 256) {
      console.warn("[SerialParser] Buffer overflow, discarding data");
      this.buffer = "";
    }

    return results;
  }

  /**
   * 解析单个命令字符串
   */
  private parseCommand(command: string): InputEvent | null {
    // 大小写不敏感匹配
    const upperCommand = command.toUpperCase();
    return COMMAND_MAP[upperCommand] ?? null;
  }

  /**
   * 清空缓冲区
   */
  reset(): void {
    this.buffer = "";
  }
}

/**
 * 创建新的解析器实例
 */
export function createSerialParser(): SerialProtocolParser {
  return new SerialProtocolParser();
}