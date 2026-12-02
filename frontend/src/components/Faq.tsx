import type { CSSProperties } from 'react'
import { ArrowUpRight, Plus } from './Icons'

const FAQS = [
  {
    question: 'Where do my documents go?',
    answer:
      'Files are stored in the deployment’s configured location — the local data/uploads folder by default, or your own S3 bucket when configured. Document metadata lives in SQLite locally or PostgreSQL in the cloud. Nothing is sent to a third party unless you explicitly configure the optional OpenAI fallback.',
  },
  {
    question: 'Which files can I upload?',
    answer:
      'PDF and DOCX documents up to 10 MB. DocuChat extracts the text with PyMuPDF or python-docx, preserves page references, splits the content into overlapping passages, and indexes each passage for retrieval.',
  },
  {
    question: 'How are answers kept grounded?',
    answer:
      'Retrieval runs in two directions: dense E5 embeddings through FAISS for meaning, and BM25 for exact vocabulary. Reciprocal-rank fusion combines both rankings before the answer model sees the retrieved context. Every response comes back with the source passages and page numbers it used.',
  },
  {
    question: 'Can I run it completely locally?',
    answer:
      'Yes. Ollama is the primary answer model and runs on your machine. The first request downloads the E5 embedding model. GPT-4o is used only when an OpenAI key is configured and Ollama is unavailable — and even then, it receives only the retrieved context.',
  },
  {
    question: 'Is there an API?',
    answer:
      'Yes. Every capability in the studio is backed by the FastAPI service. Browse the interactive Swagger documentation at /docs for upload, search, query, and summarization endpoints.',
  },
]

export function Faq() {
  return (
    <section className="section faq" id="questions" aria-labelledby="faq-title">
      <div className="shell faq__inner">
        <div className="faq__head" data-reveal>
          <p className="eyebrow">Questions</p>
          <h2 id="faq-title">
            The fine print,
            <br />
            <em>in plain sight.</em>
          </h2>
          <p>
            Everything you might want to know before handing over a document. If something is
            missing, the API documentation is a good next page.
          </p>
          <a className="text-link" href="/docs">
            Read the API docs
            <ArrowUpRight size={16} />
          </a>
        </div>

        <div className="faq__list" data-reveal style={{ '--reveal-delay': '80ms' } as CSSProperties}>
          {FAQS.map((item) => (
            <details className="faq__item" key={item.question}>
              <summary className="faq__summary">
                <span>{item.question}</span>
                <span className="faq__icon" aria-hidden="true">
                  <Plus size={17} />
                </span>
              </summary>
              <div className="faq__answer">
                <p>{item.answer}</p>
              </div>
            </details>
          ))}
        </div>
      </div>
    </section>
  )
}
