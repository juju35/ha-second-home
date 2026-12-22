"""The rules, over plain values: when the heating starts, what gets ready before a stay, and what needs attention."""

from __future__ import annotations

from datetime import datetime, timedelta
from typing import Any

from homeassistant.const import STATE_UNAVAILABLE, STATE_UNKNOWN, UnitOfTemperature
from homeassistant.core import HomeAssistant, State
from homeassistant.util import dt as dt_util
from homeassistant.util.unit_conversion import TemperatureConverter

from .const import (
    ARRIVING,
    CONF_AUTO_HEAT,
    CONF_AUTO_HOT_WATER,
    CONF_AUTO_LIGHTS,
    CONF_AUTO_WATER,
    CONF_FROST,
    CONF_HOT_WATER_BEFORE,
    CONF_HUMIDITY,
    EMPTY,
    OCCUPIED,
)

# °C gained per hour when it is 10 °C outside, until a first preheating has been measured
RATE = 1.0
MARGIN = timedelta(hours=1)
LONGEST = timedelta(hours=48)
WATER_BEFORE = timedelta(minutes=90)
LIGHTS_BEFORE = timedelta(minutes=30)
# Under this, a pipe may have frozen: the water is not opened by itself
FROZEN = 1
LOW_BATTERY = 15
NO_SHOW = timedelta(hours=12)


def number(state: State | None) -> float | None:
    """A state's number, None when it has none."""
    if state is None:
        return None
    try:
        value = float(state.state)
    except ValueError:
        return None
    return value if abs(value) < float("inf") else None


def celsius(state: State | None) -> float | None:
    """A temperature in °C: a sensor's, or the one a thermostat measures."""
    if state is None:
        return None
    if state.domain == "climate":
        value, unit = state.attributes.get("current_temperature"), state.attributes.get("temperature_unit")
        if not isinstance(value, (int, float)) or state.state == STATE_UNAVAILABLE:
            return None
    else:
        value, unit = number(state), state.attributes.get("unit_of_measurement")
    if value is None:
        return None
    if unit == UnitOfTemperature.FAHRENHEIT:
        return TemperatureConverter.convert(value, unit, UnitOfTemperature.CELSIUS)
    return float(value)


def pace(outside: float | None) -> float:
    """How much slower a house warms when it is cold outside: 1 at 10 °C, 0.6 at −10 °C."""
    return 1.0 if outside is None else min(1.2, max(0.4, 1 - (10 - outside) * 0.02))


def heating_time(temperature: float | None, target: float, outside: float | None, rate: float) -> timedelta:
    """How long the house takes to go from this temperature to the wished one."""
    if temperature is None:
        return timedelta(hours=12)
    if temperature >= target:
        return timedelta()
    return min(LONGEST, timedelta(hours=(target - temperature) / (rate * pace(outside))) + MARGIN)


def learned(rate: float, gained: float, hours: float, outside: float | None) -> float:
    """The rate corrected by a preheating that was measured: half the old one, half the new one."""
    if hours < 1 or gained < 1:
        return rate
    return round(min(5, max(0.1, (rate + gained / hours / pace(outside)) / 2)), 3)


def plan(
    stay: dict[str, Any],
    visits: list[dict[str, Any]],
    settings: dict[str, Any],
    has: dict[str, bool],
    *,
    now: datetime,
    heating: timedelta,
    done: list[str],
) -> list[dict[str, Any]]:
    """What gets ready before the stay, in the order of the hours."""
    start = dt_util.parse_datetime(stay["start"])
    if start is None:
        return []
    steps = [
        {"kind": "visit", "at": at, "name": v["name"], "auto": True, "done": at <= now}
        for v in visits
        if (at := dt_util.parse_datetime(v["start"])) and now - timedelta(days=1) <= at < start
    ][:2]
    hot = timedelta(hours=settings[CONF_HOT_WATER_BEFORE])
    for kind, before, auto in (
        ("heat", heating, CONF_AUTO_HEAT),
        ("hot_water", hot, CONF_AUTO_HOT_WATER),
        ("water", WATER_BEFORE, CONF_AUTO_WATER),
        ("lights", LIGHTS_BEFORE, CONF_AUTO_LIGHTS),
    ):
        if has[kind]:
            steps.append(
                {"kind": kind, "at": start - before, "name": None, "auto": settings[auto], "done": kind in done}
            )
    steps.sort(key=lambda s: s["at"])
    return [*steps, {"kind": "arrive", "at": start, "name": None, "auto": True, "done": False}]


