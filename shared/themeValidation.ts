/** 主题偏好的运行时边界校验。 */
import { z } from 'zod'
import {
  MAX_THEME_FONT_SIZE,
  MIN_THEME_FONT_SIZE,
  type ThemePreferences,
} from './theme'

const colorSchema = z.string().regex(/^#[0-9a-f]{6}$/i, '颜色必须使用十六进制格式。')

export const themePreferencesSchema = z.object({
  appearanceMode: z.enum(['system', 'light', 'dark']),
  style: z.enum(['ink', 'comic']),
  fontSize: z.number().int().min(MIN_THEME_FONT_SIZE).max(MAX_THEME_FONT_SIZE),
  textColor: colorSchema.nullable(),
  accentColor: colorSchema.nullable(),
  background: z.object({
    fileName: z.string().trim().min(1).max(120),
    mime: z.enum(['image/jpeg', 'image/png', 'image/webp', 'image/gif']),
    updatedAt: z.number().int().positive(),
  }).nullable(),
}).strict()

export function normalizeThemePreferences(value: unknown): ThemePreferences | null {
  const parsed = themePreferencesSchema.safeParse(value)
  return parsed.success ? parsed.data : null
}