import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

/**
 * 移除 ANSI 转义序列（终端颜色控制码）
 * 例如: \u001b[96m -> 空
 */
export function stripAnsi(str: string): string {
  // ANSI 转义序列正则: ESC [ ... m 或 ESC [ ... 其他字母
  // eslint-disable-next-line no-control-regex
  return str.replace(/\x1b\[[0-9;]*[a-zA-Z]/g, '');
}
