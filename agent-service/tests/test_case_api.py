"""用例 CRUD 的 API 集成测试（内存库，无 LLM/浏览器）。"""
from __future__ import annotations


def test_create_list_get_delete(client):
    r = client.post("/api/v1/cases", json={"name": "t1", "natural_language": "做某事"})
    assert r.status_code == 201
    cid = r.json()["id"]
    assert r.json()["natural_language"] == "做某事"

    assert client.get(f"/api/v1/cases/{cid}").status_code == 200
    assert len(client.get("/api/v1/cases").json()) == 1

    assert client.delete(f"/api/v1/cases/{cid}").status_code == 204
    assert len(client.get("/api/v1/cases").json()) == 0


def test_default_target_url(client):
    """不传 target_url 时用默认 todomvc。"""
    r = client.post("/api/v1/cases", json={"name": "t", "natural_language": "x"})
    assert r.json()["target_url"] == "https://demo.playwright.dev/todomvc/#/"


def test_not_found_maps_to_404(client):
    """NotFoundError 经全局处理器映射为 404。"""
    r = client.get("/api/v1/cases/9999")
    assert r.status_code == 404
    assert r.json() == {"detail": "资源不存在"}


def test_patch_case(client):
    r = client.post("/api/v1/cases", json={"name": "t", "natural_language": "x"})
    cid = r.json()["id"]
    patched = client.patch(f"/api/v1/cases/{cid}", json={"name": "新名字"})
    assert patched.status_code == 200
    assert patched.json()["name"] == "新名字"
    # 未传字段保持不变
    assert patched.json()["natural_language"] == "x"
