"""Names people give to their rooms and devices, compared without their case, accents nor punctuation."""

from __future__ import annotations

import re
import unicodedata

# Every entity of the house goes through here at each scan
_ACCENTS = re.compile("[\u0300-\u036f]")
_GAPS = re.compile(r"[\W_]+")
# The letters Unicode does not take apart
_LETTERS = str.maketrans({"ł": "l", "ø": "o", "đ": "d", "æ": "ae", "œ": "oe", "ß": "ss"})


def norm(text: str) -> str:
    """Lower case, without accents, everything that is no letter or digit as a space."""
    text = text.lower()
    if not text.isascii():
        text = _ACCENTS.sub("", unicodedata.normalize("NFD", text.translate(_LETTERS)))
    return _GAPS.sub(" ", text)


def words(names: str) -> re.Pattern[str]:
    """One of these words; ``word*`` also finds the longer ones, ``*word`` the words ending with it."""
    parts = [
        ("" if w.startswith("*") else r"\b")
        + re.escape(norm(w.strip("*")).strip())
        + (r"\w*" if w.endswith("*") else r"\b")
        for w in names.split(",")
    ]
    return re.compile("|".join(parts))
