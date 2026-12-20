"""HexCall retrospective ranking check. Run with Python 3.9+ and no packages.

python hexcall_check.py              # read the two pinned public aggregates
python hexcall_check.py /path/to/dir # use local copies with the original filenames

One comparison, restricted to lineups followed on both subsequent UTC days.
The trend export includes only frequently observed groups, with a daily sample
floor. Missing groups are excluded, never assigned a poor placing. The patch
label is the dominant reported patch for the day. This is a descriptive check
of final-board rankings, not a test of player benefit or of all recommendations.
Pairs share lineups and are not independent. Players may recur across dates.
"""
import json
import sys
from datetime import datetime, timezone
from itertools import combinations
from pathlib import Path
from urllib.request import urlopen

ROOT = "https://raw.githubusercontent.com/buinguyenbaokhanh/hexcall/"
EARLY = ROOT + "2b86d87d4306f1289800a2f97cdca26f6335b009/data/global-all.json"
LATER = ROOT + "45a619827a5083ce171409170c1cd1f5ab287179/data/trends-global-all.json"
DAYS = ("2026-12-18", "2026-12-19")


def load(url):
    if len(sys.argv) > 1:
        return json.loads((Path(sys.argv[1]) / url.rsplit("/", 1)[1]).read_bytes())
    with urlopen(url, timeout=30) as source:
        return json.load(source)


def utc(ts):
    return datetime.fromtimestamp(ts, timezone.utc)


def compare(rows, key):
    # Each unordered pair has equal weight. Both forecasts are scored on
    # identical pairs. Exclude ties on any of the three scores.
    correct = total = 0
    for a, b in combinations(rows, 2):
        if any(a[k] == b[k] for k in ("initial", "popularity", "later")):
            continue
        correct += (a[key] < b[key]) == (a["later"] < b["later"])
        total += 1
    return f"{correct}/{total} ({100 * correct / total:.1f}%)" if total else "No pairs"


def main():
    early, later = load(EARLY), load(LATER)
    assert early["slice_id"] == later["slice_id"] == "global-all"
    start = datetime.fromisoformat(DAYS[0]).replace(tzinfo=timezone.utc)
    cutoff = utc(early["last_match_at"])
    assert cutoff <= utc(early["generated_at"]) < start
    assert utc(later["generated_at"]).date().isoformat() > DAYS[-1]
    assert all(later["day_patches"][d] == early["patch"] == "19.2" for d in DAYS)
    print(f"Patch {early['patch']} | last initial match {cutoff.isoformat()}")
    print(f"Follow-up dates (UTC) {DAYS[0]} and {DAYS[1]}")
    rows, missing = [], []
    # Match the exact strongest-trait and carry ID, not translated names.
    # daily series.comps entries are single UTC dates, not rolling windows.
    for signature, original in early["comps"].items():
        series = later["series"]["comps"].get(signature, [])
        dates = [p for p in series if p["d"] in DAYS]
        if sorted(p["d"] for p in dates) != list(DAYS):
            missing.append(signature)
            continue
        n = sum(p["n"] for p in dates)
        # Published daily mean placements are rounded to three decimals.
        mean = sum(p["n"] * p["place"] for p in dates) / n
        rows.append(dict(name=signature, initial=original["avg_placement"],
                         popularity=-original["n"], count=n, later=mean))
    print("Lineup ID | initial n | initial mean | follow-up n | follow-up mean")
    for r in sorted(rows, key=lambda x: x["initial"]):
        print(f"{r['name']} | {-r['popularity']} | {r['initial']:.3f} | "
              f"{r['count']} | {r['later']:.3f}")
    print("Missing from follow-up:", ", ".join(missing) or "none")
    print(f"Coverage: {len(rows)}/{len(early['comps'])} lineups, "
          f"{sum(r['count'] for r in rows):,} follow-up player outcomes")
    print("Pairwise agreement with subsequent mean placement (lower is better)")
    print("Earlier mean placement:", compare(rows, "initial"))
    print("Earlier popularity (higher count first):", compare(rows, "popularity"))


if __name__ == "__main__":
    main()
