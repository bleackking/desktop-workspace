/** Electron 全局快捷键录制使用的修饰键集合。 */
export const shortcutModifierCodes = new Set([
  'ControlLeft',
  'ControlRight',
  'AltLeft',
  'AltRight',
  'ShiftLeft',
  'ShiftRight',
  'MetaLeft',
  'MetaRight',
])

const shortcutSpecialKeys: Record<string, string> = {
  Space: 'Space',
  Enter: 'Enter',
  Tab: 'Tab',
  Backspace: 'Backspace',
  Delete: 'Delete',
  Insert: 'Insert',
  Home: 'Home',
  End: 'End',
  PageUp: 'PageUp',
  PageDown: 'PageDown',
  ArrowUp: 'Up',
  ArrowDown: 'Down',
  ArrowLeft: 'Left',
  ArrowRight: 'Right',
}

/** 将键盘事件转换为 Electron 可识别的快捷键按键名称。 */
function getShortcutKey(event: KeyboardEvent) {
  if (/^Key[A-Z]$/.test(event.code)) return event.code.slice(3)
  if (/^Digit[0-9]$/.test(event.code)) return event.code.slice(5)
  if (/^F(?:[1-9]|1\d|2[0-4])$/.test(event.code)) return event.code
  return shortcutSpecialKeys[event.code] ?? ''
}

/** 组合修饰键与主按键，普通字符必须搭配至少一个修饰键。 */
export function formatElectronShortcut(event: KeyboardEvent, isMacOS: boolean) {
  const key = getShortcutKey(event)
  if (!key) return ''

  const modifiers: string[] = []
  if (isMacOS && event.metaKey) modifiers.push('Command')
  if (event.ctrlKey) modifiers.push('Control')
  if (event.altKey) modifiers.push(isMacOS ? 'Option' : 'Alt')
  if (event.shiftKey) modifiers.push('Shift')

  const isFunctionKey = /^F(?:[1-9]|1\d|2[0-4])$/.test(key)
  if (!modifiers.length && !isFunctionKey) return ''
  return [...modifiers, key].join('+')
}
