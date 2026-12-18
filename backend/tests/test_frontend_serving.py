"""`cohab.main.serve_frontend` — the `/api` prefix strip and the
SPA-vs-API-collision avoidance a merged-origin deploy needs
(docs/DECISIONS.md). A throwaway `FRONTEND_DIST` via monkeypatch, so this
doesn't depend on whether `npm run build` has actually been run."""

from __future__ import annotations

import gzip
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

import cohab.main as main


@pytest.fixture()
def client(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> TestClient:
    (tmp_path / "index.html").write_text("<html>app shell</html>")
    (tmp_path / "app.js").write_text("console.log('hi')")
    monkeypatch.setattr(main, "FRONTEND_DIST", tmp_path)
    return TestClient(main.app)


@pytest.mark.parametrize("path", ["/.well-known/assetlinks.json", "/android-release.json"])
def test_android_metadata_never_serves_the_spa(client: TestClient, tmp_path: Path, path: str) -> None:
    headers = {"accept": "text/html,*/*"}
    assert client.get(path, headers=headers).status_code == 404
    file = tmp_path / path.lstrip("/")
    file.parent.mkdir(exist_ok=True)
    file.write_text('{"version": 1}')
    response = client.get(path, headers=headers)
    assert response.headers["content-type"] == "application/json"
    assert response.json() == {"version": 1}
    assert response.headers["cache-control"] == "no-cache"


def test_api_prefix_is_stripped_onto_the_real_route(client: TestClient) -> None:
    resp = client.get("/api/health")
    assert resp.status_code == 200
    assert resp.json() == {"status": "ok", "database": "ok"}


def test_bare_api_route_is_unaffected_for_non_navigation_callers(client: TestClient) -> None:
    """TestClient sends no `Accept: text/html` by default — the same shape
    as `fetch()` — so a bare API path must still reach its real handler,
    exactly as every other test in this suite relies on."""
    resp = client.get("/health")
    assert resp.status_code == 200
    assert resp.json() == {"status": "ok", "database": "ok"}


def test_a_page_navigation_gets_the_app_shell_even_at_a_colliding_api_path(client: TestClient) -> None:
    """`GET /matches` is both a frontend page and a real, auth-gated API
    route. A browser hard-refresh — signalled by `Accept: text/html` — must
    get the SPA shell, not the API's 401."""
    resp = client.get("/matches", headers={"accept": "text/html,application/xhtml+xml"})
    assert resp.status_code == 200
    assert resp.text == "<html>app shell</html>"


def test_an_unmatched_path_falls_back_to_the_app_shell(client: TestClient) -> None:
    resp = client.get("/matches/some-id", headers={"accept": "text/html"})
    assert resp.status_code == 200
    assert resp.text == "<html>app shell</html>"


def test_a_built_static_asset_is_served(client: TestClient) -> None:
    resp = client.get("/app.js", headers={"accept": "*/*"})
    assert resp.status_code == 200
    assert "hi" in resp.text


def test_missing_frontend_dist_is_a_no_op(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(main, "FRONTEND_DIST", tmp_path / "does-not-exist")
    resp = TestClient(main.app).get("/health")
    assert resp.status_code == 200


@pytest.mark.parametrize("encoding,compressed", [
    ("br, gzip, deflate", True), ("identity", False), ("gzip;q=0", False),
])
def test_hashed_bundle_delivery(
    client: TestClient, tmp_path: Path, encoding: str, compressed: bool,
) -> None:
    assets = tmp_path / "assets"
    assets.mkdir()
    js = assets / "index-Ab_1-234.js"
    js.write_bytes(b"console.log(42)")
    js.with_suffix(".js.gz").write_bytes(gzip.compress(js.read_bytes()))
    url = "/assets/" + js.name
    response = client.get(url, headers={"accept-encoding": encoding})
    assert response.content == js.read_bytes()
    assert ("gzip" == response.headers.get("content-encoding")) is compressed
    assert "immutable" in response.headers["cache-control"]
    assert "accept-encoding" in response.headers["vary"].lower()
    assert "javascript" in response.headers["content-type"]
    part = client.get(url, headers={"range": "bytes=0-2", "accept-encoding": "gzip"})
    assert part.content == b"con"
    assert "content-encoding" not in part.headers


def test_public_cache_boundaries(client: TestClient, tmp_path: Path) -> None:
    (tmp_path / "photos").mkdir()
    (tmp_path / "photos" / "room.webp").write_bytes(b"photo")
    assert client.get("/photos/room.webp").headers["cache-control"] == "public, max-age=86400"
    assert client.get("/app.js").headers["cache-control"] == "no-cache"
    assert client.get("/", headers={"accept": "text/html"}).headers["cache-control"] == "no-cache"
    assert "immutable" not in client.get("/api/health").headers.get("cache-control", "")