def rooms_of(inventory: dict[str, Any]) -> list[dict[str, Any]]:
    """Every room, from the top of the house to its cellar: one hidden from the drawing is protected like the others."""
    return [r for level in inventory["levels"] for r in level["rooms"]]


def coldest(hass: HomeAssistant, inventory: dict[str, Any]) -> tuple[float, str] | None:
    """The coldest room and its temperature."""
    found = [
        (t, r["name"])
        for r in rooms_of(inventory)
        if r["temperature"] and (t := celsius(hass.states.get(r["temperature"]))) is not None
    ]
    return min(found) if found else None


def average(hass: HomeAssistant, inventory: dict[str, Any]) -> float | None:
    """The mean temperature of the heated rooms, else of every room."""
    rooms = [r for r in rooms_of(inventory) if r["temperature"]]
    values = [celsius(hass.states.get(r["temperature"])) for r in ([r for r in rooms if r["climates"]] or rooms)]
    known = [v for v in values if v is not None]
    return sum(known) / len(known) if known else None


def _name(state: State) -> str:
    return str(state.attributes.get("friendly_name") or state.entity_id)


def is_open(state: State | None) -> bool:
    """Is the water main open: a valve, or a switch that opens it?"""
    return state is not None and state.state in ("open", "opening", "on")


def evaluate(  # noqa: PLR0912
    hass: HomeAssistant,
    inventory: dict[str, Any],
    settings: dict[str, Any],
    *,
    now: datetime,
    mode: str,
    stay: dict[str, Any] | None,
    closing: bool,
    failed: list[str],
) -> list[dict[str, Any]]:
    """What needs attention, alerts first: ``{"key", "kind", "level", …values}``, numbers and names, no sentence."""
    roles, get = inventory["roles"], hass.states.get
    tasks: list[dict[str, Any]] = []

    def add(kind: str, level: str, key: str = "", **values: Any) -> None:
        tasks.append({"key": f"{kind}:{key}", "kind": kind, "level": level, **values})

    for role, kind in (("smoke", "smoke"), ("leaks", "leak")):
        for entity in roles[role]:
            if (state := get(entity)) and state.state == "on":
                add(kind, "alert", entity, name=_name(state))
    if mode != OCCUPIED:
        for room in rooms_of(inventory):
            value = celsius(get(room["temperature"])) if room["temperature"] else None
            if value is not None and value < settings[CONF_FROST]:
                add("frost", "alert", room["id"], name=room["name"], t=round(value, 1))
    for role in ("mains", "internet"):
        if roles[role] and (state := get(roles[role])) and state.state == "off":
            add(role, "alert" if role == "mains" else "todo", since=state.last_changed.isoformat())
    if mode == EMPTY:
        if not closing and roles["water_main"] and is_open(get(roles["water_main"])):
            add("water_open", "todo")
        if roles["alarm"] and (state := get(roles["alarm"])) and state.state == "disarmed":
            add("alarm_off", "todo")
        if roles["lock"] and (state := get(roles["lock"])) and state.state in ("unlocked", "open"):
            add("unlocked", "todo", name=_name(state))
    for room in rooms_of(inventory):
        value = number(get(room["humidity"])) if room["humidity"] else None
        if value is not None and value > settings[CONF_HUMIDITY]:
            add("humid", "todo", room["id"], name=room["name"], h=round(value))
    silent = [
        e for e in (*roles["smoke"], *roles["leaks"]) if (s := get(e)) and s.state in (STATE_UNAVAILABLE, STATE_UNKNOWN)
    ]
    if silent:
        add("silent", "todo", n=len(silent))
    for entity in roles["batteries"]:
        value = number(state := get(entity))
        if state and value is not None and value <= LOW_BATTERY:
            add("battery", "todo", entity, name=_name(state), n=round(value))
    for kind in failed:
        add("failed", "alert", kind, step=kind)
    if mode == ARRIVING and stay and (start := dt_util.parse_datetime(stay["start"])) and now > start + NO_SHOW:
        add("no_show", "todo")
    return sorted(tasks, key=lambda t: t["level"] != "alert")
