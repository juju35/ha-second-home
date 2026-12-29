"""Discovery, the rules, the plan before a stay, leaving, the visits, the commands and the flows."""

import asyncio
import json
from datetime import timedelta
from pathlib import Path

import pytest
import voluptuous as vol
from homeassistant.components import frontend
from homeassistant.core import HomeAssistant
from homeassistant.exceptions import HomeAssistantError
from homeassistant.helpers import area_registry as ar
from homeassistant.helpers import entity_registry as er
from homeassistant.helpers import floor_registry as fr
from homeassistant.setup import async_setup_component
from homeassistant.util import dt as dt_util
from homeassistant.util.unit_system import US_CUSTOMARY_SYSTEM
from pytest_homeassistant_custom_component.common import MockConfigEntry, async_fire_time_changed, async_mock_service

from custom_components.second_home.const import AUTOS, DEFAULTS, DOMAIN, PANEL_PATH, ROOM_TYPES
from custom_components.second_home.diagnostics import async_get_config_entry_diagnostics
from custom_components.second_home.discovery import async_inventory
from custom_components.second_home.room_names import room_told
from custom_components.second_home.rules import celsius, heating_time, learned

ON = dict.fromkeys(AUTOS, True)


@pytest.fixture(autouse=True)
def extra_urls(hass: HomeAssistant):
    """The frontend is stubbed: the list of its extra modules too."""
    hass.data[frontend.DATA_EXTRA_MODULE_URL] = frontend.UrlManager(lambda *_: None, [])


def _add(hass: HomeAssistant, entity: str, state, area=None, **attributes):
    domain, name = entity.split(".")
    registry = er.async_get(hass)
    if area and not registry.async_get(entity):
        registry.async_get_or_create(domain, "test", name, suggested_object_id=name)
        registry.async_update_entity(entity, area_id=area)
    hass.states.async_set(entity, str(state), {"friendly_name": name.replace("_", " ").capitalize(), **attributes})


@pytest.fixture
def house(hass: HomeAssistant):
    """A chalet on three levels and a flat, in the same Home Assistant."""
    areas, floors = ar.async_get(hass), fr.async_get(hass)
    ids = {}
    for floor, level, rooms in (
        ("Upstairs", 1, ["Bedroom", "Kids room", "Bathroom"]),
        ("Ground floor", 0, ["Living room", "Kitchen", "Terrace"]),
        ("Basement", -1, ["Cellar"]),
        ("Flat", 3, ["Salon", "Chambre"]),
    ):
        created = floors.async_create(floor, level=level)
        ids[floor] = created.floor_id
        for room in rooms:
            ids[room] = areas.async_create(room, floor_id=created.floor_id).id
    temperature = {"device_class": "temperature", "unit_of_measurement": "°C"}
    heat = {"hvac_modes": ["off", "heat"], "min_temp": 5, "temperature": 8, "current_temperature": 8}
    _add(hass, "sensor.bedroom_temperature", 7.8, ids["Bedroom"], **temperature)
    _add(hass, "climate.bedroom", "heat", ids["Bedroom"], **{**heat, "current_temperature": 7.8})
    _add(hass, "climate.living", "off", ids["Living room"], **heat)
    _add(hass, "sensor.fridge_temperature", 4, ids["Kitchen"], **temperature)
    _add(hass, "sensor.kitchen_temperature", 8.2, ids["Kitchen"], **temperature)
    _add(hass, "sensor.terrace_temperature", -6, ids["Terrace"], **temperature)
    _add(hass, "camera.terrace", "idle", ids["Terrace"])
    _add(hass, "light.terrace", "off", ids["Terrace"])
    _add(hass, "sensor.cellar_temperature", 6.1, ids["Cellar"], **temperature)
    _add(hass, "valve.water_main", "open", ids["Cellar"], device_class="water")
    _add(hass, "switch.water_heater", "off", ids["Cellar"])
    _add(hass, "binary_sensor.cellar_leak", "off", ids["Cellar"], device_class="moisture")
    _add(hass, "alarm_control_panel.chalet", "disarmed", ids["Living room"])
    _add(hass, "lock.front_door", "locked", ids["Living room"])
    _add(hass, "binary_sensor.internet", "on", ids["Living room"], device_class="connectivity")
    _add(hass, "alarm_control_panel.flat", "disarmed", ids["Salon"])
    _add(hass, "sensor.salon_temperature", 20.4, ids["Salon"], **temperature)
    ids["options"] = {"floors": [ids["Upstairs"], ids["Ground floor"], ids["Basement"]]}
    return ids


@pytest.fixture
def calls(hass: HomeAssistant):
    """The services the integration may call, in one list."""
    names = (
        ("climate", "set_temperature"),
        ("climate", "set_hvac_mode"),
        ("valve", "open_valve"),
        ("valve", "close_valve"),
        ("switch", "turn_on"),
        ("switch", "turn_off"),
        ("light", "turn_on"),
        ("alarm_control_panel", "alarm_arm_away"),
    )
    mocks = {f"{d}.{s}": async_mock_service(hass, d, s) for d, s in names}
    return lambda: [name for name, made in mocks.items() if made]


