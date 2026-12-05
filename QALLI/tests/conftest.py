import os
import re

import pytest

TEST_DB = os.environ.get("TEST_DATABASE_URL", "postgresql://qalli:qalli@localhost/qalli_test")


@pytest.fixture()
def app(monkeypatch):
    from app import create_app
    from app.extensions import db
    from app.models import User
    from app.services import images
    import app.services.settings as st

    a = create_app({"SQLALCHEMY_DATABASE_URI": TEST_DB.replace("postgresql://", "postgresql+psycopg2://"),
                    "TESTING": True, "WTF_CSRF_ENABLED": True, "SECRET_KEY": "test",
                    "CLOUDINARY_CLOUD_NAME": "x", "CLOUDINARY_API_KEY": "x", "CLOUDINARY_API_SECRET": "x"})
    with a.app_context():
        db.drop_all()
        db.create_all()
        st._cache["v"] = None
        admin = User(full_name="Admin", username="admin", is_admin=True)
        admin.set_password("claveadmin123")
        db.session.add(admin)
        db.session.commit()
    # Cloudinary simulado: las pruebas no consumen cuota real
    calls = {"up": [], "del": []}

    def fake_cloud_upload(data, folder, resource_type, format):
        n = len(calls["up"]) + 1
        calls["up"].append((folder, len(data)))
        return {"secure_url": f"https://res.cloudinary.com/x/image/upload/{folder}/img{n}.webp", "public_id": f"{folder}/img{n}"}
    monkeypatch.setattr("cloudinary.uploader.upload", fake_cloud_upload)
    monkeypatch.setattr("cloudinary.uploader.destroy", lambda pid, resource_type: calls["del"].append(pid))
    a.calls = calls
    yield a
    with a.app_context():
        db.session.remove()
        db.drop_all()
        db.engine.dispose()


class Client:
    def __init__(self, app):
        self.c = app.test_client()
        self.token = None

    def refresh(self, path="/"):
        html = self.c.get(path).get_data(as_text=True)
        self.token = re.search(r'name="csrf-token" content="([^"]+)"', html).group(1)

    def req(self, method, url, json=None, **kw):
        if self.token is None:
            self.refresh()
        h = {"X-CSRFToken": self.token}
        return getattr(self.c, method)(url, json=json, headers=h, **kw)

    def get(self, url, **kw): return self.c.get(url, **kw)
    def post(self, url, json=None, **kw): return self.req("post", url, json, **kw)
    def put(self, url, json=None, **kw): return self.req("put", url, json, **kw)
    def patch(self, url, json=None, **kw): return self.req("patch", url, json, **kw)
    def delete(self, url, **kw): return self.req("delete", url, **kw)


@pytest.fixture()
def anon(app): return Client(app)


@pytest.fixture()
def admin(app):
    c = Client(app)
    assert c.post("/admin/api/login", {"username": "admin", "password": "claveadmin123"}).status_code == 200
    return c


@pytest.fixture()
def user(app):
    c = Client(app)
    r = c.post("/api/auth/register", {"full_name": "Ana Pérez", "username": "ana", "password": "secreto123",
                                      "confirm_password": "secreto123", "phone": "987654321"})
    assert r.status_code == 201
    return c


def png_bytes():
    import io
    from PIL import Image
    b = io.BytesIO()
    Image.new("RGB", (40, 30), (200, 100, 0)).save(b, "PNG")
    b.seek(0)
    return b
