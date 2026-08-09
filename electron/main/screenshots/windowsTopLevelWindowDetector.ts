/**
 * Windows 顶层窗口边界探测器。
 * 仅返回窗口几何信息，不读取窗口标题、进程路径或控件内容。
 */
import { execFile } from 'node:child_process'
import { screen } from 'electron'
import { z } from 'zod'
import type { ScreenshotRectangle } from '@shared/screenshot'

export interface WindowsRecognitionBounds {
  kind: 'window' | 'taskbar'
  bounds: ScreenshotRectangle
}

const nativeWindowBoundsSchema = z
  .array(
    z
      .object({
        Kind: z.enum(['window', 'taskbar']),
        Left: z.number().int(),
        Top: z.number().int(),
        Right: z.number().int(),
        Bottom: z.number().int(),
        BorderThickness: z.number().int().min(0).max(64),
      })
      .strict(),
  )
  .max(1_000)

const WINDOWS_ENUM_SCRIPT = [
  'Add-Type -TypeDefinition @"',
  'using System;',
  'using System.Collections.Generic;',
  'using System.Runtime.InteropServices;',
  'using System.Text;',
  'public static class WindowEnumerator',
  '{',
  '    private delegate bool EnumWindowsProc(IntPtr handle, IntPtr parameter);',
  '    [StructLayout(LayoutKind.Sequential)]',
  '    private struct Rect',
  '    {',
  '        public int Left;',
  '        public int Top;',
  '        public int Right;',
  '        public int Bottom;',
  '    }',
  '    public sealed class BoundsResult',
  '    {',
  '        public string Kind { get; set; }',
  '        public int Left { get; set; }',
  '        public int Top { get; set; }',
  '        public int Right { get; set; }',
  '        public int Bottom { get; set; }',
  '        public int BorderThickness { get; set; }',
  '    }',
  '    [DllImport("user32.dll")]',
  '    private static extern bool EnumWindows(EnumWindowsProc callback, IntPtr parameter);',
  '    [DllImport("user32.dll")]',
  '    private static extern bool IsWindowVisible(IntPtr handle);',
  '    [DllImport("user32.dll")]',
  '    private static extern bool IsIconic(IntPtr handle);',
  '    [DllImport("user32.dll", CharSet = CharSet.Unicode)]',
  '    private static extern int GetWindowTextLength(IntPtr handle);',
  '    [DllImport("user32.dll", CharSet = CharSet.Unicode)]',
  '    private static extern int GetClassName(IntPtr handle, StringBuilder name, int count);',
  '    [DllImport("user32.dll")]',
  '    private static extern bool GetWindowRect(IntPtr handle, out Rect bounds);',
  '    [DllImport("user32.dll")]',
  '    private static extern bool SetProcessDPIAware();',
  '    [DllImport("user32.dll")]',
  '    private static extern bool SetProcessDpiAwarenessContext(IntPtr value);',
  '    [DllImport("dwmapi.dll")]',
  '    private static extern int DwmGetWindowAttribute(',
  '        IntPtr handle, int attribute, out Rect value, int size);',
  '    [DllImport("dwmapi.dll")]',
  '    private static extern int DwmGetWindowAttribute(',
  '        IntPtr handle, int attribute, out int value, int size);',
  '    public static BoundsResult[] GetWindows()',
  '    {',
  '        try',
  '        {',
  '            SetProcessDpiAwarenessContext(new IntPtr(-4));',
  '        }',
  '        catch',
  '        {',
  '            try { SetProcessDPIAware(); } catch { }',
  '        }',
  '        var windows = new List<BoundsResult>();',
  '        EnumWindows((handle, parameter) =>',
  '        {',
  '            if (!IsWindowVisible(handle) || IsIconic(handle)) return true;',
  '            var classNameBuffer = new StringBuilder(256);',
  '            GetClassName(handle, classNameBuffer, classNameBuffer.Capacity);',
  '            var className = classNameBuffer.ToString();',
  '            var isTaskbar = className == "Shell_TrayWnd" ||',
  '                className == "Shell_SecondaryTrayWnd";',
  '            if (!isTaskbar && GetWindowTextLength(handle) <= 0) return true;',
  '            if (className == "Progman" ||',
  '                className == "WorkerW" ||',
  '                className == "ApplicationFrameInputSinkWindow") return true;',
  '            int cloaked;',
  '            try',
  '            {',
  '                if (DwmGetWindowAttribute(handle, 14, out cloaked, sizeof(int)) == 0 &&',
  '                    cloaked != 0) return true;',
  '            }',
  '            catch { }',
  '            Rect bounds;',
  '            var hasDwmBounds = false;',
  '            try',
  '            {',
  '                hasDwmBounds = DwmGetWindowAttribute(',
  '                    handle, 9, out bounds, Marshal.SizeOf(typeof(Rect))) == 0;',
  '            }',
  '            catch',
  '            {',
  '                bounds = new Rect();',
  '            }',
  '            if (!hasDwmBounds && !GetWindowRect(handle, out bounds)) return true;',
  '            if (bounds.Right - bounds.Left < 8 || bounds.Bottom - bounds.Top < 8) return true;',
  '            var borderThickness = 0;',
  '            if (!isTaskbar)',
  '            {',
  '                try',
  '                {',
  '                    int visibleBorderThickness;',
  '                    if (DwmGetWindowAttribute(',
  '                        handle, 37, out visibleBorderThickness, sizeof(int)) == 0)',
  '                    {',
  '                        borderThickness = Math.Max(0, Math.Min(visibleBorderThickness, 64));',
  '                    }',
  '                }',
  '                catch { }',
  '            }',
  '            windows.Add(new BoundsResult',
  '            {',
  '                Kind = isTaskbar ? "taskbar" : "window",',
  '                Left = bounds.Left,',
  '                Top = bounds.Top,',
  '                Right = bounds.Right,',
  '                Bottom = bounds.Bottom,',
  '                BorderThickness = borderThickness,',
  '            });',
  '            return true;',
  '        }, IntPtr.Zero);',
  '        return windows.ToArray();',
  '    }',
  '}',
  '"@',
  '$windows = [WindowEnumerator]::GetWindows()',
  'ConvertTo-Json -InputObject @($windows) -Compress',
].join('\n')