async def _setup(hass: HomeAssistant, house, options=None) -> MockConfigEntry:
    assert await async_setup_component(hass, "http", {})
    entry = MockConfigEntry(
        domain=DOMAIN, title="Chalet", data={}, options={**DEFAULTS, **house["options"], **(options or {})}
    )
    entry.add_to_hass(hass)
    assert await hass.config_entries.async_setup(entry.entry_id)
    await hass.async_block_till_done()
    return entry


async def _later(hass: HomeAssistant, freezer, **delta):
    freezer.tick(timedelta(**delta))
    async_fire_time_changed(hass, dt_util.utcnow())
    await hass.async_block_till_done()


def _stay(hours: float, kind="stay", length=48, name=""):
    start = dt_util.utcnow() + timedelta(hours=hours)
    return {
        "kind": kind,
        "name": name,
        "start": start.isoformat(),
        "end": (start + timedelta(hours=length)).isoformat(),
    }


def _kinds(manager):
    return [e["kind"] for e in manager.async_snapshot()["events"]]


async def test_levels_rooms_and_roles(hass: HomeAssistant, house):
    found = async_inventory(hass, house["options"])
    assert [(v["name"], v["under"]) for v in found["levels"]] == [
        ("Upstairs", False),
        ("Ground floor", False),
        ("Basement", True),
    ]
    rooms = {r["name"]: r for v in found["levels"] for r in v["rooms"]}
    # The terrace is no room; the fridge is not how warm the kitchen is; a thermostat measures its room
    assert {n: r["type"] for n, r in rooms.items()} == {
        "Bedroom": "bedroom",
        "Kids room": "kids",
        "Bathroom": "bathroom",
        "Living room": "living",
        "Kitchen": "kitchen",
        "Cellar": "cellar",
    }
    assert rooms["Kitchen"]["temperature"] == "sensor.kitchen_temperature"
    assert rooms["Living room"]["temperature"] == "climate.living"
    roles = found["roles"]
    assert roles["outside"] == "sensor.terrace_temperature"
    assert roles["fridge"] == "sensor.fridge_temperature"
    assert roles["water_main"] == "valve.water_main"
    assert roles["hot_water"] == "switch.water_heater"
    assert roles["alarm"] == "alarm_control_panel.chalet"
    assert roles["internet"] == "binary_sensor.internet"
    assert found["way"] == ["light.terrace"]
    assert found["main"]["alarm"] == "alarm_control_panel.flat"
    assert found["main"]["temperature"] == "sensor.salon_temperature"


async def test_a_frigate_camera_stands_for_the_one_it_reads(hass: HomeAssistant, house):
    """The native camera leaves the list: the only one of its area, else the one with its name; Birdseye is none."""
    registry = er.async_get(hass)
    for name, area in (
        ("terrace_frigate", "Terrace"),
        ("salon_left", "Living room"),
        ("birdseye", None),
        ("lonely", "Cellar"),
    ):
        registry.async_get_or_create("camera", "frigate", name, suggested_object_id=name)
        registry.async_update_entity(f"camera.{name}", area_id=area and house[area])
        hass.states.async_set(f"camera.{name}", "recording", {"friendly_name": name.replace("_", " ").capitalize()})
    _add(hass, "camera.left", "idle", house["Living room"], friendly_name="Salon left")
    _add(hass, "camera.right", "idle", house["Living room"])
    roles = async_inventory(hass, house["options"])["roles"]
    assert roles["cameras"] == ["camera.lonely", "camera.right", "camera.salon_left", "camera.terrace_frigate"]
    assert roles["camera_native"] == {
        "camera.salon_left": "camera.left",
        "camera.terrace_frigate": "camera.terrace",
    }


async def test_options_override_what_is_found(hass: HomeAssistant, house):
    _add(hass, "sensor.tank", 60, unit_of_measurement="%")
    chosen = {
        **house["options"],
        "role__water_main": "switch.tap",
        "role__supplies": ["sensor.tank"],
        "rooms": {house["Bedroom"]: {"type": "office", "hidden": True}},
    }
    found = async_inventory(hass, chosen)
    assert found["roles"]["water_main"] == "switch.tap"
    assert found["roles"]["supplies"] == [{"kind": "other", "id": "sensor.tank"}]
    room = next(r for v in found["levels"] for r in v["rooms"] if r["name"] == "Bedroom")
    assert (room["type"], room["hidden"]) == ("office", True)


