"""Sidebar panel and its WebSocket commands.

The panel (``frontend/second-home-panel.js``) reads the states of the entities of other integrations and acts through
their services, so it only needs:

- ``second_home/inventory``: the levels, the rooms, the roles, the stays, the plan, the events and the settings;
- ``second_home/act``: I am leaving, I am here, heat now, skip this time;
- ``second_home/save_stay`` and ``second_home/remove_stay``: the stays and the visits;
- ``second_home/update_settings``: the settings of the Settings tab (administrators only).

Every user may open the panel unless the "administrators only" setting is on.
"""

from __future__ import annotations

from typing import Any

import voluptuous as vol
from homeassistant.auth.permissions.const import POLICY_CONTROL
from homeassistant.components import frontend, panel_custom, websocket_api
from homeassistant.config_entries import ConfigEntry, ConfigEntryState
from homeassistant.core import HomeAssistant, callback
from homeassistant.helpers import config_validation as cv
from homeassistant.util import dt as dt_util

from .const import (
    AUTOS,
    CAMERA_NAMES,
    CONF_ADMIN_ONLY,
    CONF_BADGE,
    CONF_CAMERA_NAMES,
    CONF_FRIGATE_PLAYER,
    CONF_FRIGATE_SD_STREAM,
    CONF_FROST,
    CONF_HOT_WATER_BEFORE,
    CONF_HUMIDITY,
    CONF_ILLUSTRATION_THEME,
    CONF_KEEP,
    CONF_NAME,
    CONF_NOTIFY,
    CONF_RECORDINGS,
    CONF_RECORDINGS_ADMIN,
    CONF_ROOM_ORDER,
    CONF_ROOMS,
    CONF_STYLE,
    CONF_TARGET,
    CONF_WATER_DELAY,
    DEFAULT_FRIGATE_SD_STREAM,
    DEFAULTS,
    DOMAIN,
    FRIGATE_PLAYERS,
    PANEL_ICON,
    PANEL_PATH,
    PANEL_TITLE,
    PANEL_URL,
    ROOM_TYPES,
    STYLES,
    THEMES,
    VERSION,
)
from .manager import SecondHomeManager, settings_of

# The frost alert stays this far under the temperature kept (°C)
FROST_GAP = 1


def _manager(hass: HomeAssistant) -> SecondHomeManager | None:
    entries = hass.config_entries.async_entries(DOMAIN)
    return entries[0].runtime_data if entries and entries[0].state is ConfigEntryState.LOADED else None


async def async_register_panel(hass: HomeAssistant, entry: ConfigEntry) -> None:
    """Add the second home to the sidebar, for every user unless the setting keeps it to administrators."""
    if PANEL_PATH in hass.data.get(frontend.DATA_PANELS, {}):
        frontend.async_remove_panel(hass, PANEL_PATH)
    await panel_custom.async_register_panel(
        hass,
        frontend_url_path=PANEL_PATH,
        webcomponent_name="second-home-panel",
        sidebar_title=settings_of(entry)[CONF_NAME] or PANEL_TITLE,
        sidebar_icon=PANEL_ICON,
        module_url=f"{PANEL_URL}?v={VERSION}",
        require_admin=settings_of(entry)[CONF_ADMIN_ONLY],
        config={"version": VERSION},
    )


@callback
def async_register_commands(hass: HomeAssistant) -> None:
    """The panel's WebSocket commands."""
    for command in (_ws_inventory, _ws_act, _ws_save_stay, _ws_remove_stay, _ws_update_settings):
        websocket_api.async_register_command(hass, command)


def _found(connection: websocket_api.ActiveConnection, msg: dict, manager: SecondHomeManager | None) -> bool:
    """The home is set up, and the user may see it: hiding the panel alone would leave its data readable."""
    if manager is None:
        connection.send_error(msg["id"], "not_found", "Second Home is not set up")
        return False
    if settings_of(manager.entry)[CONF_ADMIN_ONLY] and not connection.user.is_admin:
        connection.send_error(msg["id"], websocket_api.ERR_UNAUTHORIZED, "For administrators only")
        return False
    return True


def _may_act(connection: websocket_api.ActiveConnection, msg: dict, manager: SecondHomeManager) -> bool:
    """What the integration does for a stay, the user must be allowed to do: a read-only user only looks."""
    allowed = all(connection.user.permissions.check_entity(e, POLICY_CONTROL) for e in manager.controlled)
    if not allowed:
        connection.send_error(msg["id"], websocket_api.ERR_UNAUTHORIZED, "Not allowed to control the second home")
    return allowed


@websocket_api.websocket_command({vol.Required("type"): f"{DOMAIN}/inventory"})
@callback
def _ws_inventory(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict) -> None:
    manager = _manager(hass)
    if not _found(connection, msg, manager):
        return
    answer: dict[str, Any] = {
        **manager.async_snapshot(),
        "settings": settings_of(manager.entry),
        "sensor": manager.sensor_id,
    }
    if connection.user.is_admin:
        answer["phones"] = sorted(
            s for s in hass.services.async_services_for_domain("notify") if s.startswith("mobile_app_")
        )
    connection.send_result(msg["id"], answer)


