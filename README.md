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

<p align="center">💛 <b>Free and open source.</b> Support my work with a coffee or a <a href="https://github.com/juju35/ha-second-home">star on GitHub ⭐</a><br>
<a href="https://buymeacoffee.com/julienstep9"><img src="https://cdn.buymeacoffee.com/buttons/v2/default-yellow.png" alt="Buy Me a Coffee" height="36"></a></p>

<p align="center">
  <a href="https://github.com/nielsfaber/alarmo"><img src="https://raw.githubusercontent.com/juju35/ha-second-home/main/images/alarmo.png" alt="Alarmo" height="48"></a>&nbsp;&nbsp;
  <a href="https://www.verisure.com"><img src="https://raw.githubusercontent.com/juju35/ha-second-home/main/images/verisure.png" alt="Verisure" height="48"></a>&nbsp;&nbsp;
  <a href="https://ring.com"><img src="https://raw.githubusercontent.com/juju35/ha-second-home/main/images/ring.png" alt="Ring" height="48"></a>&nbsp;&nbsp;
  <a href="https://nuki.io"><img src="https://raw.githubusercontent.com/juju35/ha-second-home/main/images/nuki.png" alt="Nuki" height="48"></a>&nbsp;&nbsp;
  <a href="https://yalehome.com"><img src="https://raw.githubusercontent.com/juju35/ha-second-home/main/images/yale.png" alt="Yale" height="48"></a>&nbsp;&nbsp;
  <a href="https://csa-iot.org/all-solutions/matter/"><img src="https://raw.githubusercontent.com/juju35/ha-second-home/main/images/matter.png" alt="Matter" height="48"></a>&nbsp;&nbsp;
  <a href="https://www.z-wave.com"><img src="https://raw.githubusercontent.com/juju35/ha-second-home/main/images/zwave_js.png" alt="Z-Wave" height="48"></a>&nbsp;&nbsp;
  <a href="https://reolink.com"><img src="https://raw.githubusercontent.com/juju35/ha-second-home/main/images/reolink.png" alt="Reolink" height="48"></a>&nbsp;&nbsp;
  <a href="https://www.tapo.com"><img src="https://raw.githubusercontent.com/juju35/ha-second-home/main/images/tapo.png" alt="Tapo" height="48"></a>&nbsp;&nbsp;
  <a href="https://ui.com/camera-security"><img src="https://raw.githubusercontent.com/juju35/ha-second-home/main/images/unifiprotect.png" alt="UniFi Protect" height="48"></a>&nbsp;&nbsp;
  <a href="https://frigate.video"><img src="https://raw.githubusercontent.com/juju35/ha-second-home/main/images/frigate.png" alt="Frigate" height="48"></a>&nbsp;&nbsp;
  <a href="https://www.netatmo.com"><img src="https://raw.githubusercontent.com/juju35/ha-second-home/main/images/netatmo.png" alt="Netatmo" height="48"></a>&nbsp;&nbsp;
  <a href="https://www.tado.com"><img src="https://raw.githubusercontent.com/juju35/ha-second-home/main/images/tado.png" alt="tado°" height="48"></a>&nbsp;&nbsp;
  <a href="https://www.viessmann.com"><img src="https://raw.githubusercontent.com/juju35/ha-second-home/main/images/vicare.png" alt="Viessmann ViCare" height="48"></a>&nbsp;&nbsp;
  <a href="https://www.somfy.com"><img src="https://raw.githubusercontent.com/juju35/ha-second-home/main/images/overkiz.png" alt="Overkiz" height="48"></a>&nbsp;&nbsp;
  <a href="https://www.shelly.com"><img src="https://raw.githubusercontent.com/juju35/ha-second-home/main/images/shelly.png" alt="Shelly" height="48"></a>&nbsp;&nbsp;
  <a href="https://esphome.io"><img src="https://raw.githubusercontent.com/juju35/ha-second-home/main/images/esphome.png" alt="ESPHome" height="48"></a>&nbsp;&nbsp;
  <a href="https://www.home-assistant.io/integrations/zha/"><img src="https://raw.githubusercontent.com/juju35/ha-second-home/main/images/zha.png" alt="ZHA" height="48"></a>&nbsp;&nbsp;
  <a href="https://www.zigbee2mqtt.io"><img src="https://raw.githubusercontent.com/juju35/ha-second-home/main/images/zigbee2mqtt.png" alt="Zigbee2MQTT" height="48"></a>&nbsp;&nbsp;
  <a href="https://meteofrance.com"><img src="https://raw.githubusercontent.com/juju35/ha-second-home/main/images/meteo_france.png" alt="Météo-France" height="48"></a>&nbsp;&nbsp;
  <a href="https://openweathermap.org"><img src="https://raw.githubusercontent.com/juju35/ha-second-home/main/images/openweathermap.png" alt="OpenWeatherMap" height="48"></a>