async def test_a_terrace_is_outside_until_put_in_the_house(hass: HomeAssistant, house):
    def found(**rooms):
        inventory = async_inventory(hass, {**house["options"], "rooms": rooms})
        inside = {r["name"]: r["temperature"] for v in inventory["levels"] for r in v["rooms"]}
        return inside, {r["name"]: r["temperature"] for r in inventory["outside"]}, inventory

    inside, outside, inventory = found()
    assert "Terrace" not in inside
    assert outside == {"Terrace": "sensor.terrace_temperature"}
    assert (inventory["roles"]["outside"], inventory["way"]) == ("sensor.terrace_temperature", ["light.terrace"])
    # A terrace is never in the house; drawn as a conservatory, it can be, though not under the ground
    assert "Terrace" not in found(**{house["Terrace"]: {"basement": False}})[0]
    assert "Terrace" not in found(**{house["Terrace"]: {"basement": True, "type": "veranda"}})[0]
    assert "Terrace" in found(**{house["Terrace"]: {"basement": True, "type": "pool"}})[0]
    inside, outside, inventory = found(**{house["Terrace"]: {"basement": False, "type": "veranda"}})
    assert (inside["Terrace"], outside) == ("sensor.terrace_temperature", {})
    assert (inventory["roles"]["outside"], inventory["way"]) == (None, [])
    # What is named outdoor in an ordinary room stays so, whatever its place
    hass.states.async_remove("sensor.terrace_temperature")
    hass.states.async_remove("valve.water_main")
    _add(hass, "sensor.outdoor_temperature", -3, house["Living room"], device_class="temperature")
    _add(hass, "valve.outside_tap", "open", house["Cellar"], device_class="water")
    roles = found(**{house["Living room"]: {"basement": False}, house["Cellar"]: {"basement": True}})[2]["roles"]
    assert (roles["outside"], roles["water_main"]) == ("sensor.outdoor_temperature", None)
    # A room put outside is only drawn there: it is still watched
    assert "Bedroom" in found(**{house["Bedroom"]: {"basement": "outside"}})[0]


async def test_without_floor_or_area_everything_is_the_second_home(hass: HomeAssistant, house):
    found = async_inventory(hass, {})
    assert found["main"] is None
    assert len(found["levels"]) == 4


@pytest.mark.parametrize(
    ("name", "kind"),
    [
        ("Chambre parents", "bedroom"),
        ("Chambre enfants", "kids"),
        ("Salle de bain", "bathroom"),
        ("Salle de bain / WC", "bathroom"),
        ("Toilettes", "toilet"),
        ("WC", "toilet"),
        ("Туалет", "toilet"),
        ("Séjour", "lounge"),
        ("Pièce de vie", "open_plan"),
        ("Salon / cuisine", "open_plan"),
        ("Wohnküche", "open_plan"),
        ("Salon et cuisine", "open_plan"),
        ("Cozinha e sala de estar", "open_plan"),
        ("Cozinha / sala de jantar", "kitchen"),
        ("Cuisine / salle à manger", "kitchen"),
        ("Küche", "kitchen"),
        ("Wohnzimmer", "living"),
        ("Badezimmer", "bathroom"),
        ("Schlafzimmer", "bedroom"),
        ("Bagno", "bathroom"),
        ("Кухня", "kitchen"),
        ("Σαλόνι", "living"),
        ("Łazienka", "bathroom"),
        ("Buanderie", "laundry"),
        ("Práčovňa", "laundry"),
        ("Pracovňa", "office"),
        ("Garage", "garage"),
        ("Chambre d'amis", "guest"),
        ("Flur", "corridor"),
        ("Xyz", None),
    ],
)
def test_room_types_in_several_languages(name, kind):
    assert room_told(name, None) == kind


def test_the_icon_tells_a_room_when_its_name_does_not():
    assert room_told("Xyz", "mdi:sofa") == "living"
    assert room_told("Bureau", "mdi:sofa") == "office"
    assert room_told("Chambre", "mdi:teddy-bear") == "kids"
    # A workshop in Portuguese, an office in Spanish
    for language, kind in (("es", "office"), ("pt", "workshop"), ("pt-BR", "workshop")):
        assert room_told("Oficina", None, language) == kind


def test_the_name_of_a_picture_tells_it_in_every_language():
    """But for the words two rooms share in a language, or with a room of another one."""
    shared = {("lounge", "living")}
    for file in (Path(__file__).parent.parent / "custom_components/second_home/frontend/i18n").glob("*.json"):
        texts = json.loads(file.read_text(encoding="utf-8"))
        for kind in ROOM_TYPES:
            told = room_told(texts[f"il_{kind}"], None, file.stem)
            assert told == kind or (kind, told) in shared, (file.stem, texts[f"il_{kind}"], told)


async def test_a_room_nothing_tells_is_a_living_room_until_picked(hass: HomeAssistant):
    area = ar.async_get(hass).async_create("Xyz")
    room = lambda options: async_inventory(hass, options)["levels"][0]["rooms"][0]  # noqa: E731
    assert (room({})["type"], room({})["told"]) == ("living", None)
    picked = room({"rooms": {area.id: {"type": "gym"}}})
    assert (picked["type"], picked["told"]) == ("gym", None)


def test_heating_time():
    assert heating_time(20, 19.5, 0, 1) == timedelta()
    # Colder outside: longer; an hour of margin
    assert heating_time(9.5, 19.5, 10, 1) == timedelta(hours=11)
    assert heating_time(9.5, 19.5, -10, 1) > timedelta(hours=17)
    assert heating_time(-20, 19.5, -20, 0.1) == timedelta(hours=48)
    assert learned(1, 10, 5, 10) == 1.5
    assert learned(1, 0.2, 5, 10) == 1


