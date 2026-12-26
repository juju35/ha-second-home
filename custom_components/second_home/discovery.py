"""What the second home is made of: its levels, its rooms and the entities that matter from afar.

A floor of Home Assistant gives a level, an area gives a room; the room's name gives its type, hence its furniture.
Nothing is asked of the user but which floors or areas are the second home's: each role (the alarm, the water main, the
thermometer outside…) is found from the domains, the device classes and the names, and an option may override it.
"""

from __future__ import annotations

import re
import unicodedata
from collections.abc import Callable, Iterable
from dataclasses import dataclass, field
from typing import Any

from homeassistant.const import ATTR_DEVICE_CLASS, ATTR_FRIENDLY_NAME, ATTR_UNIT_OF_MEASUREMENT, PERCENTAGE
from homeassistant.core import HomeAssistant, callback
from homeassistant.helpers import area_registry as ar
from homeassistant.helpers import device_registry as dr
from homeassistant.helpers import entity_registry as er
from homeassistant.helpers import floor_registry as fr

from .const import CONF_AREAS, CONF_FLOORS, CONF_ROOMS, DOMAIN

# Every entity of the house goes through here at each scan
ACCENTS = re.compile("[\u0300-\u036f]")
GAPS = re.compile(r"[\W_]+")


def norm(text: str) -> str:
    """Lower case, without accents, everything that is no letter or digit as a space."""
    text = text.lower()
    if not text.isascii():
        text = text.replace("ł", "l").replace("ø", "o").replace("đ", "d")
        text = ACCENTS.sub("", unicodedata.normalize("NFD", text))
    return GAPS.sub(" ", text)


def _words(words: str) -> re.Pattern[str]:
    """One of these words; ``word*`` also finds the longer ones, ``*word`` the words ending with it."""
    parts = [
        ("" if w.startswith("*") else r"\b")
        + re.escape(norm(w.strip("*")).strip())
        + (r"\w*" if w.endswith("*") else r"\b")
        for w in words.split(",")
    ]
    return re.compile("|".join(parts))


