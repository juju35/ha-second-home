"""Follows the second home: empty, getting ready or lived in; its stays, its visits, and what happened meanwhile.

What the integration does by itself (the heating, the water main, the hot water, the alarm, the lights) is off until the
user switches it on; each step before a stay runs once. A step that fails is said, never tried again in silence.
What must survive a restart is stored: the mode, the stays, the events, the steps done and the measured heating rate.
"""

from __future__ import annotations

import asyncio
import json
import logging
from collections.abc import Callable
from datetime import datetime, timedelta
from pathlib import Path
from typing import Any
from uuid import uuid4

import voluptuous as vol
from homeassistant.config_entries import ConfigEntry
from homeassistant.const import EVENT_HOMEASSISTANT_STARTED, UnitOfTemperature
from homeassistant.core import CoreState, Event, HomeAssistant, State, callback
from homeassistant.exceptions import HomeAssistantError
from homeassistant.helpers import area_registry as ar
from homeassistant.helpers import device_registry as dr
from homeassistant.helpers import entity_registry as er
from homeassistant.helpers import floor_registry as fr
from homeassistant.helpers.debounce import Debouncer
from homeassistant.helpers.event import async_track_state_change_event, async_track_time_interval
from homeassistant.helpers.storage import Store
from homeassistant.util import dt as dt_util

from .const import (
    ARRIVING,
    CONF_AUTO_ALARM,
    CONF_AUTO_HEAT,
    CONF_AUTO_HOT_WATER,
    CONF_AUTO_WATER,
    CONF_KEEP,
    CONF_NOTIFY,
    CONF_TARGET,
    CONF_WATER_DELAY,
    DEFAULTS,
    DOMAIN,
    EMPTY,
    OCCUPIED,
    PANEL_PATH,
)
from .discovery import async_inventory
from .rules import FROZEN, RATE, average, celsius, coldest, evaluate, heating_time, is_open, learned, plan, rooms_of

_LOGGER = logging.getLogger(__name__)
INTERVAL = timedelta(minutes=1)
CALENDAR_EVERY = timedelta(minutes=15)
AHEAD = timedelta(days=90)
EVENTS_KEPT = 300
# An all-day event of the calendar starts and ends at this hour
DAY_HOUR = 17
# A visit is over when the door is locked, the alarm is armed again, or nothing moved for this long
VISIT_QUIET = timedelta(minutes=30)
# Someone who opens this long before the hour of a stay has arrived for it
EARLY = timedelta(hours=3)
# With a lock, a visit ends when it is locked; one never locked again ends after this long
VISIT_LONGEST = timedelta(hours=12)
# What is undone when a step was done for a stay that is cancelled, skipped, moved, or that nobody came for
UNDO = {"heat": "keep", "hot_water": "hot_water_off", "water": "water_off"}
OUTAGES = (("mains", "power_cut"), ("internet", "internet_lost"))
ARMED = ("armed_away", "armed_vacation")


def settings_of(entry: ConfigEntry) -> dict[str, Any]:
    """The settings, defaults filled in."""
    return {key: entry.options.get(key, default) for key, default in DEFAULTS.items()}


def _texts(language: str) -> dict[str, str]:
    """The panel's strings, for the notifications: the language's over the English ones."""
    base = Path(__file__).parent / "frontend" / "i18n"
    out: dict[str, str] = {}
    for name in ("en", language.split("-")[0], language):
        path = base / f"{name}.json"
        if path.is_file():
            out.update(json.loads(path.read_text(encoding="utf-8")))
    return out


def _moment(value: str | None) -> datetime | None:
    return dt_util.parse_datetime(value) if value else None


def _calendar_time(value: str) -> datetime | None:
    """The start or the end of a calendar's event; a whole day counts from its afternoon."""
    if len(value) > 10:
        at = dt_util.parse_datetime(value)
        return dt_util.as_utc(at) if at else None
    day = dt_util.parse_date(value)
    return dt_util.as_utc(dt_util.start_of_local_day(day) + timedelta(hours=DAY_HOUR)) if day else None


