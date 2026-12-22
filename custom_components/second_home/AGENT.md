# Second Home, for agents

- `discovery.py`: registries and states → `{"levels": [{"id", "name", "under", "rooms"}], "roles", "main", "people", "way"}`. Words without accents (`norm`), whole words or `word*`. An option `role__<role>` overrides a role.
- `rules.py`: plain functions. `plan()` → the steps before a stay; `evaluate()` → tasks `{"key", "kind", "level", …values}`, alerts first. No text.
- `manager.py`: the mode (`empty`, `arriving`, `occupied`), the stays, the events, the steps done once, what is done to the house (`_async_<step>`), the stored data, the notifications.
- `panel.py`: `second_home/inventory`, `act`, `save_stay`, `remove_stay`, `update_settings` (administrators).
- Everything done by itself is behind a setting of `AUTOS`, off by default: keep it so.
- A new task kind needs `task_<kind>` in `HM_EN` and in every `frontend/i18n/*.json`, and its icon in `HM_TASK` (`tabs.js`); a new event kind needs `ev_<kind>` and `HM_EVENT` (`model.js`); a new step needs `step_<kind>`.
- A new option needs its label in `translations/*.json` (`tests/test_translations.py`).