# English, then the other languages of the panel, for the names people give to their rooms and devices
OUTDOOR = _words(
    "outside,outdoor*,terrace,garden,patio,balcony,porch,exterieur*,dehors,terrasse,jardin,balcon,aussen,draussen,"
    "garten,balkon,exterior,terraza,balcon,esterno,terrazza,giardino,balcone,buiten,terras,tuin,varanda,terraco,"
    "exterior*,zewnatrz,taras,ogrod,spolja,napolju,terasa,basta,dvoriste,gradina,udenfor,ude,have,terrasse,utomhus,"
    "ute,altan,tradgard,отвън,тераса,градина,balcony,улица,снаружи,терраса,сад,балкон,надворі,тераса,kint,terasz,kert,"
    "erkely,vonku,zahrada,venku,zahrada,zunaj,vrt,ara,darzs,εξω,βεραντα,κηπος,μπαλκονι,споља,башта,двориште"
)
_ROOMS: tuple[tuple[str, re.Pattern[str]], ...] = (
    (
        "cellar",
        _words(
            "cellar,basement,boiler room,utility*,laundry,cave,sous sol,buanderie,chaufferie,cellier,*keller,"
            "waschkuche,"
            "sotano,bodega,lavadero,cantina,seminterrato,lavanderia,kelder,wasruimte,bijkeuken,porao,adega,cave,"
            "piwnica,"
            "pralnia,podrum,vesernica,pivnita,subsol,kaelder*,bryggers,kallare*,tvattstuga,мазе,изба,подвал,погреб,"
            "підвал,льох,pince,alagsor,mosokonyha,pivnica,sklep,klet,pagrabs,υπογειο,κελαρι,подрум"
        ),
    ),
    ("garage", _words("garage*,carport,garaje,garaż,garaza,garaj,гараж,garazs,garaz,garaza,garaza,γκαραζ,гаража")),
    (
        "kids",
        _words(
            "kids*,child*,nursery,bunk*,enfant*,bebe,dortoir,kinder*,ninos,infantil,bambini,cameretta,crianca*,dzieci*,"
            "decija,deca,copii,borne*,barn*,детска,детская,дитяча,gyerek*,detska,detsky,otroska,bernu,παιδικ*,дечја"
        ),
    ),
    (
        "bathroom",
        _words(
            "bath*,shower*,salle de bain*,salle d eau,douche,bad,badezimmer,gastebad,dusche,bano,"
            "bagno,badkamer,banheiro,casa de banho,lazienka,kupatilo,baie,badevaerelse,badrum,баня,ванная,"
            "ванна,furdo*,kupelna,koupelna,kopalnica,vannas*,μπανιο,купатило"
        ),
    ),
    # After the bathroom: a bathroom with its toilet in the name stays one
    ("toilet", _words("toilet*,wc,aseo,toaleta,toalett*,тоалет*,туалет,τουαλετα,gabinetto,tualete,stranisce,klo")),
    (
        "kitchen",
        _words(
            "kitchen*,cuisine,kitchenette,*kuche,cocina,cucina,keuken,cozinha,kuchnia,kuhinja,bucatarie,kokken,"
            "kok,кухня,"
            "konyha,kuchyna,kuchyne,virtuve,κουζινα,кухиња,кухнята"
        ),
    ),
    (
        "living",
        _words(
            "living*,lounge,sitting room,dining*,salon,sejour,salle a manger,piece de vie,wohn*,esszimmer,comedor,sala,"
            "soggiorno,salotto,woonkamer,eetkamer,sala de estar,dnevna*,sufragerie,stue,vardagsrum,хол,дневна,гостиная,"
            "вітальня,nappali,obyvacka,obyvaci*,dzivojama,viesistaba,σαλονι,καθιστικο,дневни"
        ),
    ),
    (
        "office",
        _words(
            "office,study,desk,bureau,*zimmer buro,buro,arbeitszimmer,despacho,oficina,ufficio,studio,kantoor,"
            "escritorio,biuro,gabinet,kancelarija,birou,kontor,arbetsrum,кабинет,офис,кабінет,iroda,dolgozo*,pracovna,"
            "pisarna,birojs,kabinets,γραφειο,канцеларија"
        ),
    ),
    (
        "hall",
        _words(
            "hall*,entrance,entry,corridor,stairs,landing,entree,couloir,escalier,palier,flur,diele,eingang,treppe,"
            "entrada,pasillo,ingresso,corridoio,gang,trap,corredor,przedpokoj,korytarz,hodnik,predsoblje,hol,"
            "entre,gang,"
            "trappa,коридор,антре,прихожая,передпокій,eloszoba,folyoso,chodba,predsien,predsin,gaitenis,προθαλαμος,"
            "διαδρομος,ходник"
        ),
    ),
    (
        "bedroom",
        _words(
            "bed*,room,guest*,chambre*,*zimmer,dormitorio,habitacion,camera*,slaapkamer,quarto,sypialnia,soba,spavaca,"
            "dormitor,sovevaerelse,sovrum,спалня,спальня,halo*,spalna,loznice,spalnica,gulamistaba,υπνοδωματιο,"
            "κρεβατοκαμαρα,спаваћа"
        ),
    ),
)
BASEMENT = _words(
    "cellar,basement,sous sol,cave,*keller*,untergeschoss,sotano,seminterrato,kelder,subsol,podrum,pince,"
    "suteren*,подвал,"
    "υπογειο"
)
FRIDGE = _words(
    "fridge,refrigerator,freezer,frigo*,refrigerateur,congelateur,*kuhlschrank,gefrier*,nevera,congelador,frigorifero,"
    "congelatore,koelkast,vriezer,frigorifico,lodowka,zamrazarka,frizider,zamrzivac,congelator,koleskab,fryser,kylskap,"
    "frys,хладилник,фризер,холодильник,морозильник,huto*,chladnicka,mraznicka,lednice,hladilnik,ledusskapis,ψυγειο,"
    "καταψυκτης,фрижидер"
)
WATER_MAIN = _words(
    "water main,main valve,water valve,stopcock,water,vanne,eau,arrivee d eau,wasser,hauptwasser*,haupthahn,agua,llave,"
    "acqua,valvola,hoofdkraan,water*,agua,woda,wody,voda,vode,apa,vand,vandhane,vatten,вода,водата,воды,води,viz,"
    "vizcsap,vode,udens,νερο,νερου,воде"
)
NOT_MAIN = _words(
    "garden,irrigation,sprinkler*,pool,heater,hot,boiler,arrosage,jardin,piscine,chaude,ballon,chauffe,garten,"
    "bewasserung,"
    "warmwasser,boiler,riego,piscina,caliente,irrigazione,calda,tuin,warm,rega,quente,ogrod,ciepla,topla,calda,varmt,"
    "топла,горяч*,гаряч*,meleg,tepla,karstais,ζεστο"
)
# A switch is the water main only when it also says so: "water" alone may be a softener or a meter
TAP = _words(
    "main,mains,valve,shut off,shutoff,supply,inlet,vanne,electrovanne,arrivee,general,generale,robinet,ventil*,*hahn,"
    "llave,valvula,electrovalvula,valvola,elettrovalvola,rubinetto,kraan,klep,torneira,geral,zawor,glowny,glavni,"
    "slavina,vana,hane,kran,csap,szelep,uzaver,ventilis,krans,кран,клапан,вентил,главен,главный,головний,славина,"
    "главни,διακοπτης,βαλβιδα,βανα,παροχη"
)
STOPCOCK = _words(
    "stopcock,haupthahn,wasserhahn,hauptwasserhahn,hoofdkraan,waterkraan,vandhane,hovedhane,huvudkran,vattenkran,"
    "vizcsap,focsap,vodoventil"
)
NOT_TAP = _words(
    "softener,adoucisseur,entharter,enthartung*,descalcificador,addolcitore,ontharder,waterontharder,amaciador,"
    "zmiekczacz,omeksivac,dedurizator,blodgoring*,avhardare,омекотител,умягчитель,помякшувач,lagyito,vizlagyito,"
    "zmakcovac,zmekcovac,mehcalec,mikstinatajs,αποσκληρυντης,омекшивач,pump,pompe,pumpe,bomba,pompa,pomp,leak,fuite,"
    "meter,filter,filtre,dispenser,washing,dishwasher,cooler,fountain,fontaine"
)
HOT_WATER = _words(
    "water heater,hot water,boiler,geyser,immersion,chauffe eau,eau chaude,cumulus,ballon,warmwasser*,termo,"
    "agua caliente,"
    "scaldabagno,scaldacqua,acqua calda,warm water,agua quente,termoacumulador,bojler,ciepla woda,apa calda,varmtvand*,"
    "varmvatten*,бойлер,водонагреватель,водонагрівач,топла вода,vizmelegito,meleg viz,ohrievac,ohrivac,grelnik,"
    "udens silditajs,θερμοσιφωνας"
)
INTERNET = _words(
    "internet,wan,ping,router,gateway,box,modem,starlink,freebox,livebox,fritz*,uplink,интернет,маршрутизатор,роутер,"
    "інтернет,ιντερνετ"
)
MAINS = _words(
    "mains,grid,power outage,power cut,ups,secteur,coupure,onduleur,netz*,stromausfall,red electrica,rete,blackout,"
    "netspanning,stroom,rede,siec*,zasilanie,mreza,retea,netstrom,elnat,мрежа,сеть,мережа,halozat,siet,sit,"
    "omrezje,tikls,ρευμα"
)
SUPPLIES = (
    ("pellets", _words("pellet*,granule*,pelet*,пелет*,пеллет*,πελλετ")),
    ("gas", _words("gas,propane,butane,lpg,gaz,propan*,butan*,gas*,plyn*,plin*,газ*,gaz*,υγραεριο")),
    (
        "oil",
        _words(
            "oil,fuel,fioul,mazout,heizol,ol,gasoleo,gasolio,stookolie,olej*,lozivo,motorina,olie,olja,нафта,"
            "мазут,olaj,kurilno,πετρελαιο"
        ),
    ),
)
ACCESS = _words(
    "code*,access,guest*,cleaner,neighbour,neighbor,acces,invite*,menage,voisin*,zugang,gast*,putz*,nachbar*,codigo*,"
    "acceso,limpieza,vecin*,codice,accesso,ospit*,pulizie,vicin*,toegang,schoonmaak*,buren,acesso,limpeza,vizinh*,"
    "kod*,dostep,gosc*,sasiad*,pristup,gost*,komsij*,vecin*,koder,adgang,gaest*,nabo,atkomst,granne,код*,гост*,сосед*,"
    "сусід*,vendeg*,szomszed,sused*,soused*,dostop,sosed*,piekluve,κωδικ*,επισκεπτ*"
)
MAINS_DEVICE = ("power", "plug")


