import re
from collections import Counter
from difflib import get_close_matches
from math import log
from pathlib import Path

from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.models.entities import Chunk
from app.services.chunking import chunk_pages
from app.services.embeddings import embed_texts
from app.services.llm import generate_answer
from app.services.repository import replace_chunks, update_document_processed
from app.services.reranker import rerank_candidates
from app.services.text_extraction import extract_text_by_page
from app.services.vector_store import FaissVectorStore

_TOKEN_PATTERN = re.compile(r"\w+", re.UNICODE)
_BM25_K1 = 1.5
_BM25_B = 0.75
_RRF_K = 60
_QUERY_STOPWORDS = {
    "a", "an", "and", "are", "about", "be", "by", "can", "did", "do", "does",
    "for", "from", "how", "in", "is", "it", "of", "on", "or", "the", "their",
    "this", "that", "these", "those", "to", "was", "were", "what", "when", "where",
    "which", "who", "why", "with",
}


def _tokenize(text: str) -> list[str]:
    return _TOKEN_PATTERN.findall(text.casefold())


def _correct_query(query: str, chunks: list[Chunk]) -> str:
    vocabulary = sorted({
        token
        for chunk in chunks
        for token in _tokenize(chunk.text)
    })
    corrected_tokens = []
    for token in _tokenize(query):
        if token in vocabulary or len(token) < 4 or token in _QUERY_STOPWORDS:
            corrected_tokens.append(token)
            continue

        match = get_close_matches(token, vocabulary, n=1, cutoff=0.84)
        corrected_tokens.append(match[0] if match else token)

    return " ".join(corrected_tokens)


def _bm25_search(
    chunks: list[Chunk],
    query: str,
    top_n: int,
) -> list[dict]:
    query_terms = set(_tokenize(query))
    if not chunks or not query_terms:
        return []

    tokenized_chunks = [_tokenize(chunk.text) for chunk in chunks]
    nonempty_lengths = [len(tokens) for tokens in tokenized_chunks]
    average_length = sum(nonempty_lengths) / len(nonempty_lengths) if nonempty_lengths else 0
    if average_length == 0:
        return []

    document_frequency = Counter(
        term
        for tokens in tokenized_chunks
        for term in set(tokens)
    )
    inverse_document_frequency = {
        term: log(1 + (len(chunks) - document_frequency[term] + 0.5) / (document_frequency[term] + 0.5))
        for term in query_terms
        if document_frequency[term]
    }

    scored_chunks = []
    for chunk, tokens in zip(chunks, tokenized_chunks):
        term_frequencies = Counter(tokens)
        length_normalization = _BM25_K1 * (
            1 - _BM25_B + _BM25_B * len(tokens) / average_length
        )
        score = sum(
            inverse_document_frequency.get(term, 0.0)
            * term_frequencies[term]
            * (_BM25_K1 + 1)
            / (term_frequencies[term] + length_normalization)
            for term in query_terms
        )
        if score > 0:
            scored_chunks.append(
                {
                    "chunk_id": chunk.id,
                    "score": score,
                }
            )

    return sorted(scored_chunks, key=lambda item: item["score"], reverse=True)[:top_n]


def _reciprocal_rank_fusion(
    dense_results: list[dict],
    sparse_results: list[dict],
    top_k: int,
) -> list[dict]:
    fused_scores: dict[str, float] = {}
    for results in (dense_results, sparse_results):
        for rank, result in enumerate(results, start=1):
            chunk_id = result["chunk_id"]
            fused_scores[chunk_id] = fused_scores.get(chunk_id, 0.0) + 1 / (_RRF_K + rank)

    ranked_ids = sorted(fused_scores, key=fused_scores.get, reverse=True)[:top_k]
    return [{"chunk_id": chunk_id, "score": fused_scores[chunk_id]} for chunk_id in ranked_ids]


def _get_vector_store(settings) -> FaissVectorStore:
    model_dir = re.sub(r"[^A-Za-z0-9._-]+", "_", settings.embedding_model_name)
    return FaissVectorStore(settings.vector_store_dir / model_dir)


def _ensure_indexed(db: Session, vector_store: FaissVectorStore) -> None:
    if vector_store.size:
        return

    chunks = db.query(Chunk).order_by(Chunk.document_id, Chunk.chunk_index).all()
    if not chunks:
        return

    vectors = embed_texts([chunk.text for chunk in chunks])
    metadata = [
        {
            "document_id": chunk.document_id,
            "chunk_id": chunk.id,
            "chunk_index": chunk.chunk_index,
            "page_number": chunk.page_number,
        }
        for chunk in chunks
    ]
    vector_store.add(vectors, metadata)


