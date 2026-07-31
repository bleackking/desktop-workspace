/**
 * 主题数据的运行时边界校验。
 * IPC 与本地旧数据读取共用相同字段约束，但由调用方决定失败时拒绝还是回退。
 */
import { z } from 'zod'
import {
  MAX_CUSTOM_THEME_SCHEMES,
  MAX_THEME_BORDER_RADIUS,
  MAX_THEME_FONT_SIZE,
  MAX_THEME_NAME_LENGTH,
  MIN_THEME_BORDER_RADIUS,
  MIN_THEME_FONT_SIZE,
  THEME_EXPORT_FORMAT,
  THEME_EXPORT_SCHEMA_VERSION,
  THEME_SCHEMA_VERSION,
} from './theme'

const normalizedColorSchema = z
  .string()
  .regex(/^#[0-9a-f]{6}(?:[0-9a-f]{2})?$/, '颜色必须使用规范化十六进制格式。')

const themeColorsSchema = z
  .object({
    primary: normalizedColorSchema,
    success: normalizedColorSchema,
    warning: normalizedColorSchema,
    warningSurface: normalizedColorSchema,
    warningBorder: normalizedColorSchema,
    error: normalizedColorSchema,
    info: normalizedColorSchema,
    onAccent: normalizedColorSchema,
    canvas: normalizedColorSchema,
    surface: normalizedColorSchema,
    surfaceMuted: normalizedColorSchema,
    surfaceElevated: normalizedColorSchema,
    surfaceDisabled: normalizedColorSchema,
    text: normalizedColorSchema,
    textSecondary: normalizedColorSchema,
    textTertiary: normalizedColorSchema,
    textDisabled: normalizedColorSchema,
    border: normalizedColorSchema,
    borderSecondary: normalizedColorSchema,
    hover: normalizedColorSchema,
    selected: normalizedColorSchema,
    focus: normalizedColorSchema,
    overlay: normalizedColorSchema,
    highlight: normalizedColorSchema,
    favorite: normalizedColorSchema,
    translucentChrome: normalizedColorSchema,
    translucentPanel: normalizedColorSchema,
    translucentSurface: normalizedColorSchema,
    glassBorder: normalizedColorSchema,
    glassHighlight: normalizedColorSchema,
  })
  .strict()

export const themeVariantSchema = z
  .object({
    colors: themeColorsSchema,
    shape: z
      .object({
        borderRadius: z.number().int().min(MIN_THEME_BORDER_RADIUS).max(MAX_THEME_BORDER_RADIUS),
        fontSize: z.number().int().min(MIN_THEME_FONT_SIZE).max(MAX_THEME_FONT_SIZE),
        density: z.enum(['comfortable', 'compact']),
      })
      .strict(),
    effects: z
      .object({
        shadow: z.enum(['none', 'soft', 'strong']),
        motion: z.boolean(),
      })
      .strict(),
  })
  .strict()

const themeSchemeBaseSchema = z
  .object({
    schemaVersion: z.literal(THEME_SCHEMA_VERSION),
    id: z.string().regex(/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,63}$/),
    name: z.string().trim().min(1).max(MAX_THEME_NAME_LENGTH),
    light: themeVariantSchema,
    dark: themeVariantSchema,
  })
  .strict()

export const customThemeSchemeSchema = themeSchemeBaseSchema.extend({
  isBuiltIn: z.literal(false),
})

export const themeSchemeSchema = themeSchemeBaseSchema.extend({
  isBuiltIn: z.boolean(),
})

export const themeExportFileSchema = z
  .object({
    format: z.literal(THEME_EXPORT_FORMAT),
    schemaVersion: z.literal(THEME_EXPORT_SCHEMA_VERSION),
    scheme: themeSchemeSchema,
  })
  .strict()

export const themePreferencesSchema = z
  .object({
    appearanceMode: z.enum(['system', 'light', 'dark']),
    activeSchemeId: z.string().regex(/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,63}$/),
    customSchemes: z.array(customThemeSchemeSchema).max(MAX_CUSTOM_THEME_SCHEMES),
  })
  .strict()
  .superRefine((preferences, context) => {
    const customIds = new Set<string>()
    for (const scheme of preferences.customSchemes) {
      if (customIds.has(scheme.id)) {
        context.addIssue({
          code: 'custom',
          message: '自定义主题 ID 不能重复。',
          path: ['customSchemes'],
        })
      }
      customIds.add(scheme.id)
    }
  })