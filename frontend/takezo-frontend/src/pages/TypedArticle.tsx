import { useEffect, useState } from 'react'
import { Article } from './Article'

const CHARS_PER_TICK = 6
const TICK_MS = 16

// Odpowiedz przychodzi z serwera w calosci (backend nie strumieniuje), wiec
// odslanianie jest po stronie przegladarki - tylko dla wiadomosci, ktore
// przyszly w tej sesji. Historia pokazuje sie od razu, bo nikt nie chce
// ogladac, jak maszyna "przepisuje" wczorajsza rozmowe.
export function TypedArticle({ content }: { content: string }) {
  const reduced =
    typeof window !== 'undefined' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches

  // Tresc wiadomosci nie zmienia sie po utworzeniu (kazda ma swoj key), wiec
  // stan startowy wystarczy ustawic raz - bez resetowania go w efekcie.
  const [shown, setShown] = useState(reduced ? content.length : 0)

  useEffect(() => {
    if (reduced) {
      return
    }

    const timer = setInterval(() => {
      setShown((current) => {
        if (current >= content.length) {
          clearInterval(timer)
          return current
        }
        return current + CHARS_PER_TICK
      })
    }, TICK_MS)

    return () => clearInterval(timer)
  }, [content.length, reduced])

  const done = shown >= content.length
  // Markdown ucinany w polowie skladni mignalby surowym znakiem (** albo ```),
  // wiec do czasu konca tniemy na ostatniej spacji.
  const partial = done ? content : content.slice(0, content.lastIndexOf(' ', shown) + 1)

  return (
    <div className={done ? undefined : 'typing'}>
      <Article content={partial} />
    </div>
  )
}
