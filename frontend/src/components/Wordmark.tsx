import { LeafMark } from './Icons'

export function Wordmark({ className = '' }: { className?: string }) {
  return (
    <span className={`wordmark ${className}`.trim()}>
      <span className="wordmark__mark">
        <LeafMark size={34} />
      </span>
      <span className="wordmark__name">DocuChat</span>
    </span>
  )
}
