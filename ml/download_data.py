"""Download the Crop Recommendation dataset with integrity verification.

Source: Figshare mirror of the widely used "Crop Recommendation Dataset"
(originally published on Kaggle by Atharva Ingle). See docs/dataset_report.md.
The CSV is NOT committed to git because its licence is not formally stated.
"""
from __future__ import annotations

import hashlib
import sys
import urllib.request
from pathlib import Path

URL = "https://ndownloader.figshare.com/files/47707906"
EXPECTED_MD5 = "5e743dd4cf49f84d23a904cd51c9b5b8"
DOI = "10.6084/m9.figshare.26308696.v2"
DEST = Path(__file__).resolve().parent / "datasets" / "Crop_recommendation.csv"


def md5(path: Path) -> str:
    return hashlib.md5(path.read_bytes()).hexdigest()


def main() -> int:
    DEST.parent.mkdir(parents=True, exist_ok=True)
    if DEST.exists() and md5(DEST) == EXPECTED_MD5:
        print(f"Already present and verified: {DEST}")
        return 0
    print(f"Downloading {URL} (DOI {DOI}) ...")
    req = urllib.request.Request(URL, headers={"User-Agent": "agrismart-data-fetch/1.0"})
    with urllib.request.urlopen(req, timeout=60) as resp:
        data = resp.read()
    tmp = DEST.with_suffix(".tmp")
    tmp.write_bytes(data)
    got = md5(tmp)
    if got != EXPECTED_MD5:
        tmp.unlink()
        print(f"MD5 mismatch: expected {EXPECTED_MD5}, got {got}. File discarded.", file=sys.stderr)
        return 1
    tmp.replace(DEST)
    print(f"Saved and verified: {DEST} ({len(data)} bytes)")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
