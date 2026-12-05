import time

from app.extensions import db
from app.models import StoreSetting

DEFAULTS = {
    "store_name": "QALLI",
    "logo_url": "",
    "primary_color": "#FFD60A",
    "promo_text": "Tu tienda favorita, siempre contigo",
    "contact_phone": "",
    "contact_whatsapp": "",
    "contact_email": "",
    "contact_address": "",
    "shipping_cost": "8.00",
    "free_shipping_min": "99.00",
    "general_info": "",
    "currency": "S/",
}
PUBLIC_KEYS = list(DEFAULTS.keys())
_cache = {"t": 0, "v": None}


def get_settings(force=False):
    if not force and _cache["v"] is not None and time.time() - _cache["t"] < 30:
        return _cache["v"]
    vals = dict(DEFAULTS)
    for row in StoreSetting.query.all():
        if row.key in DEFAULTS and row.value is not None:
            vals[row.key] = row.value
    _cache.update(t=time.time(), v=vals)
    return vals


def save_settings(data: dict):
    for k, v in data.items():
        if k not in DEFAULTS:
            continue
        row = db.session.get(StoreSetting, k)
        if row is None:
            db.session.add(StoreSetting(key=k, value=str(v)))
        else:
            row.value = str(v)
    db.session.commit()
    _cache["v"] = None