async def test_temperatures_in_fahrenheit(hass: HomeAssistant):
    hass.states.async_set("sensor.a", "50", {"unit_of_measurement": "°F"})
    assert round(celsius(hass.states.get("sensor.a"))) == 10


async def test_nothing_is_done_unless_switched_on(hass: HomeAssistant, house, calls, freezer):
    manager = (await _setup(hass, house)).runtime_data
    await manager.async_act("leave")
    await manager.async_save_stay(_stay(6))
    for _ in range(8):
        await _later(hass, freezer, hours=1)
    assert calls() == []
    # The plan says it all the same
    assert [s["kind"] for s in manager.steps] == ["heat", "hot_water", "water", "lights", "arrive"]
    assert manager.mode == "arriving"


async def test_leaving_keeps_the_house_safe(hass: HomeAssistant, house, calls, freezer):
    manager = (await _setup(hass, house, ON)).runtime_data
    assert manager.mode == "occupied"
    assert not manager.tasks
    await manager.async_act("leave")
    assert manager.mode == "empty"
    assert set(calls()) == {
        "climate.set_temperature",
        "climate.set_hvac_mode",
        "switch.turn_off",
        "alarm_control_panel.alarm_arm_away",
    }
    # The water main only after the delay
    await _later(hass, freezer, minutes=20)
    assert "valve.close_valve" not in calls()
    await _later(hass, freezer, minutes=11)
    assert "valve.close_valve" in calls()


async def test_the_plan_runs_each_step_once(hass: HomeAssistant, house, calls, freezer):
    sets = async_mock_service(hass, "climate", "set_temperature")
    manager = (await _setup(hass, house, ON)).runtime_data
    await manager.async_act("leave")
    hass.states.async_set("valve.water_main", "closed", {"device_class": "water"})
    sets.clear()
    await manager.async_save_stay(_stay(40))
    at = {s["kind"]: s["at"] for s in manager.steps}
    assert at["heat"] < at["hot_water"] < at["water"] < at["lights"] < at["arrive"]
    assert manager.preheating == at["heat"]
    while dt_util.utcnow() < at["heat"]:
        assert not sets
        await _later(hass, freezer, minutes=30)
    assert manager.mode == "arriving"
    assert {c.data["temperature"] for c in sets} == {19.5}
    assert len(sets) == 2
    for _ in range(50):
        await _later(hass, freezer, minutes=30)
    assert len(sets) == 2
    assert {"valve.open_valve", "switch.turn_on"} <= set(calls())
    # They unlock the door around the hour of the stay: it is them
    hass.states.async_set("lock.front_door", "unlocked", {})
    await hass.async_block_till_done()
    assert manager.mode == "occupied"
    assert _kinds(manager)[-1] == "arrived"


async def test_skip_this_time(hass: HomeAssistant, house, calls, freezer):
    manager = (await _setup(hass, house, {**ON, "auto_water": False})).runtime_data
    await manager.async_act("leave")
    await manager.async_save_stay(_stay(30))
    await manager.async_act("skip")
    assert manager.async_snapshot()["skipped"]
    before = calls()
    for _ in range(29):
        await _later(hass, freezer, hours=1)
    assert manager.mode == "empty"
    assert calls() == before


async def test_the_water_stays_shut_on_a_leak_or_a_frozen_pipe(hass: HomeAssistant, house, calls, freezer):
    manager = (await _setup(hass, house, {"auto_water": True})).runtime_data
    await manager.async_act("leave")
    hass.states.async_set("sensor.cellar_temperature", "-1", hass.states.get("sensor.cellar_temperature").attributes)
    await manager.async_save_stay(_stay(1))
    await _later(hass, freezer, minutes=2)
    assert "valve.open_valve" not in calls()
    assert {"failed", "frost"} <= {t["kind"] for t in manager.tasks}


async def test_a_leak_in_an_empty_house_closes_the_water(hass: HomeAssistant, house, calls, freezer):
    manager = (await _setup(hass, house, {"auto_water": True})).runtime_data
    await manager.async_act("leave")
    hass.states.async_set("binary_sensor.cellar_leak", "on", {"device_class": "moisture"})
    await hass.async_block_till_done()
    assert "valve.close_valve" in calls()
    await _later(hass, freezer, seconds=5)
    assert manager.tasks[0]["kind"] == "leak"
    assert "leak" in _kinds(manager)


async def test_visits_and_outages_have_a_length(hass: HomeAssistant, house, freezer):
    manager = (await _setup(hass, house)).runtime_data
    await manager.async_act("leave")
    # The last time they open the door is no visit
    hass.states.async_set("lock.front_door", "unlocked", {})
    hass.states.async_set("lock.front_door", "locked", {})
    await _later(hass, freezer, hours=2)
    hass.states.async_set("lock.front_door", "unlocked", {"changed_by": "Cleaner"})
    hass.states.async_set("binary_sensor.internet", "off", {"device_class": "connectivity"})
    await hass.async_block_till_done()
    await _later(hass, freezer, minutes=40)
    hass.states.async_set("lock.front_door", "locked", {})
    hass.states.async_set("binary_sensor.internet", "on", {"device_class": "connectivity"})
    await hass.async_block_till_done()
    events = {e["kind"]: e for e in manager.async_snapshot()["events"]}
    assert set(events) == {"left", "visit", "internet_lost"}
    assert (events["visit"]["name"], events["visit"]["minutes"]) == ("Cleaner", 40)
    assert events["internet_lost"]["minutes"] == 40


