#!/usr/bin/env python3
"""Aggiorna _data/imdb.csv e _data/rym.csv dagli export salvati in _exports/.

1. IMDb: Your ratings > Export, salva il .csv in _exports/
2. RYM: salva la pagina di esportazione dei voti (.html) in _exports/
3. python3 _tools/import_ratings.py

Se ci sono più file dello stesso tipo usa il più recente. _exports/ non finisce
né su git né sul sito.
"""
import csv
import html
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
IMDB_FIELDS = ["Your Rating", "Date Rated", "Title", "URL", "Title Type", "Year"]
RYM_FIELDS = ["kind", "artist", "title", "rating", "url"]
# Le altre uscite (ep, comp, djmix, mixtape...) contano come album
RYM_KINDS = {"single": "song", "video": "video", "musicvideo": "video"}


def newest(pattern):
    files = sorted((ROOT / "_exports").glob(pattern), key=lambda f: f.stat().st_mtime)
    return files[-1] if files else None


def text(fragment):
    return " ".join(html.unescape(re.sub(r"<[^>]+>", "", fragment)).split())


def number(rating):
    return f"{float(rating):g}"


def precise_rating(entry, stars):
    """Il voto scritto come tag (es. 3.75) vale più delle stelle, se c'è."""
    tags = re.findall(r'/stag/[^>]*>\s*(\d(?:\.\d+)?)\s*</a>', entry)
    valid = [t for t in tags if 0.5 <= float(t) <= 5]
    if len(valid) > 1:
        print(f"rym: più voti nei tag {valid}, uso le stelle ({stars})")
    return valid[0] if len(valid) == 1 else stars


def read_imdb(path):
    with path.open(encoding="utf-8-sig", newline="") as f:
        return [{k: row[k] for k in IMDB_FIELDS} for row in csv.DictReader(f)]


def read_rym(path):
    source = path.read_text(encoding="utf-8")
    releases, tracks = [], []
    for entry in re.split(r'(?=<tr id="page_catalog_item_\d)', source)[1:]:
        entry_id = int(re.match(r'<tr id="page_catalog_item_(\d+)', entry)[1])
        artist = re.search(r'<td class="or_q_artist">(.*?)</td>', entry, re.S)[1]
        # Nei nomi accreditati insieme segue l'elenco dei singoli artisti: si scarta
        artist = text(artist.split('<div class="credited_list"')[0])
        album = re.search(r'<td class="or_q_album">(.*?)</td>', entry, re.S)[1]
        url = re.search(r'href="(https://rateyourmusic\.com/release/(\w+)/[^"]*)"', album)
        rating = re.search(r'<td class="or_q_rating"[^>]*>\s*([\d.]+)', entry)
        link = html.unescape(url[1])
        if rating:
            releases.append((entry_id, {
                "kind": RYM_KINDS.get(url[2], "album"), "artist": artist,
                "title": text(album), "url": link,
                "rating": number(precise_rating(entry, rating[1]))}))
        for name, stars in re.findall(
                r'<span class="rendered_text">((?:(?!</tr>).)*?)</span></td>'
                r'(?:(?!</tr>).)*?title="([\d.]+) stars"', entry, re.S):
            tracks.append({"kind": "track", "artist": artist, "title": text(name),
                           "rating": number(stars), "url": link})
    # RYM non esporta le date, ma l'id cresce: prima le ultime aggiunte
    releases.sort(key=lambda r: r[0], reverse=True)
    return [r for _, r in releases] + tracks


def main():
    found = False
    for name, pattern, read, fields in (
            ("imdb", "*.csv", read_imdb, IMDB_FIELDS),
            ("rym", "*.html", read_rym, RYM_FIELDS)):
        path = newest(pattern)
        if not path:
            print(f"{name}: nessun file {pattern} in _exports/, lascio i dati attuali")
            continue
        found = True
        rows = read(path)
        if not rows:
            sys.exit(f"{name}: nessun voto trovato in {path.name}, il formato è cambiato?")
        with (ROOT / "_data" / f"{name}.csv").open("w", encoding="utf-8", newline="") as f:
            writer = csv.DictWriter(f, fields, lineterminator="\n")
            writer.writeheader()
            writer.writerows(rows)
        print(f"{name}: {len(rows)} voti da {path.name}")
    if not found:
        sys.exit(1)


if __name__ == "__main__":
    main()
