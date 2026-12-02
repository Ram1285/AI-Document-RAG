import logging
from functools import lru_cache

import numpy as np
from sentence_transformers import CrossEncoder

from app.core.config import get_settings

logger = logging.getLogger(__name__)


@lru_cache
def get_reranker() -> CrossEncoder:
    settings = get_settings()
    return CrossEncoder(settings.reranker_model_name)


def rerank_candidates(query: str, candidates: list[dict], top_k: int) -> list[dict]:
    if not candidates:
        return []

    settings = get_settings()
    candidates_to_score = candidates[: max(top_k, settings.reranker_candidate_count)]
    pairs = [(query, candidate["text"]) for candidate in candidates_to_score]

    try:
        scores = np.asarray(
            get_reranker().predict(pairs, batch_size=16, show_progress_bar=False)
        ).reshape(-1)
    except Exception:
        logger.exception("Cross-encoder reranking failed; preserving hybrid retrieval order")
        return candidates_to_score[:top_k]

    ranked = sorted(
        zip(candidates_to_score, scores),
        key=lambda item: float(item[1]),
        reverse=True,
    )
    return [
        {**candidate, "score": float(score)}
        for candidate, score in ranked[:top_k]
    ]