async def test_the_alarm_armed_after_the_stay_means_they_left(hass: HomeAssistant, house, freezer):
    manager = (await _setup(hass, house)).runtime_data
    await manager.async_save_stay(_stay(0, length=2))
    hass.states.async_set("alarm_control_panel.chalet", "armed_away", {})
    await _later(hass, freezer, minutes=5)
    # A walk during the stay
    assert manager.mode == "occupied"
    await _later(hass, freezer, hours=3)
    assert manager.mode == "empty"


async def test_a_service_that_fails_is_said_once(hass: HomeAssistant, house, freezer):
    async def refuse(_):
        raise HomeAssistantError("no")

    hass.services.async_register("alarm_control_panel", "alarm_arm_away", refuse)
    sent = async_mock_service(hass, "notify", "mobile_app_phone")
    manager = (await _setup(hass, house, {"auto_alarm": True, "notify": ["mobile_app_phone"]})).runtime_data
    await manager.async_act("leave")
    await _later(hass, freezer, minutes=2)
    assert [t["kind"] for t in manager.tasks if t["level"] == "alert"] == ["failed"]
    assert len(sent) == 1
    assert "{" not in sent[0].data["message"]


async def test_stays_from_the_calendar(hass: HomeAssistant, house, freezer):
    day = dt_util.now().date()

    async def events(call):
        return {
            "calendar.chalet": {
                "events": [
                    {
                        "start": (day + timedelta(days=3)).isoformat(),
                        "end": (day + timedelta(days=6)).isoformat(),
                        "summary": "Ski",
                    }
                ]
            }
        }

    hass.states.async_set("calendar.chalet", "off")
    hass.services.async_register("calendar", "get_events", events, supports_response="only")
    manager = (await _setup(hass, house, {"role__calendar": "calendar.chalet"})).runtime_data
    stay = manager.stay
    start, end = (dt_util.as_local(dt_util.parse_datetime(stay[k])) for k in ("start", "end"))
    assert (start.date(), start.hour) == (day + timedelta(days=3), 17)
    # The end of a whole-day event is the day after the last one
    assert (end.date(), end.hour) == (day + timedelta(days=5), 17)
    await manager.async_remove_stay(stay["id"])
    assert manager.stay is None


async def test_restart_keeps_the_mode_and_the_events(hass: HomeAssistant, house, freezer):
    entry = await _setup(hass, house)
    await entry.runtime_data.async_act("leave")
    await _later(hass, freezer, seconds=10)
    assert await hass.config_entries.async_reload(entry.entry_id)
    assert entry.runtime_data.mode == "empty"
    assert _kinds(entry.runtime_data) == ["left"]


async def test_sensors_and_diagnostics(hass: HomeAssistant, house):
    entry = await _setup(hass, house, {"notify": ["mobile_app_x"]})
    await entry.runtime_data.async_save_stay(_stay(20))
    await hass.async_block_till_done()
    assert hass.states.get("sensor.second_home_attention").state == "0"
    assert hass.states.get("sensor.second_home_mode").state == "occupied"
    assert hass.states.get("sensor.second_home_next_stay").state.startswith("20")
    data = await async_get_config_entry_diagnostics(hass, entry)
    assert data["settings"]["notify"] == 1
    assert "name" not in data["settings"]


