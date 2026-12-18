from fastapi.testclient import TestClient

from cohab import main


def test_public_pages_and_ownership(monkeypatch, tmp_path):
    monkeypatch.setattr(main, "FRONTEND_DIST", tmp_path)
    public = tmp_path / "public-pages"
    public.mkdir()
    (tmp_path / "index.html").write_text("app shell")
    client = TestClient(main.app)
    for slug in ("", "privacy", "terms", "contact", "delete-account", "about", "community-guidelines", "safety"):
        content = "<h1>" + (slug or "home") + "</h1>"
        (public / ((slug or "home") + ".html")).write_text(content)
        for accept in ("text/html", "*/*"):
            response = client.get("/" + slug, headers={"accept": accept})
            assert response.status_code == 200 and response.text == content
            assert response.headers["content-type"].startswith("text/html")
            assert "set-cookie" not in response.headers
        assert client.head("/" + slug).status_code == 200
    headers = {"accept": "text/html"}
    assert client.get("/profile", headers=headers).text == "app shell"
    assert client.get("/api/auth/me", headers=headers).status_code == 401
    assert client.get("/api/privacy", headers=headers).status_code == 404
    assert client.get("/media/no-such-photo", headers=headers).status_code == 404
    assert client.get("/health", headers=headers).json()["status"] in {"ok", "degraded"}
    proof = tmp_path / "googleTestOnly.html"
    assert client.get("/" + proof.name, headers=headers).status_code == 404
    proof.write_bytes(b"test bytes only")
    assert client.get("/" + proof.name, headers=headers).content == proof.read_bytes()
    assert main._dist_file("/../outside") is None