@dataclass(slots=True)
class Item:
    """An entity: what it is, its names and where it stands."""

    id: str
    domain: str
    device_class: str | None
    unit: str | None
    name: str
    area: str | None
    device: str | None
    text: str = field(default="")
    platform: str | None = None


def _items(hass: HomeAssistant) -> list[Item]:
    """The entities in use, but those of this integration and the diagnostic ones that say nothing of the house."""
    entities, devices = er.async_get(hass), dr.async_get(hass)
    out = []
    for state in hass.states.async_all():
        entry = entities.async_get(state.entity_id)
        device = devices.async_get(entry.device_id) if entry and entry.device_id else None
        if entry and (entry.platform == DOMAIN or entry.hidden_by):
            continue
        name = str(state.attributes.get(ATTR_FRIENDLY_NAME) or state.entity_id)
        out.append(
            Item(
                id=state.entity_id,
                domain=state.domain,
                device_class=state.attributes.get(ATTR_DEVICE_CLASS),
                unit=state.attributes.get(ATTR_UNIT_OF_MEASUREMENT),
                name=name,
                area=(entry.area_id if entry else None) or (device.area_id if device else None),
                device=entry.device_id if entry else None,
                text=norm(
                    f"{name} {state.entity_id.split('.')[1]} "
                    f"{(device.name_by_user or device.name or '') if device else ''}"
                ),
                platform=entry.platform if entry else None,
            )
        )
    return sorted(out, key=lambda i: i.id)