function executeWindowsWindowDetection() {
  return new Promise<string>((resolve, reject) => {
    execFile(
      'powershell.exe',
      ['-NoProfile', '-NonInteractive', '-Command', WINDOWS_ENUM_SCRIPT],
      { timeout: 4_000, windowsHide: true, maxBuffer: 1024 * 1024 },
      (error, stdout) => {
        if (error) reject(error)
        else resolve(stdout)
      },
    )
  })
}

/** 按 Windows Z 序从前到后返回全局 DIP 窗口边界。 */
export async function detectWindowsTopLevelWindowBounds(): Promise<
  WindowsRecognitionBounds[]
> {
  if (process.platform !== 'win32') return []
  try {
    const stdout = await executeWindowsWindowDetection()
    const rawValue: unknown = JSON.parse(stdout.trim() || '[]')
    const values = nativeWindowBoundsSchema.parse(
      Array.isArray(rawValue) ? rawValue : [rawValue],
    )
    return values
      .map((value) => {
        // Windows 11 的活动窗口强调色属于 DWM 外框，不应出现在窗口截图内容中。
        const borderThickness = value.Kind === 'window' ? value.BorderThickness : 0
        const topLeft = screen.screenToDipPoint({
          x: value.Left + borderThickness,
          y: value.Top + borderThickness,
        })
        const bottomRight = screen.screenToDipPoint({
          x: value.Right - borderThickness,
          y: value.Bottom - borderThickness,
        })
        return {
          kind: value.Kind,
          bounds: {
            x: topLeft.x,
            y: topLeft.y,
            width: bottomRight.x - topLeft.x,
            height: bottomRight.y - topLeft.y,
          },
        } satisfies WindowsRecognitionBounds
      })
      .filter((target) => target.bounds.width >= 8 && target.bounds.height >= 8)
  } catch {
    // 平台探测失败时保留整屏与自由选区，不让系统能力异常阻断截图。
    return []
  }
}
