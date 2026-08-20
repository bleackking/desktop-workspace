/**
 * 安全 Markdown 渲染器。
 * 禁用原始 HTML，并只允许受支持的外部链接协议。
 */
import MarkdownIt from 'markdown-it'

const markdown = new MarkdownIt({
  html: false,
  linkify: true,
  breaks: true,
  typographer: false,
})

const defaultLinkOpen =
  markdown.renderer.rules.link_open ??
  ((tokens, index, options, _environment, renderer) => renderer.renderToken(tokens, index, options))

markdown.renderer.rules.link_open = (tokens, index, options, environment, renderer) => {
  const href = tokens[index]?.attrGet('href') ?? ''
  if (!isSafeExternalUrl(href)) tokens[index]?.attrSet('href', '#')
  tokens[index]?.attrSet('rel', 'noreferrer noopener')
  return defaultLinkOpen(tokens, index, options, environment, renderer)
}

export function renderMarkdown(source: string) {
  return markdown.render(source)
}

function isSafeExternalUrl(value: string) {
  try {
    const protocol = new URL(value).protocol
    return protocol === 'https:' || protocol === 'http:' || protocol === 'mailto:'
  } catch {
    return false
  }
}

/** 拦截 Markdown 预览中的链接，并通过受限桌面接口打开安全的外部地址。 */
export async function openMarkdownExternalLink(event: MouseEvent) {
  const target = event.target
  if (!(target instanceof Element)) return

  const anchor = target.closest('a')
  if (!anchor) return

  event.preventDefault()
  const href = anchor.getAttribute('href') ?? ''
  if (isSafeExternalUrl(href)) await window.desktopWorkspace.app.openExternal(href)
}
