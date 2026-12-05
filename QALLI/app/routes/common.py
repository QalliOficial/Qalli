import re
import time
from functools import wraps

from flask import session, jsonify, request

from app.extensions import db
from app.models import User

_fails = {}   # throttling en memoria (por proceso); suficiente para el plan Free (1 instancia)
MAX_FAILS, WINDOW = 8, 600


def err(msg, code=400, **extra):
    return jsonify({"error": msg, **extra}), code


def throttled(key):
    now = time.time()
    hits = [t for t in _fails.get(key, []) if now - t < WINDOW]
    _fails[key] = hits
    return len(hits) >= MAX_FAILS


def register_fail(key):
    _fails.setdefault(key, []).append(time.time())


def clear_fails(key):
    _fails.pop(key, None)


def current_user():
    uid = session.get("uid")
    if not uid:
        return None
    u = db.session.get(User, uid)
    if not u or not u.is_active or u.is_admin:
        session.pop("uid", None)
        return None
    return u


def current_admin():
    aid = session.get("aid")
    if not aid:
        return None
    u = db.session.get(User, aid)
    if not u or not u.is_active or not u.is_admin:
        session.pop("aid", None)
        return None
    return u


def login_required(fn):
    @wraps(fn)
    def w(*a, **k):
        u = current_user()
        if not u:
            return err("Inicia sesión para continuar.", 401)
        return fn(u, *a, **k)
    return w


def admin_required(fn):
    @wraps(fn)
    def w(*a, **k):
        u = current_admin()
        if not u:
            return err("No autorizado.", 401)
        return fn(*a, **k)
    return w


USERNAME_RE = re.compile(r"^[a-z0-9_.]{3,30}$")
PHONE_RE = re.compile(r"^\+?[0-9]{7,15}$")


def clean_str(v, maxlen, required=False):
    v = (v or "").strip() if isinstance(v, str) else ""
    if required and not v:
        return None
    return v[:maxlen]


def page_args():
    try:
        page = max(1, int(request.args.get("page", 1)))
    except ValueError:
        page = 1
    return page