async def test_commands(hass: HomeAssistant, house, hass_ws_client, hass_read_only_access_token):
    entry = await _setup(hass, house)
    client = await hass_ws_client(hass)

    async def ask(who=client, **msg):
        await who.send_json_auto_id(msg)
        return await who.receive_json()

    answer = (await ask(type="second_home/inventory"))["result"]
    assert answer["sensor"] == "sensor.second_home_attention"
    assert answer["phones"] == []
    stay = _stay(48)
    assert (await ask(type="second_home/save_stay", **stay))["success"]
    assert not (await ask(type="second_home/save_stay", **{**stay, "end": stay["start"]}))["success"]
    found = (await ask(type="second_home/inventory"))["result"]["stays"]
    assert len(found) == 1
    # Changed, not added
    assert (await ask(type="second_home/save_stay", stay_id=found[0]["id"], **{**stay, "name": "Ski"}))["success"]
    assert [s["name"] for s in entry.runtime_data.stays] == ["Ski"]
    assert (await ask(type="second_home/remove_stay", stay_id=found[0]["id"]))["success"]
    assert not entry.runtime_data.stays
    assert (await ask(type="second_home/act", action="leave"))["success"]
    assert entry.runtime_data.mode == "empty"
    rooms = {house["Bedroom"]: {"type": "office"}}
    saved = await ask(
        type="second_home/update_settings", style="cabin", rooms=rooms, keep=9.5, name="Hut", admin_only=True
    )
    assert saved["result"]["settings"]["keep"] == 9.5
    panel = hass.data[frontend.DATA_PANELS][PANEL_PATH]
    assert (panel.sidebar_title, panel.require_admin) == ("Hut", True)
    placed = {house["Bedroom"]: {"basement": True, "hidden": True}}
    order = [house["Bedroom"]]
    saved = await ask(type="second_home/update_settings", rooms=placed, room_order=order)
    assert (saved["result"]["settings"]["rooms"], saved["result"]["settings"]["room_order"]) == (placed, order)
    away = {house["Bedroom"]: {"basement": "outside"}}
    assert (await ask(type="second_home/update_settings", rooms=away))["success"]
    deep = {house["Bedroom"]: {"basement": "deep"}}
    assert not (await ask(type="second_home/update_settings", rooms=deep))["success"]
    assert not (await ask(type="second_home/update_settings", style="igloo"))["success"]
    assert not (await ask(type="second_home/update_settings", camera_names="maybe"))["success"]
    answer = await ask(type="second_home/update_settings", camera_names="auto")
    assert answer["result"]["settings"]["camera_names"] == "auto"
    folders = {"camera.a": "/media/a", "camera.b": ""}
    answer = await ask(type="second_home/update_settings", recordings=folders)
    assert answer["result"]["settings"]["recordings"] == {"camera.a": "/media/a"}
    assert not (await ask(type="second_home/update_settings", recordings={"light.a": "/media/a"}))["success"]
    answer = await ask(type="second_home/update_settings", recordings_admin_only=True)
    assert answer["result"]["settings"]["recordings_admin_only"] is True
    assert not (await ask(type="second_home/update_settings", frigate_player="vlc"))["success"]
    answer = await ask(type="second_home/update_settings", frigate_player="frigate", frigate_sd_stream=" {camera}_low ")
    assert answer["result"]["settings"]["frigate_player"] == "frigate"
    assert answer["result"]["settings"]["frigate_sd_stream"] == "{camera}_low"
    answer = await ask(type="second_home/update_settings", frigate_sd_stream=" ")
    assert answer["result"]["settings"]["frigate_sd_stream"] == "{camera}_sub"
    reader = await hass_ws_client(hass, hass_read_only_access_token)
    assert not (await ask(reader, type="second_home/update_settings", keep=10))["success"]


async def test_flows(hass: HomeAssistant, house):
    flows = hass.config_entries.flow
    result = await flows.async_init(DOMAIN, context={"source": "user"})
    result = await flows.async_configure(result["flow_id"], {"name": "Chalet", "style": "coastal", **house["options"]})
    assert result["type"] == "create_entry"
    assert result["options"]["floors"] == house["options"]["floors"]
    assert (await flows.async_init(DOMAIN, context={"source": "user"}))["reason"] == "single_instance_allowed"


async def test_options_keep_the_settings(hass: HomeAssistant, house):
    entry = await _setup(hass, house, {"keep": 10})
    options = hass.config_entries.options
    for step, given in (
        ("security", {"role__alarm": "alarm_control_panel.flat"}),
        ("security", {}),
        ("home", {"name": "Chalet", "style": "modern"}),
    ):
        result = await options.async_init(entry.entry_id)
        result = await options.async_configure(result["flow_id"], {"next_step_id": step})
        result = await options.async_configure(result["flow_id"], given)
        assert result["type"] == "create_entry"
        await hass.async_block_till_done()
        assert entry.options.get("role__alarm") == given.get("role__alarm")
        assert entry.options["keep"] == 10
    assert "floors" not in entry.options


async def test_unload_removes_the_panel(hass: HomeAssistant, house):
    entry = await _setup(hass, house)
    assert await hass.config_entries.async_unload(entry.entry_id)
    assert PANEL_PATH not in hass.data[frontend.DATA_PANELS]


# ── What was done for a stay that does not happen is undone ──
@pytest.fixture
def setpoints(hass: HomeAssistant, calls):
    """The temperatures asked, in their order."""
    made = async_mock_service(hass, "climate", "set_temperature")
    return lambda: [c.data["temperature"] for c in made]


async def _getting_ready(hass, house, freezer, hours=5, length=48, options=None):
    manager = (await _setup(hass, house, {**ON, **(options or {})})).runtime_data
    await manager.async_act("leave")
    hass.states.async_set("valve.water_main", "closed", {"device_class": "water"})
    await manager.async_save_stay(_stay(hours, length=length))
    await _later(hass, freezer, minutes=5)
    assert manager.mode == "arriving"
    return manager


async def test_a_cancelled_stay_lets_the_house_cool(hass: HomeAssistant, house, setpoints, freezer):
    manager = await _getting_ready(hass, house, freezer)
    since = manager.async_snapshot()["since"]
    assert setpoints()[-2:] == [19.5, 19.5]
    await manager.async_remove_stay(manager.stay["id"])
    assert manager.mode == "empty"
    assert setpoints()[-2:] == [8, 8]
    # Empty since the same day, and said once
    assert manager.async_snapshot()["since"] == since
    assert _kinds(manager).count("left") == 1


