import json
import math
import time
import uuid
from datetime import UTC, datetime

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.core.security import require_api_key
from app.models.database import get_db
from app.models.entities import Chunk, Document, EvaluationDataset, EvaluationRun
from app.services.rag import RAG_VERSIONS, answer_question, hybrid_search

router = APIRouter(prefix="/evaluation", tags=["evaluation"], dependencies=[Depends(require_api_key)])


class ExampleIn(BaseModel):
    question: str = Field(min_length=3, max_length=2000)
    document_id: str
    relevant_chunk_ids: list[str] = Field(min_length=1)


class DatasetIn(BaseModel):
    name: str = Field(min_length=1, max_length=160)
    examples: list[ExampleIn] = Field(min_length=1)


class RunIn(BaseModel):
    dataset_name: str
    versions: list[str] = Field(default_factory=lambda: ["v1_basic", "v2_hybrid", "v3_reranked"], min_length=1)
    ks: list[int] = Field(default_factory=lambda: [1, 3, 5, 10], min_length=1)


class RatingIn(BaseModel):
    faithfulness: float = Field(ge=0, le=1)


def _dataset_out(row: EvaluationDataset) -> dict:
    return {"id": row.id, "name": row.name, "examples": json.loads(row.examples_json), "created_at": row.created_at.isoformat()}


@router.get("/versions")
def versions() -> list[dict]:
    return [{"id": key, **value} for key, value in RAG_VERSIONS.items()]


@router.get("/datasets")
def list_datasets(db: Session = Depends(get_db)) -> list[dict]:
    return [_dataset_out(row) for row in db.query(EvaluationDataset).order_by(EvaluationDataset.created_at.desc()).all()]


@router.get("/documents/{document_id}/chunks")
def document_chunks(document_id: str, db: Session = Depends(get_db)) -> list[dict]:
    if db.query(Document.id).filter_by(id=document_id).first() is None:
        raise HTTPException(404, "Document not found")
    return [{"id": row.id, "chunk_index": row.chunk_index, "page_number": row.page_number, "text": row.text}
            for row in db.query(Chunk).filter_by(document_id=document_id).order_by(Chunk.chunk_index).all()]


@router.post("/datasets")
def create_dataset(payload: DatasetIn, db: Session = Depends(get_db)) -> dict:
    for example in payload.examples:
        found = {row[0] for row in db.query(Chunk.id).filter(Chunk.document_id == example.document_id, Chunk.id.in_(example.relevant_chunk_ids)).all()}
        if found != set(example.relevant_chunk_ids):
            raise HTTPException(400, f"One or more labeled chunk IDs do not belong to document {example.document_id}")
    row = db.query(EvaluationDataset).filter_by(name=payload.name).first()
    if row is None:
        row = EvaluationDataset(id=uuid.uuid4().hex, name=payload.name)
        db.add(row)
    row.examples_json = json.dumps([item.model_dump() for item in payload.examples])
    db.commit()
    db.refresh(row)
    return _dataset_out(row)


def _ranking_metrics(retrieved: list[str], relevant: set[str], ks: list[int]) -> dict:
    output = {}
    for k in ks:
        top = retrieved[:k]
        hits = [1 if item in relevant else 0 for item in top]
        output[f"recall@{k}"] = sum(hits) / len(relevant)
        output[f"ndcg@{k}"] = (sum(hit / math.log2(i + 2) for i, hit in enumerate(hits)) /
                              sum(1 / math.log2(i + 2) for i in range(min(len(relevant), k))))
    output["mrr"] = next((1 / rank for rank, item in enumerate(retrieved, 1) if item in relevant), 0.0)
    return output


@router.post("/runs")
async def create_run(payload: RunIn, db: Session = Depends(get_db)) -> dict:
    dataset = db.query(EvaluationDataset).filter_by(name=payload.dataset_name).first()
    if dataset is None:
        raise HTTPException(404, "Evaluation dataset not found")
    if not payload.versions or any(v not in RAG_VERSIONS or RAG_VERSIONS[v]["status"] != "implemented" for v in payload.versions):
        raise HTTPException(400, "Select only implemented RAG versions")
    ks = sorted({max(1, min(int(k), 100)) for k in payload.ks})
    examples = json.loads(dataset.examples_json)
    results = []
    for version in payload.versions:
        rows = []
        for index, example in enumerate(examples):
            start = time.perf_counter()
            response = await answer_question(db, example["question"], max(ks), example["document_id"], version=version)
            latency_ms = (time.perf_counter() - start) * 1000
            retrieved_ids = [source["chunk_id"] for source in response["sources"]]
            metrics = _ranking_metrics(retrieved_ids, set(example["relevant_chunk_ids"]), ks)
            rows.append({"example_index": index, "question": example["question"], "answer": response["answer"],
                         "sources": response["sources"], "retrieved_chunk_ids": retrieved_ids,
                         "metrics": metrics, "latency_ms": latency_ms, "faithfulness": None})
        metric_names = [f"recall@{k}" for k in ks] + ["mrr"] + [f"ndcg@{k}" for k in ks]
        aggregate = {name: sum(row["metrics"][name] for row in rows) / len(rows) for name in metric_names} if rows else {}
        aggregate["response_latency_ms"] = sum(row["latency_ms"] for row in rows) / len(rows) if rows else None
        aggregate["answer_faithfulness"] = None
        aggregate["faithfulness_review_coverage"] = 0.0
        results.append({"version": version, "metrics": aggregate, "examples": rows})
    run = EvaluationRun(id=uuid.uuid4().hex, dataset_name=dataset.name, results_json=json.dumps(results))
    db.add(run)
    db.commit()
    return {"id": run.id, "dataset_name": dataset.name, "created_at": datetime.now(UTC).isoformat(), "results": results}


@router.get("/runs")
def list_runs(dataset_name: str | None = None, db: Session = Depends(get_db)) -> list[dict]:
    query = db.query(EvaluationRun)
    if dataset_name:
        query = query.filter(EvaluationRun.dataset_name == dataset_name)
    return [{"id": row.id, "dataset_name": row.dataset_name, "created_at": row.created_at.isoformat(), "results": json.loads(row.results_json)}
            for row in query.order_by(EvaluationRun.created_at.desc()).all()]


@router.put("/runs/{run_id}/faithfulness/{version}/{example_index}")
def rate_faithfulness(run_id: str, version: str, example_index: int, payload: RatingIn, db: Session = Depends(get_db)) -> dict:
    run = db.query(EvaluationRun).filter_by(id=run_id).first()
    if run is None:
        raise HTTPException(404, "Evaluation run not found")
    results = json.loads(run.results_json)
    group = next((item for item in results if item["version"] == version), None)
    if group is None or not 0 <= example_index < len(group["examples"]):
        raise HTTPException(404, "Evaluation result not found")
    group["examples"][example_index]["faithfulness"] = payload.faithfulness
    ratings = [item["faithfulness"] for item in group["examples"] if item["faithfulness"] is not None]
    group["metrics"]["faithfulness_review_coverage"] = len(ratings) / len(group["examples"]) if group["examples"] else 0.0
    group["metrics"]["answer_faithfulness"] = sum(ratings) / len(ratings) if ratings and len(ratings) == len(group["examples"]) else None
    run.results_json = json.dumps(results)
    db.commit()
    return {"run_id": run.id, "version": version, "answer_faithfulness": group["metrics"]["answer_faithfulness"]}