class SecondHomeManager:
    """The second home's state, its plan and its log."""

    def __init__(self, hass: HomeAssistant, entry: ConfigEntry) -> None:
        self.hass = hass
        self.entry = entry
        self.inventory: dict[str, Any] = {}
        self.tasks: list[dict[str, Any]] = []
        self.steps: list[dict[str, Any]] = []
        self.sensor_id: str | None = None
        self.revision = 0
        self._shown = ""
        self._store: Store[dict[str, Any]] = Store(hass, 1, f"{DOMAIN}.{entry.entry_id}")
        self._data: dict[str, Any] = {
            "mode": OCCUPIED,
            "since": None,
            "stays": [],
            "over": [],
            "skipped": None,
            "for": None,
            "done": [],
            "acted": [],
            "failed": [],
            "close_at": None,
            "ends": None,
            "heating": None,
            "rate": RATE,
            "events": [],
            "open": {},
            "notified": [],
        }
        self._calendar: list[dict[str, Any]] = []
        self._calendar_at: datetime | None = None
        self._listeners: list[Callable[[], None]] = []
        self._untrack: Callable[[], None] | None = None
        self._lock = asyncio.Lock()
        self._scan = Debouncer(hass, _LOGGER, cooldown=10, immediate=False, function=self.async_rescan)
        self._check = Debouncer(hass, _LOGGER, cooldown=2, immediate=False, function=self.async_evaluate)

    # ── Start and stop ──
    async def async_start(self) -> None:
        """Read what is stored, find the house, and follow what changes."""
        self._data |= await self._store.async_load() or {}
        if self._data["since"] is None:
            self._data["since"] = dt_util.utcnow().isoformat()
            self.inventory = async_inventory(self.hass, dict(self.entry.options))
            alarm = self.inventory["roles"]["alarm"]
            if alarm and (state := self.hass.states.get(alarm)) and state.state in ARMED:
                self._data["mode"] = EMPTY
        await self.async_rescan()
        on_unload = self.entry.async_on_unload
        on_unload(async_track_time_interval(self.hass, self._tick, INTERVAL))
        for event in (
            er.EVENT_ENTITY_REGISTRY_UPDATED,
            dr.EVENT_DEVICE_REGISTRY_UPDATED,
            ar.EVENT_AREA_REGISTRY_UPDATED,
            fr.EVENT_FLOOR_REGISTRY_UPDATED,
        ):
            on_unload(self.hass.bus.async_listen(event, self._rescan_soon))
        if self.hass.state is not CoreState.running:
            # The integrations loaded after this one bring their entities
            on_unload(self.hass.bus.async_listen(EVENT_HOMEASSISTANT_STARTED, self._rescan_soon))
        on_unload(self._stop)

    @callback
    def _stop(self) -> None:
        self._scan.async_shutdown()
        self._check.async_shutdown()
        if self._untrack:
            self._untrack()

    async def async_flush(self) -> None:
        """Write what waits to be written: read again after a reload, and not written after a removal."""
        await self._store.async_save(self._data)

    @callback
    def _rescan_soon(self, _: Event) -> None:
        self._scan.async_schedule_call()

    async def _tick(self, _: datetime) -> None:
        await self.async_evaluate()

    async def async_rescan(self) -> None:
        """Find the house again, and follow the states the rules read."""
        self.inventory = async_inventory(self.hass, dict(self.entry.options))
        roles = self.inventory["roles"]
        watched = {roles[r] for r in ("alarm", "lock", "door", "water_main", "internet", "mains")}
        watched.update(*(roles[r] for r in ("leaks", "smoke", "batteries")), self.inventory["people"])
        for room in rooms_of(self.inventory):
            watched |= {room["temperature"], room["humidity"]}
        watched.discard(None)
        if self._untrack:
            self._untrack()
        self._untrack = async_track_state_change_event(self.hass, watched, self._changed)
        await self.async_evaluate()

    # ── What is known ──
    @property
    def mode(self) -> str:
        """Empty, arriving or occupied."""
        return self._data["mode"]

    @property
    def stays(self) -> list[dict[str, Any]]:
        """The stays and the visits to come, from the panel and from the calendars, soonest first."""
        now = dt_util.utcnow()
        rows = [*self._data["stays"], *self._calendar]
        return sorted(
            (s for s in rows if s["id"] not in self._data["over"] and (e := _moment(s["end"])) and e > now),
            key=lambda s: s["start"],
        )

    @property
    def stay(self) -> dict[str, Any] | None:
        """The stay lived in, else the next one."""
        return next((s for s in self.stays if s["kind"] == "stay"), None)

    @property
    def controlled(self) -> list[str]:
        """What the integration may act on for a stay."""
        roles = self.inventory["roles"]
        climates = [e for room in rooms_of(self.inventory) for e in room["climates"]]
        return [
            *climates,
            *(roles[r] for r in ("alarm", "water_main", "hot_water") if roles[r]),
            *self.inventory["way"],
        ]

    @property
    def preheating(self) -> datetime | None:
        """When the heating starts for the next stay."""
        step = next((s for s in self.steps if s["kind"] == "heat"), None)
        return step["at"] if step else None

    @callback
    def async_snapshot(self) -> dict[str, Any]:
        """What the panel shows beside the states."""
        return {
            **self.inventory,
            "mode": self.mode,
            "since": self._data["since"],
            "stays": self.stays,
            "stay": self.stay,
            "skipped": self.stay is not None and self._data["skipped"] == self.stay["id"],
            "steps": [{**s, "at": s["at"].isoformat()} for s in self.steps],
            "heating": self._data["heating"],
            "close_at": self._data["close_at"],
            "events": self._data["events"],
        }

    # ── The log ──
    def _log(self, kind: str, **values: Any) -> dict[str, Any]:
        event = {"at": dt_util.utcnow().isoformat(), "kind": kind, **values}
        self._data["events"] = [*self._data["events"], event][-EVENTS_KEPT:]
        self._save()
        return event

    def _begin(self, kind: str, **values: Any) -> None:
        """An event that lasts: its length is written when it ends."""
        if kind not in self._data["open"]:
            self._data["open"][kind] = self._log(kind, **values)["at"]

    def _end(self, kind: str, at: datetime | None = None) -> None:
        begun = self._data["open"].pop(kind, None)
        if begun is None:
            return
        minutes = max(1, round(((at or dt_util.utcnow()) - _moment(begun)).total_seconds() / 60))  # type: ignore[operator]
        self._data["events"] = [
            {**e, "minutes": minutes} if e["at"] == begun and e["kind"] == kind else e for e in self._data["events"]
        ]
        self._save()

    def _save(self) -> None:
        self._store.async_delay_save(lambda: self._data, 5)

    # ── What changes in the house ──
    @callback
    def _changed(self, event: Event) -> None:
        old, new = event.data["old_state"], event.data["new_state"]
        if new and old and old.state != new.state:
            self._follow(event.data["entity_id"], old, new)
        self._check.async_schedule_call()

    @callback
    def _follow(self, entity: str, old: State, new: State) -> None:
        roles = self.inventory["roles"]
        if entity in (roles["mains"], roles["internet"]):
            self._outages()
        elif entity in roles["leaks"] and new.state == "on":
            self._log("leak", name=new.name)
            if self.mode != OCCUPIED and settings_of(self.entry)[CONF_AUTO_WATER]:
                self.entry.async_create_task(self.hass, self._async_step("water_off"))
        elif entity in roles["smoke"] and new.state == "on":
            self._log("smoke", name=new.name)
        elif self._entered(entity, old, new):
            self._someone(new)
        elif (entity == roles["lock"] and new.state == "locked") or (entity == roles["alarm"] and new.state in ARMED):
            self._end("visit")

    @callback
    def _outages(self) -> None:
        """What is cut and what is back, from the states: one that ended while Home Assistant was off is closed too."""
        for role, kind in OUTAGES:
            entity = self.inventory["roles"][role]
            state = self.hass.states.get(entity) if entity else None
            if state and state.state == "off":
                self._begin(kind)
            elif state and state.state == "on":
                self._end(kind, state.last_changed)

    def _entered(self, entity: str, old: State, new: State) -> bool:
        """Someone unlocked the door, disarmed the alarm, opened the door, or came into the zone of the house."""
        roles = self.inventory["roles"]
        if entity == roles["lock"]:
            return old.state in ("locked", "unlocking") and new.state in ("unlocked", "open")
        if entity == roles["alarm"]:
            return new.state == "disarmed" and (old.state.startswith("armed") or old.state in ("pending", "triggered"))
        if entity == roles["door"]:
            return old.state == "off" and new.state == "on"
        zone = self.hass.states.get(self.entry.options.get("role__zone") or "")
        return zone is not None and entity in self.inventory["people"] and new.state == zone.name

    @callback
    def _someone(self, state: State) -> None:
        """An arrival when a stay is due, else a visit."""
        if self.mode == OCCUPIED:
            return
        stay, now = self.stay, dt_util.utcnow()
        if stay and now >= _moment(stay["start"]) - EARLY:  # type: ignore[operator]
            self._set_mode(OCCUPIED)
            return
        if self.mode == EMPTY and now - _moment(self._data["since"]) < VISIT_QUIET:  # type: ignore[operator]
            return  # those who leave open the door a last time
        who = state.attributes.get("changed_by")
        self._begin("visit", name=str(who) if who and state.domain in ("lock", "alarm_control_panel") else None)
        self._data["open"]["visit_seen"] = now.isoformat()

    def _set_mode(self, mode: str) -> None:
        if mode == self.mode:
            return
        self._data |= {"mode": mode}
        if mode != ARRIVING:
            self._end("visit")
            self._data |= {"since": dt_util.utcnow().isoformat(), "failed": [], "close_at": None}
            self._data |= {"for": None, "done": [], "acted": []}
            self._log("arrived" if mode == OCCUPIED else "left")
        if mode != ARRIVING:
            self._learn()
            self._data["heating"] = None

    def _learn(self) -> None:
        """What the preheating says of the house: once, when it is warm or when they arrive."""
        begun = self._data["heating"]
        if not begun or begun["learned"]:
            return
        begun["learned"] = True
        now = average(self.hass, self.inventory)
        if begun["from"] is None or now is None:
            return
        hours = (dt_util.utcnow() - _moment(begun["at"])).total_seconds() / 3600  # type: ignore[operator]
        self._data["rate"] = learned(self._data["rate"], now - begun["from"], hours, begun["outside"])

    # ── The calendars ──
    async def _async_calendars(self, now: datetime) -> None:
        if self._calendar_at and now - self._calendar_at < CALENDAR_EVERY:
            return
        self._calendar_at = now
        rows: list[dict[str, Any]] = []
        for kind, option in (("stay", "role__calendar"), ("visit", "role__visits_calendar")):
            calendar = self.entry.options.get(option)
            if not calendar or not self.hass.states.get(calendar):
                continue
            try:
                answer = await self.hass.services.async_call(
                    "calendar",
                    "get_events",
                    {
                        "entity_id": calendar,
                        "start_date_time": (now - timedelta(days=1)).isoformat(),
                        "end_date_time": (now + AHEAD).isoformat(),
                    },
                    blocking=True,
                    return_response=True,
                )
            except (HomeAssistantError, ValueError) as err:
                _LOGGER.debug("No event from %s: %s", calendar, err)
                rows += [s for s in self._calendar if s["kind"] == kind]
                continue
            for event in ((answer or {}).get(calendar) or {}).get("events", []):  # type: ignore[union-attr]
                start, end = _calendar_time(event["start"]), _calendar_time(event["end"])
                if start is None or end is None:
                    continue
                if len(event["end"]) <= 10:
                    end -= timedelta(days=1)  # the day after the last one
                rows.append(
                    {
                        "id": f"{kind}:{start.isoformat()}",
                        "kind": kind,
                        "name": event.get("summary") or "",
                        "start": start.isoformat(),
                        "end": max(end, start + timedelta(hours=1)).isoformat(),
                        "calendar": True,
                    }
                )
        self._calendar = rows

    # ── The rules ──
    async def async_evaluate(self) -> None:
        """Follow the plan, read the rules again; tell the panel, the sensors and the phones what changed."""
        async with self._lock:
            await self._async_evaluate()

    async def _async_evaluate(self) -> None:
        now = dt_util.utcnow()
        self._outages()
        await self._async_calendars(now)
        settings = settings_of(self.entry)
        await self._async_follow_plan(now, settings)
        cold = coldest(self.hass, self.inventory)
        if self.mode != OCCUPIED and cold and cold[0] < settings["frost"]:
            self._begin("frost", name=cold[1], t=round(cold[0], 1))
        elif cold and cold[0] >= settings["frost"] + 0.5:
            self._end("frost")
        self.tasks = evaluate(
            self.hass,
            self.inventory,
            settings,
            now=now,
            mode=self.mode,
            stay=self.stay,
            closing=self._data["close_at"] is not None,
            failed=self._data["failed"],
        )
        await self._async_notify(settings[CONF_NOTIFY])
        self._update()

    def _outside(self) -> float | None:
        roles = self.inventory["roles"]
        value = celsius(self.hass.states.get(roles["outside"])) if roles["outside"] else None
        if value is None and roles["weather"] and (weather := self.hass.states.get(roles["weather"])):
            value = weather.attributes.get("temperature")
        return value

    async def _async_follow_plan(self, now: datetime, settings: dict[str, Any]) -> None:
        """Do what is due: each step once, and only those the user switched on."""
        data, roles, stay = self._data, self.inventory["roles"], self.stay
        seen = _moment(data["open"].get("visit_seen"))
        if seen and "visit" in data["open"] and now - seen > (VISIT_LONGEST if roles["lock"] else VISIT_QUIET):
            self._end("visit", seen + timedelta(minutes=1))
        if (close := _moment(data["close_at"])) and now >= close:
            data["close_at"] = None
            await self._async_step("water_off")
        if self.mode != OCCUPIED and data["for"] != self._key(stay):
            await self._async_retime(stay)
        if self.mode == OCCUPIED:
            current = stay if stay and _moment(stay["start"]) - EARLY <= now else None  # type: ignore[operator]
            alarm = self.hass.states.get(roles["alarm"]) if roles["alarm"] else None
            last = _moment(data["ends"])
            if current:
                data["ends"] = current["end"]
            elif alarm and alarm.state in ARMED and last and now > last:
                # The stay is over and the alarm armed: they left
                await self.async_leave()
            self.steps = []
            return
        if stay is None:
            self.steps = []
            return
        average_now = average(self.hass, self.inventory)
        if data["heating"] and average_now is not None and average_now >= settings[CONF_TARGET] - 0.5:
            self._learn()
        start: datetime = _moment(stay["start"])  # type: ignore[assignment]
        self.steps = self._plan(stay, now, settings, data["heating"])
        if data["skipped"] == stay["id"]:
            return
        for step in self.steps:
            kind = step["kind"]
            if step["at"] > now or step["done"] or kind in ("visit", "arrive"):
                continue
            step["done"] = True
            data["done"] = [*data["done"], kind]
            self._set_mode(ARRIVING)
            if step["auto"]:
                await self._async_step(kind)
        if now >= start and not (
            roles["alarm"] or roles["lock"] or roles["door"] or self.entry.options.get("role__zone")
        ):
            self._set_mode(OCCUPIED)  # nothing will tell

    def _plan(
        self, stay: dict[str, Any], now: datetime, settings: dict[str, Any], begun: dict[str, Any] | None
    ) -> list[dict[str, Any]]:
        """The steps before a stay; a heating that has begun keeps its hour."""
        roles = self.inventory["roles"]
        if begun:
            heating = _moment(stay["start"]) - _moment(begun["at"])  # type: ignore[operator]
        else:
            warm = average(self.hass, self.inventory)
            heating = heating_time(warm, settings[CONF_TARGET], self._outside(), self._data["rate"])
        has = {
            "heat": any(r["climates"] for r in rooms_of(self.inventory)),
            "hot_water": bool(roles["hot_water"]),
            "water": bool(roles["water_main"]),
            "lights": bool(self.inventory["way"]),
        }
        visits = [s for s in self.stays if s["kind"] == "visit"]
        return plan(stay, visits, settings, has, now=now, heating=heating, done=self._data["done"])

    @staticmethod
    def _key(stay: dict[str, Any] | None) -> str | None:
        """A stay at its hour: moved, it is prepared again."""
        return f"{stay['id']} {stay['start']}" if stay else None

    async def _async_retime(self, stay: dict[str, Any] | None) -> None:
        """Another stay, another hour, or none: what was done too early for it is undone, to be done again in time."""
        data, now = self._data, dt_util.utcnow()
        due: set[str] = set()
        if stay and data["skipped"] != stay["id"]:
            steps = self._plan(stay, now, settings_of(self.entry), None)
            due = {s["kind"] for s in steps if s["at"] <= now + EARLY}
        undo = [k for k in data["acted"] if k in UNDO and k not in due]
        data |= {
            "for": self._key(stay),
            "done": [k for k in data["done"] if k in due],
            "acted": [k for k in data["acted"] if k in due],
            "failed": [],
        }
        if "heat" not in data["done"]:
            data["heating"] = None
        if self.mode == ARRIVING and not data["done"]:
            data["mode"] = EMPTY  # nobody came: it is empty since the same day
        self._save()
        for kind in undo:
            await self._async_step(UNDO[kind])

    # ── What is done to the house ──
    async def _async_call(self, service: str, entities: list[str], **data: Any) -> None:
        domain, name = service.split(".")
        await self.hass.services.async_call(domain, name, {"entity_id": entities, **data}, blocking=True)

    async def _async_step(self, kind: str) -> None:
        """Do one thing; what fails is kept, for the panel and the phones to say."""
        try:
            await getattr(self, f"_async_{kind}")()
        except (HomeAssistantError, ValueError, vol.Invalid) as err:
            _LOGGER.warning("Second home: %s failed: %s", kind, err)
            self._data["failed"] = sorted({*self._data["failed"], kind})
            self._log("failed", step=kind)
        else:
            self._data["failed"] = [k for k in self._data["failed"] if k != kind]
        # Undone if the stay is off, even when only a part of it was done: two thermostats of three, say
        if kind in UNDO and self.mode != OCCUPIED:
            self._data["acted"] = sorted({*self._data["acted"], kind})

    async def _async_temperature(self, target: float) -> None:
        """Set every thermostat: one that fails does not hold the others back, and is said at the end."""
        problems = []
        for entity in (e for room in rooms_of(self.inventory) for e in room["climates"]):
            state = self.hass.states.get(entity)
            if state is None or state.state == "unavailable":
                problems.append(f"{entity} does not answer")
                continue
            try:
                if state.state == "off" and "heat" in (state.attributes.get("hvac_modes") or []):
                    await self._async_call("climate.set_hvac_mode", [entity], hvac_mode="heat")
                wished = self._own_unit(target)
                low = state.attributes.get("min_temp", wished)
                await self._async_call("climate.set_temperature", [entity], temperature=max(low, wished))
            except (HomeAssistantError, ValueError, vol.Invalid) as err:
                problems.append(f"{entity}: {err}")
        if problems:
            raise HomeAssistantError("; ".join(problems))

    def _own_unit(self, value: float) -> float:
        """A setting in °C, in the unit of this Home Assistant."""
        return round(self.hass.config.units.temperature(value, "°C"), 1)

    async def _async_heat(self) -> None:
        if self.mode != OCCUPIED:
            self._data["heating"] = {
                "at": dt_util.utcnow().isoformat(),
                "from": average(self.hass, self.inventory),
                "outside": self._outside(),
                "learned": False,
            }
        await self._async_temperature(settings_of(self.entry)[CONF_TARGET])
        self._log("heating")

    async def _async_keep(self) -> None:
        await self._async_temperature(settings_of(self.entry)[CONF_KEEP])

    async def _async_turn(self, entity: str, on: bool) -> None:
        domain = entity.split(".")[0]
        if domain == "valve":
            await self._async_call("valve.open_valve" if on else "valve.close_valve", [entity])
        else:
            await self._async_call(f"{domain}.turn_{'on' if on else 'off'}", [entity])

    async def _async_water(self) -> None:
        roles = self.inventory["roles"]
        cold = coldest(self.hass, self.inventory)
        for entity in roles["leaks"]:
            state = self.hass.states.get(entity)
            if state is None or state.state != "off":
                raise HomeAssistantError(f"{entity} is wet or does not answer")
        if cold is None and any(r["temperature"] for r in rooms_of(self.inventory)):
            raise HomeAssistantError("no thermometer answers: a pipe may be frozen")
        if cold and cold[0] < FROZEN:
            raise HomeAssistantError(f"a pipe may be frozen: {cold[0]} °C")
        await self._async_turn(roles["water_main"], True)
        self._log("water_on")

    async def _async_water_off(self) -> None:
        main = self.inventory["roles"]["water_main"]
        if main and is_open(self.hass.states.get(main)):
            await self._async_turn(main, False)
            self._log("water_off")

    async def _async_hot_water(self) -> None:
        await self._async_turn(self.inventory["roles"]["hot_water"], True)
        self._log("hot_water")

    async def _async_hot_water_off(self) -> None:
        await self._async_turn(self.inventory["roles"]["hot_water"], False)

    async def _async_lights(self) -> None:
        sun = self.hass.states.get("sun.sun")
        if sun is None or sun.state == "below_horizon":
            await self._async_call("light.turn_on", self.inventory["way"])

    async def _async_arm(self) -> None:
        await self._async_call("alarm_control_panel.alarm_arm_away", [self.inventory["roles"]["alarm"]])

    # ── What the user asks for ──
    async def async_leave(self) -> None:
        """Nobody is there any more: what the settings say is done, the water a little later."""
        settings, roles, stay = settings_of(self.entry), self.inventory["roles"], self.stay
        now = dt_util.utcnow()
        if stay and _moment(stay["start"]) <= now + EARLY:  # type: ignore[operator]
            self._data["over"] = [*self._data["over"], stay["id"]][-50:]
        self._set_mode(EMPTY)
        if settings[CONF_AUTO_HEAT]:
            await self._async_step("keep")
        if settings[CONF_AUTO_HOT_WATER] and roles["hot_water"]:
            await self._async_step("hot_water_off")
        if settings[CONF_AUTO_ALARM] and roles["alarm"]:
            await self._async_step("arm")
        if settings[CONF_AUTO_WATER] and roles["water_main"]:
            self._data["close_at"] = (now + timedelta(minutes=settings[CONF_WATER_DELAY])).isoformat()
        self._save()

    async def async_act(self, action: str) -> None:
        """A button of the panel: one thing at a time, the plan does not act while this does."""
        async with self._lock:
            await self._async_act(action)
            self._save()
            await self._async_evaluate()

    async def _async_act(self, action: str) -> None:
        stay = self.stay
        if action == "leave":
            await self.async_leave()
        elif action == "arrive":
            self._set_mode(OCCUPIED)
        elif action == "heat":
            await self._async_step("heat")
            if stay and self.mode != OCCUPIED:
                self._data["for"] = self._key(stay)
                self._data["done"] = sorted({*self._data["done"], "heat"})
                self._set_mode(ARRIVING)
        elif action == "skip" and stay:
            self._data["skipped"] = None if self._data["skipped"] == stay["id"] else stay["id"]
            if self.mode != OCCUPIED:
                await self._async_retime(stay)

    async def async_save_stay(self, stay: dict[str, Any]) -> None:
        """Add a stay or a visit, or change one the panel added."""
        kept = [s for s in self._data["stays"] if s["id"] != stay.get("id")]
        new = {**stay, "id": stay.get("id") or uuid4().hex}
        self._data["stays"] = sorted([*kept, new], key=lambda s: s["start"])[-100:]
        self._save()
        await self.async_evaluate()

    async def async_remove_stay(self, stay_id: str) -> None:
        """Forget a stay; one of a calendar is only left out here."""
        self._data["stays"] = [s for s in self._data["stays"] if s["id"] != stay_id]
        self._data["over"] = [*self._data["over"], stay_id][-50:]
        self._save()
        await self.async_evaluate()

    async def _async_notify(self, targets: list[str]) -> None:
        """Send each new alert once to the phones picked in the settings; said again only after it is over."""
        keys = [t["key"] for t in self.tasks if t["level"] == "alert"]
        if keys == self._data["notified"]:
            return
        new = [t for t in self.tasks if t["key"] in keys and t["key"] not in self._data["notified"]]
        self._data["notified"] = keys
        self._save()
        if not new or not targets:
            return
        texts = await self.hass.async_add_executor_job(_texts, self.hass.config.language)
        for task in new:
            message = texts.get(f"task_{task['kind']}", task["kind"])
            values = {**task, "step": texts.get(f"step_{task.get('step')}", "")}
            if "t" in task and self.hass.config.units.temperature_unit == UnitOfTemperature.FAHRENHEIT:
                values["t"], message = self._own_unit(task["t"]), message.replace("°C", "°F")
            for key, value in values.items():
                message = message.replace(f"{{{key}}}", str(value))
            for target in targets:
                if self.hass.services.has_service("notify", target):
                    await self.hass.services.async_call(
                        "notify",
                        target,
                        {
                            "title": settings_of(self.entry)["name"],
                            "message": message,
                            "data": {"tag": f"{DOMAIN}_{task['key']}", "url": f"/{PANEL_PATH}"},
                        },
                        blocking=False,
                    )

    async def async_options_updated(self) -> None:
        """The settings or the picked entities changed."""
        self._calendar_at = None
        await self.async_rescan()

    # ── Those who listen ──
    @callback
    def async_listen(self, update: Callable[[], None]) -> Callable[[], None]:
        """Call ``update`` when something changes."""
        self._listeners.append(update)
        return lambda: self._listeners.remove(update)

    @callback
    def _update(self) -> None:
        shown = {**self.async_snapshot(), "tasks": self.tasks, "settings": settings_of(self.entry)}
        # The start of the preheating moves a little with every degree: said again by the quarter of an hour
        shown["steps"] = [{**s, "at": round(s["at"].timestamp() / 900)} for s in self.steps]
        digest = json.dumps(shown, sort_keys=True, default=str)
        if digest == self._shown:
            return
        self._shown = digest
        self.revision += 1
        for update in list(self._listeners):
            update()
