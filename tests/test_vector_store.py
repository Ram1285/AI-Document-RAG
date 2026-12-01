import numpy as np

from app.services.vector_store import FaissVectorStore


def test_remove_documents_rebuilds_index(tmp_path):
    store = FaissVectorStore(tmp_path)
    vectors = np.array([[1.0, 0.0], [0.0, 1.0]], dtype="float32")
    store.add(
        vectors,
        [
            {"chunk_id": "chunk-a", "document_id": "doc-a", "text": "alpha"},
            {"chunk_id": "chunk-b", "document_id": "doc-b", "text": "beta"},
        ],
    )
    assert store.size == 2

    assert store.remove_documents({"doc-a"}) == 1
    assert store.size == 1
    assert [item["document_id"] for item in store.metadata] == ["doc-b"]

    reloaded = FaissVectorStore(tmp_path)
    assert reloaded.size == 1
    assert [item["chunk_id"] for item in reloaded.metadata] == ["chunk-b"]

    assert reloaded.remove_documents({"doc-b"}) == 1
    assert reloaded.size == 0
    assert not reloaded.index_path.exists()
    assert reloaded.metadata == []
