# Changelog

## 1.13.2 - 2027-01-02

### Performance
- The JavaScript files of the release are minified: they are about a quarter smaller, so dashboards download and read them faster. Nothing else changes.

## 1.13.1 - 2026-12-30

### Fixes
- **Home Assistant's app for the Mac**: the cameras no longer stop at an error (*':fullscreen' is not a valid selector*) as the page opens. Its pages have no fullscreen of their own, and the buttons over the small images had lost their size and their place.

## 1.13.0 - 2026-12-30

### Features
- **Tapo recordings start sooner** (as on ha-camera): with [ha-tapo](https://github.com/juju35/ha-tapo) 1.8.0 or newer, a recording plays while it is copied from the camera, with every camera at once too. A moment not copied yet plays as soon as the copy reaches it. Where that is not possible, it plays once it is whole, as before.

### Fixes
- **Reolink recordings**: one that Home Assistant's player can't play now says so, instead of loading for ever.
- **Recordings, the page no longer goes up** when another day or another camera is chosen.
- **Recordings, a moment past what is copied**: chosen while the recording is still on its way, or with the arrow keys, it plays there, not earlier.
- **Recordings, back on the page** after it was hidden: the video goes on where it was, and stays paused if it was.
- **Recordings, an address that no longer plays** is asked for again at the next try.

### Performance
- **Recordings**: choosing one, or a new one that comes, no longer draws the whole list again: the pictures, the focus and the scroll stay. Nothing is written to the page while nothing changes.

## 1.12.0 - 2026-12-30

### Features
- **Reolink recordings**, found by themselves (SD card, Home Hub, NVR): a filter by what was detected, a mark on each recording, an SD / HD switch and how full the storage is.
- **Reolink cameras**, on the large image: what was detected (visitor, person, vehicle, animal, package, line crossed…), a low or charging battery, a weak Wi-Fi, *Asleep* over a battery camera at rest; buttons for the manual recording, the patrol, the guard position and a doorbell's quick replies; **Warn first** before the siren.
- **Camera settings** in fullscreen, behind one button: day and night mode, floodlight mode, automatic reply, doorbell chime.
- **Fullscreen**, with both cameras large: swipe the image, or press the left and right arrow keys, to go to the other one.
- **Recordings**: previous and next buttons, a recording that follows within 5 seconds plays by itself, the hour under the pointer on the 24 hours, and the keyboard (Space, arrows, M, F).
- **Before leaving**: a battery camera asleep is no longer said offline.
- Contributed by @damien51 (juju35/ha-camera#181, juju35/ha-camera#182, juju35/ha-camera#183): thank you!

### Performance
- What a camera's device offers is looked for once, no longer at every state change of the home.

## 1.11.0 - 2026-12-29

### Features
- **Reolink** cameras: a button for the auto tracking, and a mark on the image when a baby is heard crying, as with Tapo Cameras.

### Fixes
- **Reolink** in any language: the HD and SD streams, the two lenses and the snapshot cameras are told by their translation keys, no longer by the English words of their entity ids.
- **Before leaving**: a camera made private is no longer said offline when it stops answering meanwhile, as Reolink's do.

### Performance
- The panel opens faster the first time after an update, away from home above all: Home Assistant now sends the files of the integration compressed, 200 KB instead of 640 KB
- Dual lens cameras: the cameras of the home are read once, no longer at every state change.
- Optical zoom: the bounds of the slider are written only when they change, no longer at every state change.

## 1.10.0 - 2026-12-29

### Features
- **Overview**: a new picture for a room that is a kitchen, a dining room and a living room in one, with its fridge, its oven and its hob, a table and a sofa. A room named *Open space*, *Pièce de vie*, *Wohnküche* or *Kitchen and living* gets it by itself; for the others, it is in the choice of illustrations.

## 1.9.1 - 2026-12-29

### Fixes
- **Overview**: the apartment building loses the floors of its neighbours as soon as the bottom of the house would be out of the screen, measured on the page and again when the window changes. It went by a fixed height of window, so it stayed whole on screens where it did not fit.

## 1.9.0 - 2026-12-29

### Features
- **The apartment building fits the screen**: on a computer too low for the whole of it, it is drawn without the floors of its neighbours. The rooms keep their size, and the floors are back in a taller window.

## 1.8.0 - 2026-12-27

### Features
The large camera of the **Security** card now is the one of ha-camera (juju35/ha-camera#174):
- **Live by itself**, both of them with two cameras: in its light stream on the card, for a slow link to the house, and in HD in fullscreen. It stops with the page hidden or scrolled away, and the **Live** button is gone. A tap opens **fullscreen**, a double tap zooms in; sound, picture in picture, Home Assistant's dialog.
- **Pan and tilt** with the arrows, the **preset positions** and the **optical zoom** of the camera, its light, its tracking and its siren (which asks first).
- **Hold to talk**: a microphone button speaks through the camera while it is held, for the cameras whose integration has two-way audio, over HTTPS.
- **Dual lens cameras** (Tapo C840, Reolink) count as one: one lens large and live, the other a small still picture over it, that a tap swaps and its − button folds.
- Opened in Home Assistant's dialog, the camera stops behind it: one stream at a time.
- A camera turned off (privacy) leaves the large place to another one.

### Fixes
- The SD stream of a camera is not listed as a camera of its own beside its HD one.
- Near the end of a page, leaving fullscreen no longer scrolls the page up: a camera and the recordings.

## 1.7.1 - 2026-12-27

### Fixes
- **House**: the car of the garage is a new, more detailed green one.
- **Header**: so is the one on the road, its bags still on the roof.

## 1.7.0 - 2026-12-27

### Features
- **Rooms and illustrations**: drag a room by its handle to put it elsewhere on its floor; the arrows are still there.

## 1.6.0 - 2026-12-27

### Features
- **Rooms and illustrations**: **House**, **Basement** or **Outdoors**, chosen on the line of each room. Only the places such a room can have are offered: a living room stays in the house, a garden outside, a garage goes anywhere; a choice made before that is not one of them is ignored. The rooms left out are at the end of the list. A room drawn as a garden, a pool, a terrace or a house front goes outside by itself; a balcony or a conservatory is part of the house. What is outdoors is drawn on the grass under the house, still watched. What is outside by its name, until now in no list, is there too; brought into the house, it is watched as any other room.

### Fixes
- **House**: the car of the garage is drawn anew, with real proportions, wheel arches and its cable plugged in the nose.

## 1.5.2 - 2026-12-27

### Fixes
- **House**: the bedroom has its double bed, with a table and a lamp on each side; it was drawn as a child's room. The child's room gets the bed with the bear, and its shelf of toys and its wardrobe where there is space.

## 1.5.1 - 2026-12-26

### Fixes
- **Live** is said once the stream plays: the button says *Connecting…* before its first frame, and whenever it drops (juju35/ha-camera#127).

## 1.5.0 - 2026-12-26

### Features
- **28 room pictures** in the house of the overview, in place of the former furnished rooms: living room, lounge, home cinema, gym, baby's room, guest room, laundry, workshop, attic… each with its own look by night.
- **juju35 house**, a new look with its attic, now the default one for a new second home. A look picked before stays.
- **Attic**: the area of an attic is drawn under the roof of the juju35 house, the country house and the chalet, with its label and its state, and as a room over every floor in the other houses, whatever its floor in Home Assistant.
- **Rooms and illustrations**, in Settings: how each room was understood, and a window to pick another picture for it, in place of the list of ten types. A type picked before stays.
- **Basement and order**: for each room, whether it is drawn **in the basement**, and its place on its floor with the arrows. A cellar on no floor in Home Assistant is drawn under the ground by itself.
- **Cabin** is now called **Mobile home**.

### Fixes
- A room is told by its name, then by the icon of its area, with more names known in the 22 languages. One that nothing tells is drawn as a living room, no longer as a bedroom, and Settings says so.

## 1.4.1 - 2026-12-26

### Fixes

- **Recordings**: four texts were missing. A folder without recordings said *rec_no_days*, the favourites without any *rec_no_favs*, and the day and the position had no name for screen readers.

## 1.4.0 - 2026-12-26

### Features
- **Live** for the Frigate cameras: a button on the big picture plays the camera there, without a window over the panel. It plays Frigate's sub-stream, light for a slow link to the house, and stops with the same button, with the page hidden or once scrolled out of the screen. Without a picture within 15 seconds, Home Assistant's dialog of the camera opens (juju35/ha-security-panel#39).
- **Player** and **SD stream** of the Frigate cameras, in the settings when there are some: the sub-stream (`{camera}_sub`, or another name), the main stream, or no Live button.
- **A camera read by Frigate is listed once**: the Frigate camera stands for its native one (Tapo…), the only one of its area or the one with its name, and keeps its recordings. Frigate's Birdseye view is left out. The cameras chosen in the options stay as they are.
- **Frigate unavailable**: the picture of the native camera takes its place, with *Frigate unavailable* on it, and its motion sensor counts; without one, the picture's place says it.

## 1.3.4 - 2026-12-26

### Fixes
- **The toilet has its own picture** in the house, no longer the one of a bathroom. **Toilet** is also a type of room to choose in the settings. A bathroom that also has the toilet in its name stays a bathroom.

## 1.3.3 - 2026-12-26

### Fixes
- **The whole house is at night with a dark theme**, for the six types of house: the walls, the roof, the street and the rooms are darkened with the sky, as in the House tab of System Hub. Only the sky and what is behind the house were.

## 1.3.2 - 2026-12-25

### Fixes
- **Country house**: the chimney goes down into the roof, it no longer floats above the slope, and no sky shows between the tiles and the beam.

## 1.3.1 - 2026-12-25

### Fixes
- **Pictures of the cameras**: only the ones on screen are asked for every 10 seconds, and never again while the previous one is on its way, to spare a slow link to the house. One that comes back on screen, by a scroll or with the page, is asked for at once if it is older than that (juju35/ha-security-panel#33).

## 1.3.0 - 2026-12-25

### Features
- **All cameras** in the Recordings card, with two cameras or more that have some: a picture per camera at the same moment, with one clock, one play button and a line per camera over the day. A moment nobody filmed is skipped, and a tap on a picture opens that camera alone at that moment.

### Fixes
- **Safari**: the page stays where it is when the panel is drawn again, after a button for instance, instead of going back to its top.

## 1.2.2 - 2026-12-25

### Features
- Settings, **Recordings for administrators only** (off by default): the other users don't have the recordings of the cameras in the panel.

### Fixes
- **Recordings of Tapo Cameras** (ha-tapo) that could never start in some browsers: the player is given a recording once it is copied from the camera, which takes 25 s or so for 1:40, instead of waiting on a silent address. *Copying from the camera…* says so meanwhile, and a copy cut by a time limit on the way is asked for again.

## 1.2.1 - 2026-12-23

### Fixes
- **Security**: with **Administrators only**, the other users are refused the panel's data and actions too (stays, events, settings). The panel was hidden from them, but a signed-in user could still ask for what it shows.

## 1.2.0 - 2026-12-23

### Features
- Settings, **Names on the cameras**: shown (default), gone after 5 s, or hidden. Gone, they come back as soon as the cameras are touched, by a finger, the mouse or the keyboard. A motion stays shown whatever the choice (juju35/ha-camera#149).
- **Recordings of the cameras on a timeline**, in a card under the security: the 24 hours of the day with a block per recording, a tap playing that moment, and the recordings side by side; previous and next day, play / pause, position, speed, zoom, sound, picture, download, fullscreen, back to live, and favourites kept with the Home Assistant user (juju35/ha-camera#151).
- A **Recordings folder** per camera in the Settings tab; the SD cards of Tapo Cameras (ha-tapo) are found by themselves (juju35/ha-camera#151).

## 1.1.0 - 2026-12-23

### Features
- Cameras: zoom in on the big picture, as on ha-camera. Pinch with two fingers or on a trackpad, or double-tap a point for 2.5×, up to 5×. One finger or the mouse moves the picture (past its top or bottom, the finger scrolls the page), and the zoom level at the top right goes back to the whole picture, as does opening the camera. While one is zoomed in on, the cameras keep their places (juju35/ha-camera#145).
- A single tap still opens the camera's dialog, after a short wait (0.28 s) for a second tap.

## 1.0.0 - 2026-12-22

### Features
- **Second home panel**: the house cut open, room by room, from the floors and the areas of Home Assistant, in six looks (chalet, seaside, country, modern, apartment, cabin).
- **Security, next stay and ready for arrival** on the first tab; the steps before a stay, both homes and the supplies on the second.
- **Rooms, Events and Visits tabs**: the coldest rooms and the humidity, the lows, the outages and the visits since the last stay, a month of stays and the access codes.
- **Before a stay and when you leave**, each switched on by hand: heating, water main, hot water, alarm and lights; the preheating starts early enough from the temperatures and from how fast the house warms. What was done for a stay that is cancelled, skipped or put off is undone.
- **Alerts**: frost, leak, smoke, power cut and failed step, sent once to the phones you pick, and counted on the sidebar item.
- **Sensors** of the mode, the next stay, the start of the preheating and what needs attention.
- **Automatic discovery** from the areas, the device classes and the names, in 22 languages, with the entities you pick in the options over it.
