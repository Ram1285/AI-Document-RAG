const PHRASES = [
  'Grounded answers',
  'PDF + DOCX',
  'Hybrid retrieval',
  'Page-level citations',
  'Local-first by default',
  'A paper trail for every answer',
]

function PhraseLine({ hidden = false }: { hidden?: boolean }) {
  return (
    <div className="ticker__group" aria-hidden={hidden || undefined}>
      {PHRASES.map((phrase) => (
        <span className="ticker__item" key={phrase}>
          {phrase}
          <span className="ticker__star" aria-hidden="true">
            ✳
          </span>
        </span>
      ))}
    </div>
  )
}

export function Ticker() {
  return (
    <div className="ticker" aria-label="DocuChat capabilities">
      <div className="ticker__track">
        <PhraseLine />
        <PhraseLine hidden />
      </div>
    </div>
  )
}
