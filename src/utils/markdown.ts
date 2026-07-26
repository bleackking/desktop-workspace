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

export function isSafeExternalUrl(value: string) {
  try {
    const protocol = new URL(value).protocol
    return protocol === 'https:' || protocol === 'http:' || protocol === 'mailto:'
  } catch {
    return false
  }
}