def room_type(name: str) -> str:
    """The type of a room from its name; a bedroom when the name says nothing."""
    text = norm(name)
    return next((kind for kind, words in _ROOMS if words.search(text)), "bedroom")


def _first(items: Iterable[Item], test: Callable[[Item], Any]) -> str | None:
    return next((i.id for i in items if test(i)), None)


def _all(items: Iterable[Item], test: Callable[[Item], Any]) -> list[str]:
    return [i.id for i in items if test(i)]


def _sensor(i: Item, device_class: str) -> bool:
    return i.domain == "sensor" and i.device_class == device_class


def _supply(i: Item) -> str | None:
    if i.domain not in ("sensor", "input_number") or i.unit != PERCENTAGE or i.device_class in ("battery", "humidity"):
        return None
    return next((kind for kind, words in SUPPLIES if words.search(i.text)), None)


def _cameras(items: list[Item]) -> tuple[list[str], dict[str, str]]:
    """The cameras, and the native one (Tapo…) each Frigate camera reads, which leaves the list: the only one of its
    area, else the one of its area (or anywhere, without an area) with its name. Frigate's Birdseye view is none."""
    cameras = [i for i in items if i.domain == "camera"]
    frigate = [i for i in cameras if i.platform == "frigate" and not i.id.endswith("birdseye")]
    natives = [i for i in cameras if i.platform != "frigate"]
    paired: dict[str, str] = {}
    for camera in frigate:
        free = [n for n in natives if n.id not in paired.values()]
        near = [n for n in free if n.area == camera.area] if camera.area else []
        found = near if len(near) == 1 else [n for n in near or free if norm(n.name) == norm(camera.name)]
        if len(found) == 1:
            paired[camera.id] = found[0].id
    listed = {i.id for i in (*frigate, *natives)} - set(paired.values())
    return [i.id for i in cameras if i.id in listed], paired


