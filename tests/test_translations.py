"""Every translation file has the English keys, for the config flow and for the panel."""

import json
import re
from pathlib import Path

BASE = Path(__file__).parent.parent / "custom_components" / "second_home"
LANGS = {*("en", "fr", "de", "es", "it", "nl", "pt", "pl", "sr", "sr-Latn", "ro")}
LANGS |= {*("da", "sv", "bg", "ru", "uk", "hu", "sk", "cs", "sl", "lv", "el")}


def _read(folder: str) -> dict[str, dict]:
    return {p.stem: json.loads(p.read_text(encoding="utf-8")) for p in (BASE / folder).glob("*.json")}


def _paths(d, prefix=""):
    for k, v in d.items():
        yield from _paths(v, f"{prefix}{k}.") if isinstance(v, dict) else [f"{prefix}{k}"]


def test_config_flow_strings_in_every_language():
    files = _read("translations")
    assert set(files) == LANGS
    ref = sorted(_paths(files["en"]))
    for lang, data in files.items():
        assert sorted(_paths(data)) == ref, lang


def test_every_option_has_a_label():
    from custom_components.second_home.config_flow import STEPS

    steps = _read("translations")["en"]["options"]["step"]
    assert set(steps["init"]["menu_options"]) == {"home", *STEPS}
    for step, fields in STEPS.items():
        assert set(steps[step]["data"]) == set(fields), step


def test_panel_languages_have_every_key_and_placeholder():
    source = (BASE.parent.parent / "src" / "second-home-panel" / "core.js").read_text(encoding="utf-8")
    block = re.search(r"export const HM_EN = \{(.*?)\n\};", source, re.DOTALL).group(1)
    english = dict(re.findall(r'^\s+(\w+): "((?:[^"\\]|\\.)*)",$', block, re.MULTILINE))
    files = _read("frontend/i18n")
    assert set(files) == LANGS
    # The English file serves the notifications: the same strings as the panel's own
    assert files["en"] == english
    for lang, data in files.items():
        assert set(data) == set(english), lang
        for key, text in data.items():
            assert text.strip(), f"{lang}.{key}"
            assert sorted(re.findall(r"\{\w+\}", text)) == sorted(re.findall(r"\{\w+\}", english[key])), f"{lang}.{key}"
