from pathlib import Path

from fastapi.testclient import TestClient

from app.core.config import get_settings
from app.main import app
from app.models.database import init_db


def test_upload_pdf_saves_file():
    init_db()
    upload_dir = Path("data/test-uploads")
    upload_dir.mkdir(parents=True, exist_ok=True)
    stored_path = None

    def override_settings():
        settings = get_settings()
        return settings.model_copy(update={"upload_dir": upload_dir})

    app.dependency_overrides[get_settings] = override_settings

    client = TestClient(app)
    try:
        response = client.post(
            "/documents/upload?process=false",
            files={"file": ("sample.pdf", b"%PDF-1.4 test content", "application/pdf")},
        )

        assert response.status_code == 201
        payload = response.json()
        assert payload["message"] == "Document uploaded successfully"
        stored_filename = payload["document"]["stored_filename"]
        stored_path = upload_dir / stored_filename
        assert stored_filename.endswith(".pdf")
        assert stored_path.exists()
    finally:
        app.dependency_overrides.clear()
        if stored_path:
            stored_path.unlink(missing_ok=True)



def test_upload_rejects_unsupported_file_type():
    init_db()
    client = TestClient(app)
    response = client.post(
        "/documents/upload?process=false",
        files={"file": ("notes.txt", b"hello", "text/plain")},
    )

    assert response.status_code == 400
    assert "Unsupported file type" in response.json()["detail"]


def test_delete_document_removes_record_and_file(tmp_path):
    init_db()
    upload_dir = tmp_path / "uploads"
    upload_dir.mkdir(parents=True, exist_ok=True)

    def override_settings():
        settings = get_settings()
        return settings.model_copy(
            update={
                "upload_dir": upload_dir,
                "vector_store_dir": tmp_path / "vectors",
            }
        )

    app.dependency_overrides[get_settings] = override_settings
    client = TestClient(app)
    stored_path = None
    document_id = None
    try:
        upload_response = client.post(
            "/documents/upload?process=false",
            files={"file": ("remove-me.pdf", b"%PDF-1.4 test content", "application/pdf")},
        )
        assert upload_response.status_code == 201
        uploaded = upload_response.json()["document"]
        document_id = uploaded["id"]
        stored_path = upload_dir / uploaded["stored_filename"]
        assert stored_path.exists()

        delete_response = client.delete(f"/documents/{document_id}")
        assert delete_response.status_code == 200
        assert delete_response.json()["document_id"] == document_id
        assert not stored_path.exists()
        assert client.get(f"/documents/{document_id}").status_code == 404
        assert client.delete(f"/documents/{document_id}").status_code == 404
    finally:
        app.dependency_overrides.clear()
        if stored_path:
            stored_path.unlink(missing_ok=True)