def _camera_motion(items: list[Item]) -> dict[str, str]:
    """The motion sensor of each camera: the one of its device, else the one of its area."""
    sensors = [i for i in items if i.domain == "binary_sensor" and i.device_class in ("motion", "occupancy")]
    found = {}
    for camera in (i for i in items if i.domain == "camera"):
        motion = _first(sensors, lambda i, c=camera: c.device and i.device == c.device) or _first(
            sensors, lambda i, c=camera: c.area and i.area == c.area
        )
        if motion:
            found[camera.id] = motion
    return found


def _roles(items: list[Item], outdoor: set[str]) -> dict[str, Any]:
    """The entities that count for a whole home, each found once."""
    switches = ("switch", "input_boolean")

    def outside(i: Item) -> bool:
        return i.area in outdoor or bool(OUTDOOR.search(i.text))

    def main(i: Item) -> bool:
        if i.domain == "valve":
            return i.device_class in (None, "water") and not NOT_MAIN.search(i.text) and not outside(i)
        return False

    water_main = _first(items, main) or _first(
        items,
        lambda i: (
            i.domain in switches
            and ((WATER_MAIN.search(i.text) and TAP.search(i.text)) or STOPCOCK.search(i.text))
            and not NOT_TAP.search(i.text)
            and not NOT_MAIN.search(i.text)
            and not outside(i)
        ),
    )
    hot_water = _first(items, lambda i: i.domain == "water_heater") or _first(
        items, lambda i: i.domain in switches and HOT_WATER.search(i.text)
    )
    smoke = ("smoke", "carbon_monoxide", "gas")
    cameras, camera_native = _cameras(items)
    return {
        "alarm": _first(items, lambda i: i.domain == "alarm_control_panel"),
        "lock": _first(items, lambda i: i.domain == "lock"),
        "door": _first(
            items, lambda i: i.domain == "binary_sensor" and i.device_class == "door" and not FRIDGE.search(i.text)
        ),
        "outside": _first(items, lambda i: _sensor(i, "temperature") and outside(i) and not FRIDGE.search(i.text)),
        "weather": _first(items, lambda i: i.domain == "weather"),
        "water_main": water_main,
        "hot_water": hot_water,
        "hot_water_temperature": _first(items, lambda i: _sensor(i, "temperature") and HOT_WATER.search(i.text)),
        "fridge": _first(items, lambda i: _sensor(i, "temperature") and FRIDGE.search(i.text)),
        "internet": _first(
            items,
            lambda i: i.domain == "binary_sensor" and i.device_class == "connectivity" and INTERNET.search(i.text),
        ),
        "mains": _first(
            items, lambda i: i.domain == "binary_sensor" and i.device_class in MAINS_DEVICE and MAINS.search(i.text)
        ),
        "power": _first(items, lambda i: _sensor(i, "power")),
        "energy": _first(items, lambda i: _sensor(i, "energy")),
        "water": _first(items, lambda i: _sensor(i, "water")),
        "cameras": cameras,
        "camera_native": camera_native,
        "camera_motion": _camera_motion(items),
        "leaks": _all(items, lambda i: i.domain == "binary_sensor" and i.device_class == "moisture"),
        "smoke": _all(items, lambda i: i.domain == "binary_sensor" and i.device_class in smoke),
        "batteries": _all(items, lambda i: _sensor(i, "battery") and i.unit == PERCENTAGE),
        "supplies": [{"kind": kind, "id": i.id} for i in items if (kind := _supply(i))],
        "access": _all(items, lambda i: i.domain in switches and ACCESS.search(i.text)),
    }


