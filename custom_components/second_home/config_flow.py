"""Config flow: the floors or areas of the second home; the options change them and pick the entities of each role."""

from __future__ import annotations

from typing import Any

import voluptuous as vol
from homeassistant.config_entries import ConfigEntry, ConfigFlow, ConfigFlowResult, OptionsFlow
from homeassistant.core import callback
from homeassistant.helpers.selector import (
    AreaSelector,
    AreaSelectorConfig,
    EntitySelector,
    EntitySelectorConfig,
    FloorSelector,
    FloorSelectorConfig,
    SelectSelector,
    SelectSelectorConfig,
    TextSelector,
)

from .const import CONF_AREAS, CONF_FLOORS, CONF_NAME, CONF_STYLE, DEFAULTS, DOMAIN, STYLES

SENSOR = ["sensor"]
BINARY = ["binary_sensor", "input_boolean"]
SWITCH = ["switch", "input_boolean"]
# The entities of each step: option -> the domains it may be picked from, and whether several may be
STEPS: dict[str, dict[str, tuple[list[str], bool]]] = {
    "stays": {
        "role__calendar": (["calendar"], False),
        "role__visits_calendar": (["calendar"], False),
        "role__zone": (["zone"], False),
        "role__access": (SWITCH, True),
    },
    "climate": {
        "role__outside": (SENSOR, False),
        "role__weather": (["weather"], False),
        "role__water_main": (["valve", *SWITCH], False),
        "role__hot_water": (["water_heater", *SWITCH], False),
        "role__hot_water_temperature": (SENSOR, False),
        "role__fridge": (SENSOR, False),
        "role__supplies": (["sensor", "input_number"], True),
    },
    "security": {
        "role__alarm": (["alarm_control_panel"], False),
        "role__lock": (["lock"], False),
        "role__door": (BINARY, False),
        "role__cameras": (["camera"], True),
        "role__leaks": (BINARY, True),
        "role__smoke": (BINARY, True),
        "role__way": (["light"], True),
    },
    "network": {
        "role__internet": (BINARY, False),
        "role__mains": (BINARY, False),
        "role__power": (SENSOR, False),
        "role__energy": (SENSOR, False),
        "role__water": (SENSOR, False),
        "role__batteries": (SENSOR, True),
    },
}


def _home_schema(options: dict[str, Any]) -> vol.Schema:
    def suggested(key: str) -> dict[str, Any]:
        return {"suggested_value": options.get(key)}

    return vol.Schema(
        {
            vol.Required(CONF_NAME, default=options[CONF_NAME]): TextSelector(),
            vol.Required(CONF_STYLE, default=options[CONF_STYLE]): SelectSelector(
                SelectSelectorConfig(options=list(STYLES), translation_key="style")
            ),
            vol.Optional(CONF_FLOORS, description=suggested(CONF_FLOORS)): FloorSelector(
                FloorSelectorConfig(multiple=True)
            ),
            vol.Optional(CONF_AREAS, description=suggested(CONF_AREAS)): AreaSelector(
                AreaSelectorConfig(multiple=True)
            ),
        }
    )


class SecondHomeConfigFlow(ConfigFlow, domain=DOMAIN):
    """Add the second home's panel to the sidebar."""

    VERSION = 1

    async def async_step_user(self, user_input: dict[str, Any] | None = None) -> ConfigFlowResult:
        if user_input is None:
            return self.async_show_form(step_id="user", data_schema=_home_schema(DEFAULTS))
        return self.async_create_entry(title=user_input[CONF_NAME], data={}, options={**DEFAULTS, **user_input})

    @staticmethod
    @callback
    def async_get_options_flow(config_entry: ConfigEntry) -> OptionsFlow:
        return SecondHomeOptionsFlow()


class SecondHomeOptionsFlow(OptionsFlow):
    """The areas and the entities: an option left empty keeps what is found by itself."""

    async def async_step_init(self, user_input: dict[str, Any] | None = None) -> ConfigFlowResult:
        return self.async_show_menu(step_id="init", menu_options=["home", *STEPS])

    async def async_step_home(self, user_input: dict[str, Any] | None = None) -> ConfigFlowResult:
        options = {**DEFAULTS, **self.config_entry.options}
        if user_input is None:
            return self.async_show_form(step_id="home", data_schema=_home_schema(options))
        kept = {k: v for k, v in options.items() if k not in (CONF_FLOORS, CONF_AREAS)}
        return self.async_create_entry(data={**kept, **user_input})

    def _step(self, step: str, user_input: dict[str, Any] | None) -> ConfigFlowResult:
        fields = STEPS[step]
        options = self.config_entry.options
        if user_input is not None:
            # A field emptied is not sent back: its option goes
            kept = {k: v for k, v in options.items() if k not in fields}
            return self.async_create_entry(data={**kept, **{k: v for k, v in user_input.items() if v}})
        schema = vol.Schema(
            {
                vol.Optional(key, description={"suggested_value": options.get(key)}): EntitySelector(
                    EntitySelectorConfig(domain=domains, multiple=multiple)
                )
                for key, (domains, multiple) in fields.items()
            }
        )
        return self.async_show_form(step_id=step, data_schema=schema)

    async def async_step_stays(self, user_input: dict[str, Any] | None = None) -> ConfigFlowResult:
        return self._step("stays", user_input)

    async def async_step_climate(self, user_input: dict[str, Any] | None = None) -> ConfigFlowResult:
        return self._step("climate", user_input)

    async def async_step_security(self, user_input: dict[str, Any] | None = None) -> ConfigFlowResult:
        return self._step("security", user_input)

    async def async_step_network(self, user_input: dict[str, Any] | None = None) -> ConfigFlowResult:
        return self._step("network", user_input)