async def test_nobody_comes_and_the_next_stay_is_far(hass: HomeAssistant, house, calls, setpoints, freezer):
    manager = await _getting_ready(hass, house, freezer, hours=10, length=10)
    await manager.async_save_stay(_stay(24 * 30))
    for _ in range(40):
        await _later(hass, freezer, hours=1)
        if "valve.open_valve" in calls():
            hass.states.async_set("valve.water_main", "open", {"device_class": "water"})
    assert manager.mode == "empty"
    assert setpoints().count(19.5) == 2
    assert setpoints()[-1] == 8
    assert "valve.close_valve" in calls()


async def test_a_stay_put_off_is_prepared_again(hass: HomeAssistant, house, setpoints, freezer):
    manager = await _getting_ready(hass, house, freezer)
    stay = manager.stay
    await manager.async_save_stay({**_stay(24 * 5), "id": stay["id"]})
    assert manager.mode == "empty"
    assert not any(s["done"] for s in manager.steps)
    assert setpoints()[-1] == 8
    for _ in range(24 * 5):
        await _later(hass, freezer, hours=1)
    assert setpoints()[-1] == 19.5
    assert setpoints().count(19.5) == 4


async def test_a_stay_an_hour_later_goes_on(hass: HomeAssistant, house, setpoints, freezer):
    manager = await _getting_ready(hass, house, freezer)
    before = setpoints()
    await manager.async_save_stay({**_stay(6), "id": manager.stay["id"]})
    assert manager.mode == "arriving"
    assert setpoints() == before


async def test_skipping_once_it_has_begun(hass: HomeAssistant, house, setpoints, freezer):
    manager = await _getting_ready(hass, house, freezer)
    await manager.async_act("skip")
    assert manager.mode == "empty"
    assert setpoints()[-1] == 8
    await manager.async_act("skip")
    assert manager.mode == "arriving"
    assert setpoints()[-1] == 19.5


# ── What could leave the house without protection ──
async def test_a_dead_thermostat_does_not_hold_the_others_back(hass: HomeAssistant, house, setpoints, freezer):
    hass.states.async_set("climate.bedroom", "unavailable", {})
    manager = (await _setup(hass, house, {"auto_heat": True})).runtime_data
    await manager.async_act("leave")
    assert setpoints() == [8]
    assert "failed" in {t["kind"] for t in manager.tasks}


async def test_a_hidden_room_is_protected(hass: HomeAssistant, house, setpoints, freezer):
    cold = hass.states.get("sensor.bedroom_temperature").attributes
    hass.states.async_set("sensor.bedroom_temperature", "1", cold)
    hidden = {"rooms": {house["Bedroom"]: {"hidden": True}}}
    manager = (await _setup(hass, house, {"auto_heat": True, **hidden})).runtime_data
    await manager.async_act("leave")
    assert len(setpoints()) == 2
    assert [t["name"] for t in manager.tasks if t["kind"] == "frost"] == ["Bedroom"]


@pytest.mark.parametrize("silent", ["binary_sensor.cellar_leak", "sensor.", "house"])
async def test_the_water_is_not_opened_blind(hass: HomeAssistant, house, calls, freezer, silent):
    manager = (await _setup(hass, house, {"auto_water": True})).runtime_data
    await manager.async_act("leave")
    for state in hass.states.async_all(("sensor", "climate", "binary_sensor")):
        thermometers = silent == "sensor." and state.domain in ("sensor", "climate")
        if state.entity_id == silent or thermometers:
            hass.states.async_set(state.entity_id, "unavailable", state.attributes)
    await manager.async_save_stay(_stay(1))
    # With everything answering, it is
    assert ("valve.open_valve" in calls()) is (silent == "house")


@pytest.mark.parametrize(
    ("name", "found"),
    [
        ("water_softener", False),
        ("eau_adoucisseur", False),
        ("water_pump", False),
        ("wasser_enthaerter", False),
        ("water_main", True),
        ("arrivee_d_eau", True),
        ("vanne_eau", True),
        ("haupthahn", True),
        ("llave_general_agua", True),
        ("zawor_wody", True),
    ],
)
async def test_which_switch_is_the_water_main(hass: HomeAssistant, house, name, found):
    hass.states.async_remove("valve.water_main")
    _add(hass, f"switch.{name}", "on", house["Cellar"])
    role = async_inventory(hass, house["options"])["roles"]["water_main"]
    assert role == (f"switch.{name}" if found else None)


async def test_an_outage_that_ends_during_a_restart(hass: HomeAssistant, house, freezer):
    entry = await _setup(hass, house)
    attributes = {"device_class": "connectivity"}
    hass.states.async_set("binary_sensor.internet", "off", attributes)
    await hass.async_block_till_done()
    await _later(hass, freezer, minutes=10)
    assert await hass.config_entries.async_unload(entry.entry_id)
    hass.states.async_set("binary_sensor.internet", "on", attributes)
    await _later(hass, freezer, hours=1)
    assert await hass.config_entries.async_setup(entry.entry_id)
    await hass.async_block_till_done()
    for state in ("off", "on"):
        hass.states.async_set("binary_sensor.internet", state, attributes)
        await hass.async_block_till_done()
    lost = [e["minutes"] for e in entry.runtime_data.async_snapshot()["events"] if e["kind"] == "internet_lost"]
    assert lost == [10, 1]


