from typing import Literal

from pydantic import BaseModel, ConfigDict, Field


class DocumentOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    original_filename: str
    stored_filename: str
    status: str
    page_count: int
    chunk_count: int


class SourceOut(BaseModel):
    document_id: str
    chunk_id: str
    filename: str
    page_number: int | None
    chunk_index: int
    score: float
    text: str


class ConversationMessage(BaseModel):
    role: Literal["user", "assistant"]
    content: str = Field(..., min_length=1, max_length=3000)


class QueryRequest(BaseModel):
    question: str = Field(..., min_length=3)
    document_id: str | None = None
    top_k: int = Field(default=4, ge=1, le=10)
    history: list[ConversationMessage] = Field(default_factory=list, max_length=8)
    version: Literal["v1_basic", "v2_hybrid", "v3_reranked"] = "v3_reranked"


class QueryResponse(BaseModel):
    answer: str
    sources: list[SourceOut]


class SearchResponse(BaseModel):
    results: list[SourceOut]
