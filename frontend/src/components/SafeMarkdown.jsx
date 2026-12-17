function renderInlineMarkdown(text, keyPrefix) {
  const tokens = []
  const pattern = /(\*\*[^*]+\*\*|`[^`]+`)/g
  let lastIndex = 0
  let match

  while ((match = pattern.exec(text)) !== null) {
    if (match.index > lastIndex) {
      tokens.push(text.slice(lastIndex, match.index))
    }

    const token = match[0]
    if (token.startsWith('**') && token.endsWith('**')) {
      tokens.push(
        <strong
          key={`${keyPrefix}-b-${match.index}`}
          className="font-semibold text-white"
        >
          {token.slice(2, -2)}
        </strong>,
      )
    } else if (token.startsWith('`') && token.endsWith('`')) {
      tokens.push(
        <code
          key={`${keyPrefix}-c-${match.index}`}
          className="rounded bg-zinc-800 px-1 py-0.5 text-xs font-mono text-emerald-300"
        >
          {token.slice(1, -1)}
        </code>,
      )
    }

    lastIndex = match.index + token.length
  }

  if (lastIndex < text.length) {
    tokens.push(text.slice(lastIndex))
  }

  return tokens
}

function parseMarkdownBlocks(markdown) {
  const lines = String(markdown || '').replace(/\r\n/g, '\n').split('\n')
  const blocks = []
  let listType = null
  let listItems = []

  function flushList() {
    if (listItems.length > 0) {
      blocks.push({ type: listType, items: listItems })
      listType = null
      listItems = []
    }
  }

  for (const rawLine of lines) {
    const trimmed = rawLine.trim()
    if (!trimmed) {
      flushList()
      continue
    }

    if (trimmed.startsWith('### ')) {
      flushList()
      blocks.push({ type: 'h3', text: trimmed.slice(4).trim() })
      continue
    }

    if (trimmed.startsWith('## ')) {
      flushList()
      blocks.push({ type: 'h2', text: trimmed.slice(3).trim() })
      continue
    }

    if (trimmed.startsWith('# ')) {
      flushList()
      blocks.push({ type: 'h2', text: trimmed.slice(2).trim() })
      continue
    }

    const unorderedMatch = trimmed.match(/^[-*•]\s+(.+)$/)
    if (unorderedMatch) {
      if (listType !== 'ul') flushList()
      listType = 'ul'
      listItems.push(unorderedMatch[1].trim())
      continue
    }

    const orderedMatch = trimmed.match(/^\d+\.\s+(.+)$/)
    if (orderedMatch) {
      if (listType !== 'ol') flushList()
      listType = 'ol'
      listItems.push(orderedMatch[1].trim())
      continue
    }

    flushList()
    blocks.push({ type: 'p', text: trimmed })
  }

  flushList()
  return blocks
}

export default function SafeMarkdown({ content }) {
  const blocks = parseMarkdownBlocks(content)

  return (
    <div className="space-y-3 text-sm leading-relaxed text-zinc-200">
      {blocks.map((block, idx) => {
        if (block.type === 'h2') {
          return (
            <h3
              key={`b-${idx}`}
              className="text-base font-bold text-white pt-1 first:pt-0"
            >
              {renderInlineMarkdown(block.text, `h2-${idx}`)}
            </h3>
          )
        }

        if (block.type === 'h3') {
          return (
            <h4
              key={`b-${idx}`}
              className="text-xs sm:text-sm font-bold uppercase tracking-wide text-emerald-300 pt-2"
            >
              {renderInlineMarkdown(block.text, `h3-${idx}`)}
            </h4>
          )
        }

        if (block.type === 'ul') {
          return (
            <ul
              key={`b-${idx}`}
              className="space-y-1.5 pl-4 list-disc marker:text-emerald-400"
            >
              {block.items.map((item, itemIdx) => (
                <li key={`li-${idx}-${itemIdx}`}>
                  {renderInlineMarkdown(item, `ul-${idx}-${itemIdx}`)}
                </li>
              ))}
            </ul>
          )
        }

        if (block.type === 'ol') {
          return (
            <ol
              key={`b-${idx}`}
              className="space-y-1.5 pl-4 list-decimal marker:text-emerald-400"
            >
              {block.items.map((item, itemIdx) => (
                <li key={`li-${idx}-${itemIdx}`}>
                  {renderInlineMarkdown(item, `ol-${idx}-${itemIdx}`)}
                </li>
              ))}
            </ol>
          )
        }

        return (
          <p key={`b-${idx}`} className="text-zinc-200">
            {renderInlineMarkdown(block.text, `p-${idx}`)}
          </p>
        )
      })}
    </div>
  )
}
