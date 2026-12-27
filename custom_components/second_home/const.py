"""Constants for the Second Home integration."""

DOMAIN = "second_home"
VERSION = "1.5.2"

# Files served by the integration, and the sidebar panel (its own path, not /second_home, so the frontend's panel
# route never shadows the files)
URL_BASE = f"/{DOMAIN}"
PANEL_URL = f"{URL_BASE}/second-home-panel.js"
BADGE_URL = f"{URL_BASE}/second-home-badge.js"
I18N_URL = f"{URL_BASE}/i18n"
PANEL_PATH = "second-home"
PANEL_TITLE = "Second home"
PANEL_ICON = "mdi:home-group"

STYLES = ("juju35", "country", "chalet", "coastal", "modern", "apartment", "cabin")
# What a room can be: a picture each (src/second-home-panel/illustrations.js)
ROOM_TYPES = (
    "living",
    "lounge",
    "kitchen",
    "dining",
    "office",
    "games",
    "cinema",
    "gym",
    "bedroom",
    "baby",
    "kids",
    "teen",
    "guest",
    "bathroom",
    "toilet",
    "laundry",
    "hall",
    "corridor",
    "garage",
    "workshop",
    "cellar",
    "attic",
    "facade",
    "garden",
    "pool",
    "terrace",
    "balcony",
    "veranda",
)

# Empty: nobody there; arriving: the house gets ready for a stay; occupied: someone lives in it
EMPTY, ARRIVING, OCCUPIED = "empty", "arriving", "occupied"
MODES = [EMPTY, ARRIVING, OCCUPIED]

# Which part of Home Assistant is the second home (none: all of it)
CONF_FLOORS = "floors"
CONF_AREAS = "areas"

# Settings edited in the panel's Settings tab
CONF_NAME = "name"
CONF_STYLE = "style"
CONF_ROOMS = "rooms"
# The areas in the order of the drawing, from the left
CONF_ROOM_ORDER = "room_order"
CONF_ADMIN_ONLY = "admin_only"
CONF_ILLUSTRATION_THEME = "illustration_theme"
CONF_CAMERA_NAMES = "camera_names"
CONF_RECORDINGS = "recordings"
CONF_RECORDINGS_ADMIN = "recordings_admin_only"
CONF_FRIGATE_PLAYER = "frigate_player"
CONF_FRIGATE_SD_STREAM = "frigate_sd_stream"
CONF_BADGE = "badge"
CONF_NOTIFY = "notify"
CONF_KEEP = "keep"
CONF_TARGET = "target"
CONF_FROST = "frost"
CONF_HUMIDITY = "humidity"
CONF_WATER_DELAY = "water_delay"
CONF_HOT_WATER_BEFORE = "hot_water_before"
# What the integration does by itself: all off until switched on
CONF_AUTO_HEAT = "auto_heat"
CONF_AUTO_WATER = "auto_water"
CONF_AUTO_HOT_WATER = "auto_hot_water"
CONF_AUTO_ALARM = "auto_alarm"
CONF_AUTO_LIGHTS = "auto_lights"
AUTOS = (CONF_AUTO_HEAT, CONF_AUTO_WATER, CONF_AUTO_HOT_WATER, CONF_AUTO_ALARM, CONF_AUTO_LIGHTS)
THEMES = ("auto", "day", "night")
# The names on the pictures of the cameras: shown, gone after a few seconds, or left out
CAMERA_NAMES = ("on", "auto", "off")
# What the Live button of the Frigate cameras plays (src/second-home-panel/camera-frigate.js)
FRIGATE_PLAYERS = ("auto", "frigate", "home_assistant")
DEFAULT_FRIGATE_SD_STREAM = "{camera}_sub"
DEFAULTS = {
    CONF_NAME: "Second home",
    CONF_STYLE: STYLES[0],
    CONF_ROOMS: {},
    CONF_ROOM_ORDER: [],
    CONF_ADMIN_ONLY: False,
    CONF_ILLUSTRATION_THEME: "auto",
    CONF_CAMERA_NAMES: "on",
    CONF_RECORDINGS: {},
    CONF_RECORDINGS_ADMIN: False,
    CONF_FRIGATE_PLAYER: "auto",
    CONF_FRIGATE_SD_STREAM: DEFAULT_FRIGATE_SD_STREAM,
    CONF_BADGE: True,
    CONF_NOTIFY: [],
    CONF_KEEP: 8,
    CONF_TARGET: 19.5,
    CONF_FROST: 5,
    CONF_HUMIDITY: 75,
    CONF_WATER_DELAY: 30,
    CONF_HOT_WATER_BEFORE: 5,
    **dict.fromkeys(AUTOS, False),
}