def remove_document_from_index(settings, document_id: str) -> int:
    vector_store = _get_vector_store(settings)
    return vector_store.remove_documents({document_id})


def process_document(db: Session, document_id: str, file_path: str) -> dict:
    settings = get_settings()
    pages = extract_text_by_page(Path(file_path))
    chunks = chunk_pages(document_id=document_id, pages=pages)
    replace_chunks(db, document_id, chunks)

    vector_store = _get_vector_store(settings)
    _ensure_indexed(db, vector_store)
    if vector_store.size:
        indexed_ids = {item["chunk_id"] for item in vector_store.metadata}
        new_chunks = [chunk for chunk in chunks if chunk["id"] not in indexed_ids]
    else:
        new_chunks = chunks
    if new_chunks:
        vectors = embed_texts([chunk["text"] for chunk in new_chunks])
        metadata = [
            {
                "document_id": chunk["document_id"],
                "chunk_id": chunk["id"],
                "chunk_index": chunk["chunk_index"],
                "page_number": chunk["page_number"],
            }
            for chunk in new_chunks
        ]
        vector_store.add(vectors, metadata)
    update_document_processed(db, document_id, page_count=len(pages), chunk_count=len(chunks))

    return {"page_count": len(pages), "chunk_count": len(chunks)}


RAG_VERSIONS = {
    "v1_basic": {"label": "Basic RAG (V1)", "status": "implemented", "description": "E5 dense retrieval"},
    "v2_hybrid": {"label": "Hybrid RAG (V2)", "status": "implemented", "description": "E5 dense + BM25 with RRF"},
    "v3_reranked": {"label": "Hybrid + Cross-Encoder (V3)", "status": "implemented", "description": "V2 retrieval followed by cross-encoder reranking"},
    "v4_optimized": {"label": "Optimized / fine-tuned (V4)", "status": "planned", "description": "Future retrieval, prompt, or model improvements"},
}


def hybrid_search(db: Session, query: str, top_k: int, document_id: str | None = None, version: str = "v3_reranked") -> list[dict]:
    if version not in RAG_VERSIONS or RAG_VERSIONS[version]["status"] != "implemented":
        raise ValueError(f"RAG version '{version}' is not implemented")
    settings = get_settings()
    vector_store = _get_vector_store(settings)
    _ensure_indexed(db, vector_store)
    chunk_query = db.query(Chunk)
    if document_id:
        chunk_query = chunk_query.filter(Chunk.document_id == document_id)
    chunks = chunk_query.all()
    corrected_query = _correct_query(query, chunks) if version != "v1_basic" else query
    query_vector = embed_texts([corrected_query], is_query=True)
    candidate_count = max(top_k, settings.reranker_candidate_count)
    dense_results = vector_store.search(query_vector, candidate_count, document_id)
    if version == "v1_basic":
        fused_results = dense_results[:top_k]
    else:
        sparse_results = _bm25_search(chunks, corrected_query, candidate_count)
        fused_results = _reciprocal_rank_fusion(dense_results, sparse_results, candidate_count)

    chunks_by_id = {chunk.id: chunk for chunk in chunks}
    candidates = []
    for result in fused_results:
        chunk = chunks_by_id.get(result["chunk_id"])
        if chunk is not None:
            candidates.append(
                {
                    "document_id": chunk.document_id,
                    "chunk_id": chunk.id,
                    "filename": chunk.document.original_filename,
                    "page_number": chunk.page_number,
                    "chunk_index": chunk.chunk_index,
                    "score": result["score"],
                    "text": chunk.text,
                }
            )

    if version == "v3_reranked":
        return rerank_candidates(corrected_query, candidates, top_k)
    return candidates[:top_k]


async def answer_question(
    db: Session,
    question: str,
    top_k: int,
    document_id: str | None = None,
    history: list[dict] | None = None,
    version: str = "v3_reranked",
) -> dict:
    history = history or []
    recent_context = [
        message["content"][:300]
        for message in history[-4:]
        if message.get("role") in {"user", "assistant"}
    ]
    retrieval_query = " ".join([question, *recent_context])
    sources = hybrid_search(db, query=retrieval_query, top_k=top_k, document_id=document_id, version=version)
    context = "\n\n".join(
        (
            f"Source {index + 1} (page {source['page_number'] or 'n/a'}, "
            f"file: {source['filename']}):\n{source['text']}"
        )
        for index, source in enumerate(sources)
    )
    answer = await generate_answer(question, context, history=history)
    return {"answer": answer, "sources": sources}