def _room(area: ar.AreaEntry, items: list[Item], chosen: dict[str, Any]) -> dict[str, Any]:
    """A room and its devices; the area's own thermometer first, then a sensor, then a thermostat's."""
    mine = [i for i in items if i.area == area.id]
    odd = lambda i: FRIDGE.search(i.text) or HOT_WATER.search(i.text) or OUTDOOR.search(i.text)  # noqa: E731
    climates = _all(mine, lambda i: i.domain == "climate")
    return {
        "id": area.id,
        "name": area.name,
        "type": chosen.get("type") or room_type(area.name),
        "hidden": bool(chosen.get("hidden")),
        "devices": len({i.device for i in mine if i.device}),
        "temperature": area.temperature_entity_id
        or _first(mine, lambda i: _sensor(i, "temperature") and not odd(i))
        or (climates[0] if climates else None),
        "humidity": area.humidity_entity_id or _first(mine, lambda i: _sensor(i, "humidity") and not odd(i)),
        "climates": climates,
        "covers": _all(mine, lambda i: i.domain == "cover" and i.device_class not in ("garage", "gate", "door")),
        "lights": _all(mine, lambda i: i.domain == "light"),
        "leaks": _all(mine, lambda i: i.domain == "binary_sensor" and i.device_class == "moisture"),
        "smoke": _all(
            mine, lambda i: i.domain == "binary_sensor" and i.device_class in ("smoke", "carbon_monoxide", "gas")
        ),
        "windows": _all(mine, lambda i: i.domain == "binary_sensor" and i.device_class == "window"),
    }


@callback
def async_inventory(hass: HomeAssistant, options: dict[str, Any]) -> dict[str, Any]:
    """The levels from top to bottom, their rooms, the roles of the second home, and those of the main one."""
    areas, floors = ar.async_get(hass), fr.async_get(hass)
    picked_floors, picked_areas = set(options.get(CONF_FLOORS) or []), set(options.get(CONF_AREAS) or [])
    every = list(areas.async_list_areas())
    whole = not picked_floors and not picked_areas
    here = [a for a in every if whole or a.id in picked_areas or a.floor_id in picked_floors]
    ids = {a.id for a in here}
    items = _items(hass)
    mine = [i for i in items if whole or i.area in ids]
    others = [] if whole else [i for i in items if i.area not in ids]
    outdoor = {a.id for a in every if OUTDOOR.search(norm(a.name))}
    chosen = options.get(CONF_ROOMS) or {}

    levels: dict[str | None, dict[str, Any]] = {}
    for area in here:
        if area.id in outdoor:
            continue
        floor = floors.async_get_floor(area.floor_id) if area.floor_id else None
        level = levels.setdefault(
            floor.floor_id if floor else None,
            {
                "id": floor.floor_id if floor else "",
                "name": floor.name if floor else "",
                "level": floor.level if floor and floor.level is not None else 0,
                "under": bool(
                    floor and ((floor.level or 0) < 0 or (floor.level is None and BASEMENT.search(norm(floor.name))))
                ),
                "rooms": [],
            },
        )
        level["rooms"].append(_room(area, mine, chosen.get(area.id) or {}))
    ordered = sorted(levels.values(), key=lambda v: (v["under"], -v["level"], v["name"]))

    roles = _roles(mine, outdoor)
    for key, value in options.items():
        if key.startswith("role__") and value:
            roles[key[6:]] = value
    if options.get("role__supplies"):
        texts = {i.id: i.text for i in items}
        roles["supplies"] = [
            {"kind": next((k for k, w in SUPPLIES if w.search(texts.get(v, ""))), "other"), "id": v}
            for v in options["role__supplies"]
        ]
    main = _roles(others, outdoor) if others else None
    if main:
        living = [a for a in every if a.id not in ids and room_type(a.name) == "living"]
        rooms = [_room(a, others, {}) for a in living]
        main["temperature"] = next((r["temperature"] for r in rooms if r["temperature"]), None)
    return {
        "levels": ordered,
        "roles": roles,
        "main": {k: main[k] for k in ("temperature", "alarm", "internet", "water_main", "power")} if main else None,
        "people": [i.id for i in items if i.domain == "person"],
        "way": options.get("role__way")
        or [
            i.id
            for i in mine
            if i.domain == "light"
            and (
                i.area in outdoor or any(i.area == r["id"] and r["type"] == "hall" for v in ordered for r in v["rooms"])
            )
        ],
    }