async def test_a_service_that_refuses_its_data_is_said(hass: HomeAssistant, house, setpoints):
    async def refuse(_):
        raise vol.Invalid("no")

    manager = (await _setup(hass, house, {"auto_alarm": True, "auto_water": True})).runtime_data
    hass.services.async_register("alarm_control_panel", "alarm_arm_away", refuse)
    await manager.async_act("leave")
    assert manager.async_snapshot()["close_at"]
    assert "failed" in {t["kind"] for t in manager.tasks}


async def test_administrators_only(hass: HomeAssistant, house, calls, hass_ws_client, hass_read_only_access_token):
    entry = await _setup(hass, house, {"admin_only": True})
    reader, admin = await hass_ws_client(hass, hass_read_only_access_token), await hass_ws_client(hass)
    now = dt_util.utcnow()
    stay = {"kind": "visit", "start": now.isoformat(), "end": (now + timedelta(hours=1)).isoformat()}
    for command in (
        {"type": "second_home/inventory"},
        {"type": "second_home/act", "action": "leave"},
        {"type": "second_home/save_stay", **stay},
        {"type": "second_home/remove_stay", "stay_id": "x"},
    ):
        await reader.send_json_auto_id(command)
        assert (await reader.receive_json())["error"]["code"] == "unauthorized", command
    assert entry.runtime_data.stays == []
    await admin.send_json_auto_id({"type": "second_home/inventory"})
    assert (await admin.receive_json())["success"]


async def test_a_read_only_user_only_looks(
    hass: HomeAssistant, house, calls, hass_ws_client, hass_read_only_access_token
):
    manager = (await _setup(hass, house, ON)).runtime_data
    reader = await hass_ws_client(hass, hass_read_only_access_token)
    for msg in (
        {"type": "second_home/act", "action": "leave"},
        {"type": "second_home/save_stay", **_stay(5)},
        {"type": "second_home/remove_stay", "stay_id": "x"},
    ):
        await reader.send_json_auto_id(msg)
        assert (await reader.receive_json())["error"]["code"] == "unauthorized"
    await reader.send_json_auto_id({"type": "second_home/inventory"})
    assert (await reader.receive_json())["success"]
    assert manager.mode == "occupied"
    assert calls() == []


async def test_the_frost_alert_stays_under_the_temperature_kept(hass: HomeAssistant, house, hass_ws_client):
    await _setup(hass, house)
    client = await hass_ws_client(hass)
    for change, frost in (({"frost": 10}, 7), ({"keep": 6}, 5), ({"keep": 2}, 4)):
        await client.send_json_auto_id({"type": "second_home/update_settings", **change})
        settings = (await client.receive_json())["result"]["settings"]
        assert settings["frost"] == frost
        assert settings["keep"] >= 5


async def test_notifications_in_fahrenheit(hass: HomeAssistant, house, freezer):
    hass.config.units = US_CUSTOMARY_SYSTEM
    sent = async_mock_service(hass, "notify", "mobile_app_phone")
    hass.states.async_set("sensor.cellar_temperature", "4", hass.states.get("sensor.cellar_temperature").attributes)
    manager = (await _setup(hass, house, {"notify": ["mobile_app_phone"]})).runtime_data
    await manager.async_act("leave")
    assert "39.2 °F" in sent[0].data["message"]


async def test_a_button_and_the_plan_do_not_act_together(hass: HomeAssistant, house, calls):
    manager = (await _setup(hass, house, ON)).runtime_data
    await manager.async_act("leave")
    await manager.async_save_stay(_stay(47))
    manager._data |= {"done": [], "acted": [], "heating": None, "mode": "empty"}
    asked, answer = [], asyncio.Event()

    async def slow(call):
        asked.append(call.data["temperature"])
        await answer.wait()

    hass.services.async_register("climate", "set_temperature", slow)
    pressed = hass.async_create_task(manager.async_act("heat"))
    await asyncio.sleep(0)
    # The minute passes while the thermostats have not answered yet
    minute = hass.async_create_task(manager.async_evaluate())
    await asyncio.sleep(0.01)
    answer.set()
    await pressed
    await minute
    assert asked == [19.5, 19.5]
    assert _kinds(manager).count("heating") == 1


async def test_what_was_just_saved_survives_a_reload(hass: HomeAssistant, house, calls):
    entry = await _setup(hass, house, ON)
    await entry.runtime_data.async_save_stay(_stay(60))
    assert await hass.config_entries.async_reload(entry.entry_id)
    await hass.async_block_till_done()
    assert len(entry.runtime_data.stays) == 1
    assert await hass.config_entries.async_remove(entry.entry_id)


async def test_nothing_is_written_after_a_removal(hass: HomeAssistant, house, calls, hass_storage, freezer):
    entry = await _setup(hass, house, ON)
    await entry.runtime_data.async_save_stay(_stay(60))
    await hass.config_entries.async_remove(entry.entry_id)
    await _later(hass, freezer, seconds=30)
    assert f"{DOMAIN}.{entry.entry_id}" not in hass_storage