@websocket_api.websocket_command(
    {vol.Required("type"): f"{DOMAIN}/act", vol.Required("action"): vol.In(("leave", "arrive", "heat", "skip"))}
)
@websocket_api.async_response
async def _ws_act(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict) -> None:
    manager = _manager(hass)
    if _found(connection, msg, manager) and _may_act(connection, msg, manager):
        await manager.async_act(msg["action"])
        connection.send_result(msg["id"])


@websocket_api.websocket_command(
    {
        vol.Required("type"): f"{DOMAIN}/save_stay",
        vol.Optional("stay_id"): vol.All(str, vol.Length(max=100)),
        vol.Required("kind"): vol.In(("stay", "visit")),
        vol.Optional("name", default=""): vol.All(str, vol.Length(max=100)),
        vol.Required("start"): cv.datetime,
        vol.Required("end"): cv.datetime,
    }
)
@websocket_api.async_response
async def _ws_save_stay(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict) -> None:
    manager = _manager(hass)
    if not _found(connection, msg, manager) or not _may_act(connection, msg, manager):
        return
    start, end = dt_util.as_utc(msg["start"]), dt_util.as_utc(msg["end"])
    if end <= start:
        connection.send_error(msg["id"], "invalid_format", "It ends before it starts")
        return
    known = {"id": msg["stay_id"]} if "stay_id" in msg else {}
    stay = {**known, "kind": msg["kind"], "name": msg["name"]}
    await manager.async_save_stay({**stay, "start": start.isoformat(), "end": end.isoformat()})
    connection.send_result(msg["id"])


@websocket_api.websocket_command(
    {vol.Required("type"): f"{DOMAIN}/remove_stay", vol.Required("stay_id"): vol.All(str, vol.Length(max=100))}
)
@websocket_api.async_response
async def _ws_remove_stay(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict) -> None:
    manager = _manager(hass)
    if _found(connection, msg, manager) and _may_act(connection, msg, manager):
        await manager.async_remove_stay(msg["stay_id"])
        connection.send_result(msg["id"])


def _between(low: float, high: float) -> vol.All:
    """A number kept between both ends: pressing + at the end changes nothing."""
    return vol.All(vol.Coerce(float), vol.Clamp(min=low, max=high))


@websocket_api.websocket_command(
    {
        vol.Required("type"): f"{DOMAIN}/update_settings",
        vol.Optional(CONF_NAME): vol.All(str, vol.Length(min=1, max=60)),
        vol.Optional(CONF_STYLE): vol.In(STYLES),
        vol.Optional(CONF_ROOMS): {
            str: {
                vol.Optional("type"): vol.In(ROOM_TYPES),
                vol.Optional("hidden"): bool,
                # Where it is drawn, against what goes by itself: True in the basement, False inside, or outside
                vol.Optional("basement"): vol.Any(bool, "outside"),
            },
        },
        vol.Optional(CONF_ROOM_ORDER): [str],
        vol.Optional(CONF_ADMIN_ONLY): bool,
        vol.Optional(CONF_BADGE): bool,
        vol.Optional(CONF_ILLUSTRATION_THEME): vol.In(THEMES),
        vol.Optional(CONF_CAMERA_NAMES): vol.In(CAMERA_NAMES),
        # Camera → the folder of its recordings in the media browser; an empty one is dropped
        vol.Optional(CONF_RECORDINGS): vol.All(
            {vol.All(str, vol.Match(r"^camera\.\w+$")): vol.All(str, vol.Length(max=500))},
            lambda folders: {camera: folder for camera, folder in folders.items() if folder},
        ),
        vol.Optional(CONF_RECORDINGS_ADMIN): bool,
        vol.Optional(CONF_FRIGATE_PLAYER): vol.In(FRIGATE_PLAYERS),
        # Emptied: back to the default
        vol.Optional(CONF_FRIGATE_SD_STREAM): vol.All(
            str, vol.Length(max=100), lambda stream: stream.strip() or DEFAULT_FRIGATE_SD_STREAM
        ),
        vol.Optional(CONF_NOTIFY): [vol.All(str, vol.Match(r"^mobile_app_\w+$"))],
        vol.Optional(CONF_KEEP): _between(5, 16),
        vol.Optional(CONF_TARGET): _between(15, 25),
        vol.Optional(CONF_FROST): _between(1, 12),
        vol.Optional(CONF_HUMIDITY): _between(50, 95),
        vol.Optional(CONF_WATER_DELAY): _between(0, 240),
        vol.Optional(CONF_HOT_WATER_BEFORE): _between(1, 24),
        **{vol.Optional(key): bool for key in AUTOS},
    }
)
@websocket_api.require_admin
@websocket_api.async_response
async def _ws_update_settings(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict) -> None:
    manager = _manager(hass)
    if not _found(connection, msg, manager):
        return
    entry = manager.entry
    changes = {key: msg[key] for key in DEFAULTS if key in msg}
    kept = {**settings_of(entry), **changes}
    if {CONF_KEEP, CONF_FROST} & changes.keys() and kept[CONF_FROST] > kept[CONF_KEEP] - FROST_GAP:
        # An alert above the temperature kept would never end
        changes[CONF_FROST] = max(1.0, kept[CONF_KEEP] - FROST_GAP)
    hass.config_entries.async_update_entry(entry, options={**entry.options, **changes})
    if CONF_ADMIN_ONLY in changes or CONF_NAME in changes:
        await async_register_panel(hass, entry)
    connection.send_result(msg["id"], {"settings": settings_of(entry)})