</p>

Home Assistant integration that adds a panel for your **second home** to the sidebar: the house cut open, room by room, with its temperatures, its alarm, its water main, the outages and the visits while nobody is there, and what gets ready before you come: the preheating, the hot water, the water main and the lights. It reads the entities you already have and needs no account of its own.

[![Open your Home Assistant instance and open a repository inside the Marketplace.](https://my.home-assistant.io/badges/hacs_repository.svg)](https://my.home-assistant.io/redirect/marketplace_repository/?owner=juju35&repository=ha-second-home&category=integration)

| Overview | Overview, dark |
| --- | --- |
| <img src="https://raw.githubusercontent.com/juju35/ha-second-home/main/screenshots/panel-overview.png" alt="Overview tab" width="400"> | <img src="https://raw.githubusercontent.com/juju35/ha-second-home/main/screenshots/panel-overview-dark.png" alt="Overview tab, dark" width="400"> |

## Features

### Illustrated top bar and sidebar

- **The top bar** draws the house of your choice, by day or by night with the theme, with whether someone is there; it folds into a compact bar while scrolling and on a phone
- **The sidebar** carries the number of things to see to on every page of Home Assistant, in red with an alert
- 22 languages, light and dark themes, phone and desktop

### Overview

- **The house, cut open**: a floor of Home Assistant gives a level, an area gives a room, and the room's name, else its icon, gives its picture, among 28. Each room shows its temperature, its radiator, its shutters, an open window or a leak. When someone lives there, the shutters open and the lamps are lit. Seven looks: juju35 house, country, chalet, seaside, modern, apartment and mobile home; by night with a dark theme. An attic is drawn under the roof in the juju35 house, the country house and the chalet, and as a room over every floor in the others, whatever its floor.
- **Security**: the alarm, the front door, the smoke and leak detectors, and the cameras. The first one is large and **live** (*both* with two cameras), the others are still pictures taken again every 10 seconds; the one that sees something move comes first, unless you are watching the large one closely, and a tap on a small one makes it large
- **The large camera** works as on [ha-camera](https://github.com/juju35/ha-camera): it plays in its light stream, for a slow link to the house, and stops with the page hidden or once scrolled out of the screen. A tap opens **fullscreen**, in HD; two fingers (or a trackpad pinch) or a double tap **zoom in** up to 5×, and the zoom level goes back to the whole picture. Its **arrows**, **preset positions** and **optical zoom** (a slider when the camera tells its level), its light, its tracking, its siren (which asks first), its sound and picture in picture show when the camera has them (a Reolink camera's are found whatever the language of its entity ids). A camera made private, or asleep on its battery, is not said offline before you leave
- **What a Reolink camera sees and needs**, on the large one: what was detected (someone at the door, a person, a vehicle, an animal, a package, a line crossed…), a battery that is low (20 % or less) or charging, a weak Wi-Fi; *Asleep*, not *Unavailable*, over a battery camera at rest
- **Reolink controls** on the large one: manual recording, the patrol, the guard position in the middle of the pan & tilt pad, a doorbell's **quick replies**; before the siren, **Warn first** plays the camera's shorter warning. In fullscreen, a **settings** button opens the day and night mode, the floodlight's mode, the automatic reply and the doorbell's chime; with *both* cameras large, a swipe or the left and right arrow keys go from one to the other
- **Hold to talk**: a microphone button speaks through the camera while it is held, and is red once the camera hears you; its sound comes on for the answer. It is Home Assistant's own two-way audio, still a preview there: the button shows only for a camera whose integration supports it (Tapo Cameras, Reolink, Ring), played over WebRTC, when Home Assistant is opened over **HTTPS**
- **Dual lens cameras** (Tapo C840, Reolink), found by themselves: one lens is large and live, the other a small **still picture** over it, so that the camera plays **one stream**. Tap it to swap the lenses; its − button folds it into a button that brings it back (held, it swaps the lenses at once). This browser remembers your choice
- [Frigate](https://github.com/blakeblackshear/frigate-hass-integration) cameras play Frigate's sub-stream, straight from Frigate through its integration, and take the arrows, the zoom and the microphone of their native camera. A camera read by Frigate is listed once, with the recordings of its native camera, which plays in its place with *Frigate unavailable* on it while Frigate is down
- **Recordings** of the cameras, in a card under the security, folded until you open it: the day, its 24 hours with a block per recording (a tap plays that moment), and the recordings side by side; play / pause, position, speed, zoom, sound, a picture of the moment, download, fullscreen, **Live** (back to the camera, large) and favourites kept with your Home Assistant user. Found by themselves with [Tapo Cameras](https://github.com/juju35/ha-tapo) and an SD card in the camera (played while they are copied from it, with ha-tapo 1.8.0 or newer), and with Reolink (SD card, Home Hub or NVR; streamed, in SD until you ask for HD, with a filter by what was detected and how full the storage is, without download), else from the folder you give in the settings. The buttons beside play go to the previous and the next recording, one that follows within 5 seconds plays by itself; keys: Space to play, ← and → for 10 seconds, M for the sound, F for fullscreen
- **All cameras** in that card, with two cameras or more: a picture per camera at the same moment, one clock, one play button and a line per camera over the day; only the cameras that filmed then play, muted until asked, and a moment nobody filmed is skipped. A tap on a picture opens that camera alone at that moment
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

| For | Entities | Integrations, among others |
|---|---|---|
| Rooms | Temperature and humidity [`sensor`](https://www.home-assistant.io/integrations/sensor/), [`climate`](https://www.home-assistant.io/integrations/climate/), [`cover`](https://www.home-assistant.io/integrations/cover/), [`light`](https://www.home-assistant.io/integrations/light/), window [`binary_sensor`](https://www.home-assistant.io/integrations/binary_sensor/) | <img src="https://raw.githubusercontent.com/juju35/ha-second-home/main/images/tado.png" alt="" width="16"> [tado°](https://www.home-assistant.io/integrations/tado/), <img src="https://raw.githubusercontent.com/juju35/ha-second-home/main/images/netatmo.png" alt="" width="16"> [Netatmo](https://www.home-assistant.io/integrations/netatmo/), <img src="https://raw.githubusercontent.com/juju35/ha-second-home/main/images/vicare.png" alt="" width="16"> [Viessmann ViCare](https://www.home-assistant.io/integrations/vicare/), <img src="https://raw.githubusercontent.com/juju35/ha-second-home/main/images/overkiz.png" alt="" width="16"> [Overkiz](https://www.home-assistant.io/integrations/overkiz/), <img src="https://raw.githubusercontent.com/juju35/ha-second-home/main/images/shelly.png" alt="" width="16"> [Shelly](https://www.home-assistant.io/integrations/shelly/), <img src="https://raw.githubusercontent.com/juju35/ha-second-home/main/images/zha.png" alt="" width="16"> [ZHA](https://www.home-assistant.io/integrations/zha/), <img src="https://raw.githubusercontent.com/juju35/ha-second-home/main/images/zigbee2mqtt.png" alt="" width="16"> [Zigbee2MQTT](https://www.zigbee2mqtt.io), <img src="https://raw.githubusercontent.com/juju35/ha-second-home/main/images/esphome.png" alt="" width="16"> [ESPHome](https://www.home-assistant.io/integrations/esphome/) |
| Security | [`alarm_control_panel`](https://www.home-assistant.io/integrations/alarm_control_panel/), [`lock`](https://www.home-assistant.io/integrations/lock/), [`camera`](https://www.home-assistant.io/integrations/camera/), door, motion, smoke, gas and moisture `binary_sensor` | Alarm: <img src="https://raw.githubusercontent.com/juju35/ha-second-home/main/images/alarmo.png" alt="" width="16"> [Alarmo](https://github.com/nielsfaber/alarmo), <img src="https://raw.githubusercontent.com/juju35/ha-second-home/main/images/verisure.png" alt="" width="16"> [Verisure](https://www.home-assistant.io/integrations/verisure/), <img src="https://raw.githubusercontent.com/juju35/ha-second-home/main/images/ring.png" alt="" width="16"> [Ring](https://www.home-assistant.io/integrations/ring/). Locks: <img src="https://raw.githubusercontent.com/juju35/ha-second-home/main/images/nuki.png" alt="" width="16"> [Nuki](https://www.home-assistant.io/integrations/nuki/), <img src="https://raw.githubusercontent.com/juju35/ha-second-home/main/images/yale.png" alt="" width="16"> [Yale](https://www.home-assistant.io/integrations/yale/), <img src="https://raw.githubusercontent.com/juju35/ha-second-home/main/images/matter.png" alt="" width="16"> [Matter](https://www.home-assistant.io/integrations/matter/), <img src="https://raw.githubusercontent.com/juju35/ha-second-home/main/images/zwave_js.png" alt="" width="16"> [Z-Wave](https://www.home-assistant.io/integrations/zwave_js/). Cameras: <img src="https://raw.githubusercontent.com/juju35/ha-second-home/main/images/reolink.png" alt="" width="16"> [Reolink](https://www.home-assistant.io/integrations/reolink/), <img src="https://raw.githubusercontent.com/juju35/ha-tapo/main/custom_components/tapo_cameras/brand/icon.png" alt="" width="16"> [Tapo](https://github.com/juju35/ha-tapo), <img src="https://raw.githubusercontent.com/juju35/ha-second-home/main/images/unifiprotect.png" alt="" width="16"> [UniFi Protect](https://www.home-assistant.io/integrations/unifiprotect/), <img src="https://raw.githubusercontent.com/juju35/ha-second-home/main/images/frigate.png" alt="" width="16"> [Frigate](https://github.com/blakeblackshear/frigate-hass-integration) |
| Water | [`valve`](https://www.home-assistant.io/integrations/valve/) or `switch` of the water main, [`water_heater`](https://www.home-assistant.io/integrations/water_heater/) or `switch` of the hot water, water meter | <img src="https://raw.githubusercontent.com/juju35/ha-second-home/main/images/shelly.png" alt="" width="16"> [Shelly](https://www.home-assistant.io/integrations/shelly/), <img src="https://raw.githubusercontent.com/juju35/ha-second-home/main/images/zwave_js.png" alt="" width="16"> [Z-Wave](https://www.home-assistant.io/integrations/zwave_js/), <img src="https://raw.githubusercontent.com/juju35/ha-second-home/main/images/zigbee2mqtt.png" alt="" width="16"> [Zigbee2MQTT](https://www.zigbee2mqtt.io), <img src="https://raw.githubusercontent.com/juju35/ha-second-home/main/images/vicare.png" alt="" width="16"> [Viessmann ViCare](https://www.home-assistant.io/integrations/vicare/) |
| Network and energy | Connectivity `binary_sensor` of the internet ([Ping](https://www.home-assistant.io/integrations/ping/), a router…), power `binary_sensor` of the mains, power and energy `sensor` | [Ping](https://www.home-assistant.io/integrations/ping/), <img src="https://raw.githubusercontent.com/juju35/ha-second-home/main/images/shelly.png" alt="" width="16"> [Shelly](https://www.home-assistant.io/integrations/shelly/), <img src="https://raw.githubusercontent.com/juju35/ha-second-home/main/images/zha.png" alt="" width="16"> [ZHA](https://www.home-assistant.io/integrations/zha/) |
| Supplies | `sensor` in % of the pellets, the gas or the heating oil | <img src="https://raw.githubusercontent.com/juju35/ha-second-home/main/images/esphome.png" alt="" width="16"> [ESPHome](https://www.home-assistant.io/integrations/esphome/) |
| Stays | [`calendar`](https://www.home-assistant.io/integrations/calendar/), one for the stays, one for the visits | [Local Calendar](https://www.home-assistant.io/integrations/local_calendar/), [Google Calendar](https://www.home-assistant.io/integrations/google/), [CalDAV](https://www.home-assistant.io/integrations/caldav/) |
| Weather | [`weather`](https://www.home-assistant.io/integrations/weather/) entity with daily forecasts | <img src="https://raw.githubusercontent.com/juju35/ha-second-home/main/images/meteo_france.png" alt="" width="16"> [Météo-France](https://www.home-assistant.io/integrations/meteo_france/), <img src="https://raw.githubusercontent.com/juju35/ha-second-home/main/images/openweathermap.png" alt="" width="16"> [OpenWeatherMap](https://www.home-assistant.io/integrations/openweathermap/) |

The devices of the second home must be in the same Home Assistant as the panel. If the house has a Home Assistant of its own, install the integration there.

## Prerequisites

- Home Assistant 2026.11 or later
- The devices of the second home in this Home Assistant, each in an area
- The [recorder](https://www.home-assistant.io/integrations/recorder/) (on by default), for the lowest temperatures and the energy used
- The [Home Assistant app](https://companion.home-assistant.io/) on the phones to notify

<!-- ha-marketplace:exclude-start -->
## Installation

### Via the Marketplace (recommended)

Click the button below to add the repository directly:

[![Add to the Marketplace](https://my.home-assistant.io/badges/hacs_repository.svg)](https://my.home-assistant.io/redirect/marketplace_repository/?owner=juju35&repository=ha-second-home&category=integration)

Then click **Install** and restart Home Assistant.

Or manually:

1. Open **Settings → Marketplace → Add from link** (top right; this needs a GitHub account connected)
2. Add `https://github.com/juju35/ha-second-home` — Type: **Integration**
3. Open **Second Home** and click **Install**
4. Restart Home Assistant

### Manual

1. Download `second_home.zip` from the [latest release](https://github.com/juju35/ha-second-home/releases/latest)
2. Extract it to `/config/custom_components/second_home/`
3. Restart Home Assistant
<!-- ha-marketplace:exclude-end -->

## Configuration

[![Add integration](https://my.home-assistant.io/badges/config_flow_start.svg)](https://my.home-assistant.io/redirect/config_flow_start/?domain=second_home)

**Settings → Devices & services → Add integration → Second Home**: the **Second home** entry appears in the sidebar. The integration serves the panel itself; nothing to add under `/local/community/` or in the dashboard resources.

The form asks four things, all of them kept under **Configure**:

| Field | What it does |
|---|---|
| Name | The title of the panel |
| Look of the house | juju35 house, country, chalet, seaside, modern, apartment (without the floors of the neighbours when the whole building does not fit in the height of the window) or mobile home |
| Floors, areas of the second home | What belongs to it, when this Home Assistant also runs your main home; left empty, everything does |

Nothing to write: each role is found from the domains, the device classes and the names, in any of the 22 languages of the panel. Give your devices an area, and your areas a floor; a floor below zero is drawn under the ground (juju35 house, country, chalet and seaside), a terrace or a garden is not a room.

### Entities by hand

To choose the entities yourself, open **Settings → Devices & services → Second Home → Configure**. A field left empty keeps what the panel finds. The calendars, the zone and any entity without an area (often the weather, the internet or the mains) are only there when you pick them.

| Step | What it sets |
|---|---|
| The house | Its name, its look, its floors and its areas |
| Stays and people | The calendar of the stays, the one of the visits (cleaner, neighbour…), the zone of the second home, the switches of the access codes |
| Water and temperatures | Outdoor temperature, weather, water main, water heater, hot water and fridge temperatures, supplies (pellets, gas, oil) |
| Security | Alarm, front door lock and sensor, cameras, leak sensors, smoke detectors, the lights that light the way |
| Network and energy | Internet connection, mains power, power, energy, water meter, batteries |

A `switch` is taken for the water main when its name says water and main, valve or tap (*Water main*, *Vanne eau*, *Haupthahn*); check it in the Settings tab before you switch its automation on.

### Settings

The panel's **Settings** tab, for administrators:

| Setting | Default | What it does |
|---|---|---|
| Name, look of the house | Second home, juju35 house | The title of the panel and its drawing |
| Rooms and illustrations | from the areas | What each room is drawn as: told by its name or its icon, or picked among the 29 pictures (for this panel only); where it is: inside, in the basement (a cellar on no floor is by itself) or outside, under the house (a garden, a pool or a terrace is by itself), among the places such a room can have; its place on its floor, by dragging its handle or with the arrows; shown or hidden; a hidden room is only left out of the drawing, it is still heated and watched. At most four are drawn on a level, the others are behind a *+3* |
| Keep the rooms at | 8 °C | The temperature set when you leave |
| Frost alert under | 5 °C | The threshold of the alert, at least 1 °C below the temperature kept |
| Humidity alert above | 75 % | The threshold of the damp rooms |
| Close it after | 30 min | How long after you leave the water main closes |
| Warm to | 19.5 °C | The temperature of the preheating |
| Turn it on before by | 5 h | How early the hot water is turned on |
| The five switches | off | What the integration [does by itself](#what-it-can-do-by-itself) |
| Alerts on these phones | none | The phones with the Home Assistant app |
| Pictures | follows the theme | Always day, or always night |
| Names on the cameras | shown | Shown, gone after 5 s until the cameras are touched again (with the buttons of the large one), or hidden; a motion stays shown |
| Frigate: player | Automatic | With Frigate cameras, what plays them. Automatic: Frigate's sub-stream on the card, light for a slow link, and Home Assistant's player in fullscreen. Frigate (go2rtc): always Frigate. Home Assistant: always its own player |
| Frigate: SD stream | `{camera}_sub` | The sub-stream in Frigate's go2rtc configuration, `{camera}` being the name of the camera in Frigate. Emptied, it goes back to the default |
| Recordings folder | none | One per camera, but for the ones of Tapo Cameras and Reolink: where its recordings are in Home Assistant's media (`/media/entrance`, or a `media-source://…` address). A folder per day (`2026-12-23`), files named after their start, and their end when they say it (`10-15-00_10-16-02.mp4`); a picture with the same start is the thumbnail |
| Recordings for administrators only | off | The other users don't have the recordings in the panel. It hides them, it is not an access right: Home Assistant's media browser still lists them for every user, unless the option of the same name is on for the camera in Tapo Cameras (ha-tapo, 1.6.2 or newer) |
| Count in the sidebar | on | The number of things to see to, red with an alert |
| Administrators only | off | Hides the panel from the other users, and refuses them its data. The sensors stay readable, like any entity |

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

### Diagnostics

To report a problem, download the diagnostics from **Settings → Devices & services → Second Home → ⋮ → Download diagnostics** and attach them to the issue. They hold the entities found, the settings, the plan and the things to see to, but no name of a phone, a person or a visitor.

## Screenshots

The panel of the sidebar, at `/second-home`.

| Light | Dark |
|---|---|
| <img src="https://raw.githubusercontent.com/juju35/ha-second-home/main/screenshots/panel-overview.png" alt="Overview tab" width="400"> | <img src="https://raw.githubusercontent.com/juju35/ha-second-home/main/screenshots/panel-overview-dark.png" alt="Overview tab, dark" width="400"> |
| <img src="https://raw.githubusercontent.com/juju35/ha-second-home/main/screenshots/panel-stay.png" alt="Overview tab during a stay" width="400"> | <img src="https://raw.githubusercontent.com/juju35/ha-second-home/main/screenshots/panel-stay-dark.png" alt="Overview tab during a stay, dark" width="400"> |
| <img src="https://raw.githubusercontent.com/juju35/ha-second-home/main/screenshots/panel-cameras.png" alt="The large camera, live, with its second lens over it" width="400"> | <img src="https://raw.githubusercontent.com/juju35/ha-second-home/main/screenshots/panel-cameras-dark.png" alt="The large camera, live, with its second lens over it, dark" width="400"> |
| <img src="https://raw.githubusercontent.com/juju35/ha-second-home/main/screenshots/panel-cameras-move.png" alt="The arrows, the preset positions and the optical zoom of the camera" width="400"> | <img src="https://raw.githubusercontent.com/juju35/ha-second-home/main/screenshots/panel-cameras-move-dark.png" alt="The arrows, the preset positions and the optical zoom of the camera, dark" width="400"> |
| <img src="https://raw.githubusercontent.com/juju35/ha-second-home/main/screenshots/panel-recordings.png" alt="The recordings of a camera on a timeline" width="300"> | <img src="https://raw.githubusercontent.com/juju35/ha-second-home/main/screenshots/panel-recordings-dark.png" alt="The recordings of a camera on a timeline, dark" width="300"> |
| <img src="https://raw.githubusercontent.com/juju35/ha-second-home/main/screenshots/panel-recordings-all.png" alt="The recordings of every camera at the same moment, a line per camera" width="300"> | <img src="https://raw.githubusercontent.com/juju35/ha-second-home/main/screenshots/panel-recordings-all-dark.png" alt="The recordings of every camera at the same moment, a line per camera, dark" width="300"> |
| <img src="https://raw.githubusercontent.com/juju35/ha-second-home/main/screenshots/panel-alerts.png" alt="Overview tab with alerts" width="400"> | <img src="https://raw.githubusercontent.com/juju35/ha-second-home/main/screenshots/panel-alerts-dark.png" alt="Overview tab with alerts, dark" width="400"> |
| <img src="https://raw.githubusercontent.com/juju35/ha-second-home/main/screenshots/panel-arrival.png" alt="Arrival tab" width="400"> | <img src="https://raw.githubusercontent.com/juju35/ha-second-home/main/screenshots/panel-arrival-dark.png" alt="Arrival tab, dark" width="400"> |
| <img src="https://raw.githubusercontent.com/juju35/ha-second-home/main/screenshots/panel-rooms.png" alt="Rooms tab" width="400"> | <img src="https://raw.githubusercontent.com/juju35/ha-second-home/main/screenshots/panel-rooms-dark.png" alt="Rooms tab, dark" width="400"> |
| <img src="https://raw.githubusercontent.com/juju35/ha-second-home/main/screenshots/panel-events.png" alt="Events tab" width="400"> | <img src="https://raw.githubusercontent.com/juju35/ha-second-home/main/screenshots/panel-events-dark.png" alt="Events tab, dark" width="400"> |
| <img src="https://raw.githubusercontent.com/juju35/ha-second-home/main/screenshots/panel-visits.png" alt="Visits tab" width="400"> | <img src="https://raw.githubusercontent.com/juju35/ha-second-home/main/screenshots/panel-visits-dark.png" alt="Visits tab, dark" width="400"> |
| <img src="https://raw.githubusercontent.com/juju35/ha-second-home/main/screenshots/panel-settings.png" alt="Settings tab" width="400"> | <img src="https://raw.githubusercontent.com/juju35/ha-second-home/main/screenshots/panel-settings-dark.png" alt="Settings tab, dark" width="400"> |
| <img src="https://raw.githubusercontent.com/juju35/ha-second-home/main/screenshots/panel-settings-room.png" alt="Picking the picture of a room" width="400"> | <img src="https://raw.githubusercontent.com/juju35/ha-second-home/main/screenshots/panel-settings-room-dark.png" alt="Picking the picture of a room, dark" width="400"> |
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

1. Set the version in `custom_components/second_home/manifest.json`, `custom_components/second_home/const.py`, `src/second-home-panel/core.js` (`SECOND_HOME_VERSION`), `package.json` and `package-lock.json` (`npm install`)
2. Add a `## <version> - <date>` section at the top of [CHANGELOG.md](https://github.com/juju35/ha-second-home/blob/main/CHANGELOG.md)
3. Merge to `main`, then run the **Release** workflow by hand (`gh workflow run release.yml`): it builds `second_home.zip`, creates the tag and the GitHub release with the changelog sections as notes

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
