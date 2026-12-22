# ha-second-home

<!-- ha-marketplace:exclude-start -->
[![Marketplace](https://img.shields.io/badge/Marketplace-Custom-41BDF5.svg)](https://www.home-assistant.io/integrations/marketplace/)
[![HACS Validation](https://github.com/juju35/ha-second-home/actions/workflows/hacs.yml/badge.svg)](https://github.com/juju35/ha-second-home/actions/workflows/hacs.yml)
[![Validate](https://github.com/juju35/ha-second-home/actions/workflows/validate.yml/badge.svg)](https://github.com/juju35/ha-second-home/actions/workflows/validate.yml)
[![Lint](https://github.com/juju35/ha-second-home/actions/workflows/lint.yml/badge.svg)](https://github.com/juju35/ha-second-home/actions/workflows/lint.yml)
[![Release](https://img.shields.io/github/v/release/juju35/ha-second-home)](https://github.com/juju35/ha-second-home/releases/latest)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://github.com/juju35/ha-second-home/blob/main/LICENSE)
[![Buy Me a Coffee](https://img.shields.io/badge/Buy%20Me%20a%20Coffee-FFDD00?logo=buymeacoffee&logoColor=black)](https://buymeacoffee.com/julienstep9)
<!-- ha-marketplace:exclude-end -->

<p align="center"><img src="https://raw.githubusercontent.com/juju35/ha-second-home/main/custom_components/second_home/brand/icon.png" alt="Second Home" width="120"></p>

Home Assistant integration that adds a panel for your **second home** to the sidebar: the house cut open, room by room, with its temperatures, its alarm, its water main, the outages and the visits while nobody is there, and what gets ready before you come: the preheating, the hot water, the water main and the lights. It reads the entities you already have and needs no account of its own.

<p align="center"><img src="https://raw.githubusercontent.com/juju35/ha-second-home/main/screenshots/panel-overview.png" alt="Overview tab" width="600"></p>

[![Open your Home Assistant instance and open a repository inside the Marketplace.](https://my.home-assistant.io/badges/hacs_repository.svg)](https://my.home-assistant.io/redirect/marketplace_repository/?owner=juju35&repository=ha-second-home&category=integration)

## Features

### Overview

- **The house, cut open**: a floor of Home Assistant gives a level, an area gives a room, and the room's name gives its furniture. Each room shows its temperature, its radiator, its shutters, an open window or a leak. When someone lives there, the shutters open, the lamps and the fire are lit, the water runs in the cellar. Six looks: chalet, seaside, country, modern, apartment and cabin; by night with a dark theme
- **Security**: the alarm, the front door, the smoke and leak detectors, and the cameras; the one that sees something move comes first
- **Next stay**: when, until when, and the preheating with the hour it starts
- **Ready for arrival**: the internet, the leaks, the pipes, the fridge, the water main, the hot water and the warmth of the house

### Arrival

- The steps before a stay, one after the other: visit, preheating, hot water, water, lights, arrival
- Both homes side by side, what to check before the drive (with the forecast of the day), the pellets, gas or oil left, and what is done when you leave

### Rooms, Events, Visits

- Every room by level, the coldest ones against the frost alert, the humidity, all the shutters and all the heating at once
- The lowest temperatures since your last stay, inside and outside, with the visits and the outages on the curve; power cuts, internet lost, energy used; the list of what happened
- A month of stays and visits, to be filled in the panel or read from a calendar, and the switches of the access codes

### What it can do by itself

**Nothing is done until you switch it on**, one by one, in the Settings tab, where each switch names the entity it acts on:

| When you leave | Before you come |
|---|---|
| Lowers the heating (8 °C) | Warms the house (19.5 °C), started early enough for the hour of your stay |
| Closes the water main, 30 minutes later | Opens the water main 1 h 30 before, unless a room is under 1 °C, a leak sensor is wet or silent, or no thermometer answers |
| Turns the hot water off | Turns the hot water on 5 hours before |
| Arms the alarm | Lights the way 30 minutes before, after sunset only |

The hour of the preheating comes from the mean temperature of the heated rooms, the one outside and how fast your house warmed the last times. Each step runs once; one that fails is listed among the alerts, and a thermostat that does not answer does not hold the others back.

- **A stay cancelled, skipped, put off, or that nobody comes for**: what was done for it is undone (the heating lowered, the hot water off, the water main closed), and done again in time for the next one. A stay moved by less than three hours changes nothing
- **A leak while the house is empty**: the water main is closed at once, if its switch is on

> [!WARNING]
> Leave the hot water switch off if you drain the tank for the winter: a heater must not run empty. An automation does not replace a frost protection of the heating itself.

### How it knows whether you are there

- You leave when you press **I am leaving**, or when the alarm is armed (away or vacation) after the end of the stay
- You arrive when the door is unlocked, the alarm disarmed or the front door opened from 3 hours before the hour of a stay, when someone enters the zone of the house, or when you press **I am here**
- At any other time, it is a **visit**, written down with its length, and with the name the lock or the alarm gives

### Alerts

Counted on the panel's sidebar item, and sent to your phones, once each, in the language of Home Assistant:

| Alert | When |
|---|---|
| Frost | A room, even a hidden one, is under your threshold (5 °C) while nobody is there |
| Leak, smoke or gas | A detector goes off |
| Power cut | The sensor of the mains is off |
| Failed step | Something asked by the plan did not work |

The internet down, the water main left open, the alarm not armed, the door unlocked, a damp room, a stay that nobody came for, a detector that does not answer and a low battery are listed too, without a notification.

## Supported integrations

The panel is not tied to a brand: it works with any integration providing these entities, in the areas of your second home.

| For | Entities |
|---|---|
| Rooms | Temperature and humidity [`sensor`](https://www.home-assistant.io/integrations/sensor/), [`climate`](https://www.home-assistant.io/integrations/climate/), [`cover`](https://www.home-assistant.io/integrations/cover/), [`light`](https://www.home-assistant.io/integrations/light/), window [`binary_sensor`](https://www.home-assistant.io/integrations/binary_sensor/) |
| Security | [`alarm_control_panel`](https://www.home-assistant.io/integrations/alarm_control_panel/), [`lock`](https://www.home-assistant.io/integrations/lock/), [`camera`](https://www.home-assistant.io/integrations/camera/), door, motion, smoke, gas and moisture `binary_sensor` |
| Water | [`valve`](https://www.home-assistant.io/integrations/valve/) or `switch` of the water main, [`water_heater`](https://www.home-assistant.io/integrations/water_heater/) or `switch` of the hot water, water meter |
| Network and energy | Connectivity `binary_sensor` of the internet ([Ping](https://www.home-assistant.io/integrations/ping/), a router…), power `binary_sensor` of the mains, power and energy `sensor` |
| Supplies | `sensor` in % of the pellets, the gas or the heating oil |
| Stays | [`calendar`](https://www.home-assistant.io/integrations/calendar/), one for the stays, one for the visits |
| Weather | [`weather`](https://www.home-assistant.io/integrations/weather/) entity with daily forecasts |

The devices of the second home must be in the same Home Assistant as the panel. If the house has a Home Assistant of its own, install the integration there.

## Prerequisites

Home Assistant 2026.11 or later. The panel shows what it finds and leaves the rest out. The curves and the meters need the [recorder](https://www.home-assistant.io/integrations/recorder/) (on by default).

## Installation

<!-- ha-marketplace:exclude-start -->
### Via the Marketplace (recommended)

Click the button below to add the repository directly:

[![Add to the Marketplace](https://my.home-assistant.io/badges/hacs_repository.svg)](https://my.home-assistant.io/redirect/marketplace_repository/?owner=juju35&repository=ha-second-home&category=integration)

Then click **Install** and restart Home Assistant.

Or manually:

1. Open **Settings → Marketplace → Add from link** (top right; this needs a GitHub account connected)
2. Add `https://github.com/juju35/ha-second-home` — Type: **Integration**
3. Open **Second Home** and click **Install**, then restart Home Assistant
<!-- ha-marketplace:exclude-end -->

Then **Settings → Devices & services → Add integration → Second Home**: choose the floors or the areas of your second home (none: everything is), and its entry appears in the sidebar. The integration serves the panel itself; nothing to add under `/local/community/` or in the dashboard resources.

<!-- ha-marketplace:exclude-start -->
### Manual

1. Download `second_home.zip` from the [latest release](https://github.com/juju35/ha-second-home/releases/latest)
2. Extract it to `/config/custom_components/second_home/`
3. Restart Home Assistant and add the **Second Home** integration
<!-- ha-marketplace:exclude-end -->

## Configuration

Nothing to write: each role is found from the domains, the device classes and the names, in any of the 22 languages of the panel. Give your devices an area, and your areas a floor; a floor below zero is drawn under the ground (chalet, seaside and country), a terrace or a garden is not a room.

To choose the entities yourself, open **Settings → Devices & services → Second Home → Configure**: the house, the stays and the people, the water and the temperatures, the security, the network and the energy. A field left empty keeps what the panel finds. The calendars, the zone and any entity without an area (often the weather, the internet or the mains) are only there when you pick them.

A `switch` is taken for the water main when its name says water and main, valve or tap (*Water main*, *Vanne eau*, *Haupthahn*); check it in the Settings tab before you switch its automation on.

The panel's **Settings** tab, for administrators:

| Setting | Default | What it does |
|---|---|---|
| Name, look of the house | Second home, chalet | The title of the panel and its drawing |
| Rooms | from the areas | The type of each room, shown or hidden; a hidden room is only left out of the drawing, it is still heated and watched. At most four are drawn on a level, the others are behind a *+3* |
| Keep the rooms at | 8 °C | The temperature set when you leave |
| Frost alert under | 5 °C | The threshold of the alert, at least 1 °C below the temperature kept |
| Humidity alert above | 75 % | The threshold of the damp rooms |
| Close it after | 30 min | How long after you leave the water main closes |
| Warm to | 19.5 °C | The temperature of the preheating |
| Turn it on before by | 5 h | How early the hot water is turned on |
| The five switches | off | What the integration [does by itself](#what-it-can-do-by-itself) |
| Alerts on these phones | none | The phones with the Home Assistant app |
| Pictures | follows the theme | Always day, or always night |
| Count in the sidebar | on | The number of things to see to, red with an alert |
| Administrators only | off | Hides the panel from the other users |

### Sensors

| Entity | What it says |
|---|---|
| `sensor.second_home_attention` | How many things there are to see to; `alerts` counts the urgent ones, `tasks` lists them |
| `sensor.second_home_mode` | `empty`, `arriving` or `occupied` |
| `sensor.second_home_next_stay` | When the next stay starts |
| `sensor.second_home_preheating_start` | When the heating has to start for it |

Their names do not follow the name you give to the house.

```yaml
automation:
  - alias: "Pull the shutters down in the empty house"
    triggers:
      - trigger: state
        entity_id: sensor.second_home_mode
        to: "empty"
    actions:
      - action: cover.close_cover
        target:
          floor_id: ground_floor
```

## Screenshots

The panel of the sidebar, at `/second-home`.

| Light | Dark |
|---|---|
| <img src="https://raw.githubusercontent.com/juju35/ha-second-home/main/screenshots/panel-overview.png" alt="Overview tab" width="400"> | <img src="https://raw.githubusercontent.com/juju35/ha-second-home/main/screenshots/panel-overview-dark.png" alt="Overview tab, dark" width="400"> |
| <img src="https://raw.githubusercontent.com/juju35/ha-second-home/main/screenshots/panel-stay.png" alt="Overview tab during a stay" width="400"> | <img src="https://raw.githubusercontent.com/juju35/ha-second-home/main/screenshots/panel-stay-dark.png" alt="Overview tab during a stay, dark" width="400"> |
| <img src="https://raw.githubusercontent.com/juju35/ha-second-home/main/screenshots/panel-alerts.png" alt="Overview tab with alerts" width="400"> | <img src="https://raw.githubusercontent.com/juju35/ha-second-home/main/screenshots/panel-alerts-dark.png" alt="Overview tab with alerts, dark" width="400"> |
| <img src="https://raw.githubusercontent.com/juju35/ha-second-home/main/screenshots/panel-arrival.png" alt="Arrival tab" width="400"> | <img src="https://raw.githubusercontent.com/juju35/ha-second-home/main/screenshots/panel-arrival-dark.png" alt="Arrival tab, dark" width="400"> |
| <img src="https://raw.githubusercontent.com/juju35/ha-second-home/main/screenshots/panel-rooms.png" alt="Rooms tab" width="400"> | <img src="https://raw.githubusercontent.com/juju35/ha-second-home/main/screenshots/panel-rooms-dark.png" alt="Rooms tab, dark" width="400"> |
| <img src="https://raw.githubusercontent.com/juju35/ha-second-home/main/screenshots/panel-events.png" alt="Events tab" width="400"> | <img src="https://raw.githubusercontent.com/juju35/ha-second-home/main/screenshots/panel-events-dark.png" alt="Events tab, dark" width="400"> |
| <img src="https://raw.githubusercontent.com/juju35/ha-second-home/main/screenshots/panel-visits.png" alt="Visits tab" width="400"> | <img src="https://raw.githubusercontent.com/juju35/ha-second-home/main/screenshots/panel-visits-dark.png" alt="Visits tab, dark" width="400"> |
| <img src="https://raw.githubusercontent.com/juju35/ha-second-home/main/screenshots/panel-settings.png" alt="Settings tab" width="400"> | <img src="https://raw.githubusercontent.com/juju35/ha-second-home/main/screenshots/panel-settings-dark.png" alt="Settings tab, dark" width="400"> |
| <img src="https://raw.githubusercontent.com/juju35/ha-second-home/main/screenshots/panel-phone.png" alt="Overview tab on a phone" width="240"> | <img src="https://raw.githubusercontent.com/juju35/ha-second-home/main/screenshots/panel-phone-dark.png" alt="Overview tab on a phone, dark" width="240"> |

## How it works

The integration reads the floor, area, device and entity registries, gives the entities of the second home their room or their role, and hands the panel this inventory over a WebSocket command; it is made again when a registry or an option changes. It follows the plan and the alerts when one of these entities changes and every minute, reads the calendars every 15 minutes, and keeps in Home Assistant's storage what must survive a restart: whether the house is empty, the stays, the last 300 events, the steps already done, to undo them if the stay is off, and how fast the house warms.

The panel reads the states in the browser, asks the recorder for the daily lows and the meters, and acts through the services of the other integrations, with the permissions of the user. A user who may not control these entities can look, but not leave, arrive, start the heating or change a stay. Unlocking the door, disarming, opening the water, heating every room and leaving ask for a second press.

To debug:

```yaml
logger:
  logs:
    custom_components.second_home: debug
```

## Development

```bash
npm ci
npm run build          # assembles src/ into custom_components/second_home/frontend/
npm test               # node --test test/*.test.mjs
npm run screenshots    # renders screenshots/ with the mock data of scripts/mock-states.mjs
pip install -r requirements_test.txt && pytest
```

The panel is made of ES modules in `src/second-home-panel/` (the drawings in `art-*.js`), the sidebar's badge in `src/second-home-badge/`; both are assembled at build time and not committed. The Screenshots workflow renders the captures on the pull requests.

### Releasing

1. Set the version in `custom_components/second_home/manifest.json`, `custom_components/second_home/const.py`, `src/second-home-panel/core.js` (`SECOND_HOME_VERSION`), `package.json` and `package-lock.json`, and add its section to `CHANGELOG.md`
2. Merge the `feat` or `fix` pull request: the Release workflow builds `second_home.zip`, tags and publishes it

## Translations

The panel, its options and its notifications follow the language of Home Assistant.

| Language | Code |
|---|---|
| Français | `fr` |
| English | `en` |
| Deutsch | `de` |
| Español | `es` |
| Српски | `sr` |
| Srpski (latinica) | `sr-Latn` |
| Italiano | `it` |
| Nederlands | `nl` |
| Português (Portugal) | `pt` |
| Polski | `pl` |
| Română | `ro` |
| Dansk | `da` |
| Svenska | `sv` |
| Български | `bg` |
| Русский | `ru` |
| Українська | `uk` |
| Magyar | `hu` |
| Slovenčina | `sk` |
| Čeština | `cs` |
| Slovenščina | `sl` |
| Latviešu | `lv` |
| Ελληνικά | `el` |

Regional variants fall back to the base language (`it-IT` → `it`, `nl-BE` → `nl`); Brazilian Portuguese (`pt-BR`) uses the European Portuguese translation.

Contributions for additional languages are welcome!

## License

[MIT](https://github.com/juju35/ha-second-home/blob/main/LICENSE)

## Support

If you find this project useful, you can support its development:

<a href="https://buymeacoffee.com/julienstep9"><img src="https://cdn.buymeacoffee.com/buttons/v2/default-yellow.png" alt="Buy Me a Coffee" height="50"></a>
