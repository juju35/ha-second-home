"""Diagnostics: what was found, the settings and the plan (no name of a phone, a person or a visitor)."""

from __future__ import annotations

from typing import Any

from homeassistant.config_entries import ConfigEntry
from homeassistant.core import HomeAssistant

from .const import CONF_NAME, CONF_NOTIFY, CONF_RECORDINGS, VERSION
from .manager import settings_of


async def async_get_config_entry_diagnostics(hass: HomeAssistant, entry: ConfigEntry) -> dict[str, Any]:
    """The inventory and the plan of the entry."""
    manager = entry.runtime_data
    settings = settings_of(entry)
    settings.pop(CONF_NAME)
    return {
        "version": VERSION,
        "settings": {
            **settings,
            CONF_NOTIFY: len(settings[CONF_NOTIFY]),
            CONF_RECORDINGS: len(settings[CONF_RECORDINGS]),
        },
        "inventory": {**manager.inventory, "people": len(manager.inventory["people"])},
        "mode": manager.mode,
        "steps": [{k: v for k, v in s.items() if k != "name"} for s in manager.steps],
        "tasks": manager.tasks,
        "events": len(manager.async_snapshot()["events"]),
    }
