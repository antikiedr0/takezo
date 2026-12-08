import { useState } from 'react'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import remarkMath from 'remark-math'
import rehypeKatex from 'rehype-katex'
import rehypeHighlight from 'rehype-highlight'
import 'katex/dist/katex.min.css'
import { CheckIcon } from '../layout/Icons'

// Model bywa uczony na LaTeX-u z \( \) i \[ \], a remark-math rozumie tylko
// dolary. Zamieniamy je, zeby stare wiadomosci tez sie renderowaly.
function normalizeMath(text: string): string {
  return text
    .replace(/\\\[([\s\S]+?)\\\]/g, (_, body) => `\n\n$$${body}$$\n\n`)
    .replace(/\\\(([\s\S]+?)\\\)/g, (_, body) => `$${body}$`)
}

function CodeBar({ language, code }: { language: string | null; code: string }) {
  const [copied, setCopied] = useState(false)

  async function copy() {
    try {
      await navigator.clipboard.writeText(code)
      setCopied(true)
      setTimeout(() => setCopied(false), 1600)
    } catch {
      setCopied(false)
    }
  }

  return (
    <div className="code-cell__bar">
      <span className="code-cell__lang">{language ?? 'kod'}</span>
      <button type="button" className="code-cell__copy" onClick={copy}>
        {copied ? (
          <>
            <CheckIcon size={12} />
            Skopiowane
          </>
        ) : (
          'Kopiuj'
        )}
      </button>
    </div>
  )
}

// Odpowiedz agenta to artykul, nie dymek: pelna szerokosc kolumny czytania,
// szeryfowy krój i prawdziwy Markdown - naglowki, listy, wzory, tabele.
export function Article({ content }: { content: string }) {
  return (
    <div className="article">
      <ReactMarkdown
        remarkPlugins={[remarkGfm, remarkMath]}
        rehypePlugins={[rehypeKatex, [rehypeHighlight, { detect: true, ignoreMissing: true }]]}
        components={{
          // Blok kodu zamieniamy na komorke z paskiem i kopiowaniem; samo
          // kolorowanie robi rehype-highlight na dzieciach <pre>.
          pre({ children }) {
            const child = Array.isArray(children) ? children[0] : children
            const props = (child as { props?: { className?: string; children?: unknown } })?.props
            const language = /language-([\w-]+)/.exec(props?.className ?? '')?.[1] ?? null
            const text = String(props?.children ?? '').replace(/\n$/, '')

            return (
              <div className="code-cell">
                <CodeBar language={language} code={text} />
                <pre className="code-cell__body">{children}</pre>
              </div>
            )
          },
        }}
      >
        {normalizeMath(content)}
      </ReactMarkdown>
    </div>
  )
}
