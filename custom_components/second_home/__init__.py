"""Second Home: a sidebar panel that watches over a second home and gets it ready before you come."""

from __future__ import annotations

from pathlib import Path

from homeassistant.components import frontend
from homeassistant.components.http import StaticPathConfig
from homeassistant.config_entries import ConfigEntry
from homeassistant.const import Platform
from homeassistant.core import HomeAssistant
from homeassistant.helpers import config_validation as cv
from homeassistant.helpers.storage import Store
from homeassistant.helpers.typing import ConfigType

from .const import BADGE_URL, DOMAIN, I18N_URL, PANEL_PATH, PANEL_URL, VERSION
from .manager import SecondHomeManager
from .panel import async_register_commands, async_register_panel

CONFIG_SCHEMA = cv.config_entry_only_config_schema(DOMAIN)
PLATFORMS = [Platform.SENSOR]

type SecondHomeConfigEntry = ConfigEntry[SecondHomeManager]


async def async_setup(hass: HomeAssistant, config: ConfigType) -> bool:
    """Serve the panel, its badge and its language files, and add its commands."""
    base = Path(__file__).parent / "frontend"
    await hass.http.async_register_static_paths(
        [
            StaticPathConfig(PANEL_URL, str(base / "second-home-panel.js"), True),
            StaticPathConfig(BADGE_URL, str(base / "second-home-badge.js"), True),
            StaticPathConfig(I18N_URL, str(base / "i18n"), True),
        ]
    )
    async_register_commands(hass)
    return True


async def async_setup_entry(hass: HomeAssistant, entry: SecondHomeConfigEntry) -> bool:
    """Find the house, then add the sensorss, the panel and the sidebar's badge."""
    entry.runtime_data = manager = SecondHomeManager(hass, entry)
    await manager.async_start()
    await hass.config_entries.async_forward_entry_setups(entry, PLATFORMS)
    await async_register_panel(hass, entry)
    badge = f"{BADGE_URL}?v={VERSION}"
    frontend.add_extra_js_url(hass, badge)
    entry.async_on_unload(lambda: frontend.remove_extra_js_url(hass, badge))
    entry.async_on_unload(entry.add_update_listener(_options_updated))
    return True


async def _options_updated(hass: HomeAssistant, entry: SecondHomeConfigEntry) -> None:
    await entry.runtime_data.async_options_updated()


async def async_unload_entry(hass: HomeAssistant, entry: SecondHomeConfigEntry) -> bool:
    """Remove the sensors and the panel."""
    frontend.async_remove_panel(hass, PANEL_PATH)
    if not await hass.config_entries.async_unload_platforms(entry, PLATFORMS):
        return False
    await entry.runtime_data.async_flush()
    return True


async def async_remove_entry(hass: HomeAssistant, entry: SecondHomeConfigEntry) -> None:
    """Forget what was stored."""
    await Store(hass, 1, f"{DOMAIN}.{entry.entry_id}").async_remove()
