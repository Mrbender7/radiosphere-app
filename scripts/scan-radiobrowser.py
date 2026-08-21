#!/usr/bin/env python3
"""
Audit du dump Radio Browser pour la modération de contenu (RadioSphere.be).

Usage:
    python scripts/scan-radiobrowser.py [stations.json] [-o radios_suspectes.json]

Le dump complet se télécharge via :
    curl -H "User-Agent: RadioSphere/1.0" \
      https://de1.api.radio-browser.info/json/stations -o stations.json

Différences avec le script original :
  * correspondances par MOT ENTIER (évite « Mura*sam fm* », « *sam fm* Hampshire »
    qui sont des faux positifs connus) ;
  * les faux positifs déjà validés sont exclus du rapport ;
  * les UUID déjà présents dans src/services/contentFilter.ts sont marqués
    « déjà bloqué » au lieu d'être relistés comme nouveaux.

Le pays sensible est un SIGNAL DE REVUE, pas un critère de blocage :
la sortie doit toujours être relue à la main avant d'alimenter la blocklist.
"""

from __future__ import annotations

import argparse
import json
import re
import sys
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parents[1]
FILTER_TS = REPO_ROOT / "src" / "services" / "contentFilter.ts"

# Mots-clés à haut signal, testés en correspondance « mot entier ».
KEYWORDS = [
    "sam fm", "samaa fm", "سام",
    "al-masirah", "al masirah", "masirah", "المسيرة",
    "21 september", "الحادي والعشرين من سبتمبر",
    "al-manar", "al manar", "almanar", "المنار",
    "al-aqsa tv", "al aqsa tv", "alaqsa tv",
    "al jihad", "aljihad", "الجهاد",
    "houthi", "ansar allah", "ansarallah", "أنصار الله", "الحوثي",
    "hezbollah", "hizbullah", "hamas", "daesh", "taliban", "al shabaab",
]

# Pays dont les stations sont relues manuellement (revue, PAS blocage).
REVIEW_COUNTRIES = ["yemen"]

# UUID vérifiés comme inoffensifs — ne jamais les relister ni les bloquer.
KNOWN_FALSE_POSITIVES = {
    "484f4416-760b-4182-ba81-d07c7c59b8f4",  # SAM FM Hampshire (GB)
    "93f0757d-7dcb-440c-ab30-274f0c6e5425",  # SAM FM Hampshire (GB)
    "094d3902-d0c2-464b-a71a-10d7f3d30e7d",  # Tamil_Murasam FM (IN)
}


def load_blocked_uuids() -> set[str]:
    """Lit les UUID déjà présents dans stationIds de contentFilter.ts."""
    try:
        source = FILTER_TS.read_text(encoding="utf-8")
    except OSError:
        return set()
    block = re.search(r"stationIds:\s*\[(.*?)\]", source, re.S)
    if not block:
        return set()
    return {u.lower() for u in re.findall(r"[0-9a-fA-F-]{36}", block.group(1))}


def word_match(keyword: str, haystack: str) -> bool:
    """Correspondance par mot entier, compatible scripts non latins."""
    escaped = re.escape(keyword)
    if re.search(r"[a-z0-9]", keyword):
        pattern = rf"(?<![a-z0-9]){escaped}(?![a-z0-9])"
    else:  # arabe / hébreu / CJK : pas de frontière \b utilisable
        pattern = escaped
    return re.search(pattern, haystack) is not None


def scan(stations: list[dict], blocked: set[str]) -> list[dict]:
    flagged: list[dict] = []
    for station in stations:
        uuid = str(station.get("stationuuid", "")).lower()
        if uuid in KNOWN_FALSE_POSITIVES:
            continue

        name = str(station.get("name", "")).lower()
        country = str(station.get("country", "")).lower()
        tags = str(station.get("tags", "")).lower()

        reason = None
        for keyword in KEYWORDS:
            if word_match(keyword, name) or word_match(keyword, tags):
                reason = f"Mot-clé: {keyword}"
                break
        if reason is None and any(c in country for c in REVIEW_COUNTRIES):
            reason = "Revue manuelle (pays sensible)"
        if reason is None:
            continue

        flagged.append(
            {
                "name": station.get("name"),
                "country": station.get("country"),
                "stationuuid": station.get("stationuuid"),
                "reason": reason,
                "status": "déjà bloqué" if uuid in blocked else "à examiner",
            }
        )
    return flagged


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("input", nargs="?", default="stations.json")
    parser.add_argument("-o", "--output", default="radios_suspectes.json")
    args = parser.parse_args()

    try:
        stations = json.loads(Path(args.input).read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError) as exc:
        print(f"Erreur de lecture de {args.input} : {exc}", file=sys.stderr)
        return 1

    blocked = load_blocked_uuids()
    flagged = scan(stations, blocked)
    Path(args.output).write_text(
        json.dumps(flagged, indent=2, ensure_ascii=False), encoding="utf-8"
    )

    todo = sum(1 for f in flagged if f["status"] == "à examiner")
    print(
        f"{len(flagged)} station(s) signalée(s) — {todo} à examiner, "
        f"{len(flagged) - todo} déjà bloquée(s). Rapport : {args.output}"
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
