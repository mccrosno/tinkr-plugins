# Weather

A weather panel for [Tinkr](https://github.com/mccrosno/tinkr-plugins): current conditions, the next 24 hours and a 7-day forecast. Forecasts come from [Open-Meteo](https://open-meteo.com/), which needs no API key. The panel rearranges itself to fit narrow, wide or short spaces.

## How it finds you

In this order:

1. The **Location** setting, if you typed a place. It is looked up with Open-Meteo's geocoder.
2. Windows location services, read through PowerShell. This is why the plugin asks for the `run:powershell` permission.
3. An approximate location from your IP address, using [ipwho.is](https://ipwho.is/) and then [ipapi.co](https://ipapi.co/).

When the position comes from Windows, your coordinates are sent to [BigDataCloud](https://www.bigdatacloud.com/) to get the town's name, and to Open-Meteo to get the forecast.

## Using it

Open the Weather panel. The command **Weather: refresh** opens it, finds your location again and fetches a new forecast.

## Settings

Under Settings > Plugin settings > Weather.

| Setting | What it does |
|---|---|
| Location | A place such as "London, UK". Leave empty to use your current location. |
| Use Windows location services | Turn off to use the approximate location from your IP address instead. |
| Units | Fahrenheit, mph and inches, or Celsius, km/h and mm. |
| Refresh every (minutes) | Default 30. Only refreshes while the panel is on screen. |
