# Weather

A weather panel for [Tinkr](https://github.com/mccrosno/tinkr): current conditions, the next 12 hours and a 7-day forecast, plus a short reading in the status bar. Forecasts come from [Open-Meteo](https://open-meteo.com/), which needs no API key.

## How it finds your area

- If you set **Location** (e.g. "Denver" or "Leeds, UK"), it's looked up with Open-Meteo's geocoding.
- If you leave it empty, your approximate area is found from your IP address with [GeoJS](https://www.geojs.io/).

Requests are made with `curl`, which is why the plugin asks for the `run:curl` permission. Windows 10 and later, macOS and most Linux systems have `curl` already.

## Commands

| Command | What |
|---|---|
| Weather: show | Open the Weather panel. |
| Weather: refresh | Fetch the forecast again now. |
| `/weather` | Refreshes and answers in the chat with a short summary. |

The gear button in the panel opens its settings.

## Settings

Under Settings > Plugin settings > Weather.

| Setting | What |
|---|---|
| Location | A city or town. Empty means "detect from my IP address". |
| Units | °F, mph and inches, or °C, km/h and mm. |
| Refresh every (minutes) | 5 to 360. Default 30. |
