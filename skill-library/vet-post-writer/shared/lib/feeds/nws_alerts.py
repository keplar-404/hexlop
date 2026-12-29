"""National Weather Service active alerts (api.weather.gov, GeoJSON, free).

NWS asks for a User-Agent that identifies the app; ours is set in _http.
Filter by state (`area=TX`), by forecast zone or county code (`zone=TXC113`),
or by a point (`point=32.78,-96.80`).
"""
from __future__ import annotations

import json
import urllib.parse

from .. import _http

BASE = "https://api.weather.gov/alerts/active"
FIXTURE = "nws-alerts-tx.json"
SOURCE = "National Weather Service"


def url(area: str = "", zone: str = "", point: str = "") -> str:
    q = {k: v for k, v in (("area", area), ("zone", zone), ("point", point)) if v}
    return BASE + "?" + urllib.parse.urlencode(q)


def fetch(area: str = "", zone: str = "", point: str = "") -> bytes:
    return _http.get_bytes(url(area, zone, point), headers={"Accept": "application/geo+json"})


def parse(raw: bytes, events=None) -> list[dict]:
    wanted = {e.lower() for e in events} if events else None
    out = []
    for f in json.loads(raw).get("features", []):
        p = f.get("properties", {})
        if wanted and p.get("event", "").lower() not in wanted:
            continue
        out.append({"id": p.get("id"), "event": p.get("event"), "severity": p.get("severity"),
                    "headline": p.get("headline"), "area": p.get("areaDesc"),
                    "zones": p.get("geocode", {}).get("UGC", []), "same": p.get("geocode", {}).get("SAME", []),
                    "onset": p.get("onset") or p.get("effective"), "ends": p.get("ends") or p.get("expires"),
                    "sender": p.get("senderName"), "instruction": (p.get("instruction") or "")[:500],
                    "link": p.get("@id") or p.get("id"),
                    # NWS reissues a warning under a new id at every update; the
                    # VTEC string identifies the event across updates (dedup key).
                    "vtec": (p.get("parameters", {}).get("VTEC") or [""])[0],
                    "message_type": p.get("messageType"),
                    "max_hail_size": (p.get("parameters", {}).get("maxHailSize") or [""])[0],
                    "max_wind_gust": (p.get("parameters", {}).get("maxWindGust") or [""])[0]})
    return out


def check(alerts: list[dict]) -> list[str]:
    return [] if all(a["id"] and a["event"] for a in alerts) else ["alert without id/event"]


def check_raw(raw: bytes) -> list[str]:
    d = json.loads(raw)
    return [] if isinstance(d.get("features"), list) else ["no features array"]
