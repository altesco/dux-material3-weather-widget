# Material 3 Weather Widget

An Android 16 / Material 3 desktop weather widget for [Dux Shell](https://github.com/duxlabs-dev/dux-shell). It relies strictly on DMS's built-in `WeatherService` for location, weather data, icons, and temperature units (°C / °F).

<p align="center">
  <img src="screenshots/pebble.png" width="220" alt="Pebble shape" />
  <img src="screenshots/circle.png" width="220" alt="Circle shape" />
  <img src="screenshots/cookie.png" width="220" alt="Cookie shape" />
</p>

## Features

- Android 16 Weather rotated capsule silhouette (`2.5 : 3.086`, `+45°`) plus official AndroidX `MaterialShapes` options (Circle, Squircle, Rounded square, Square, Hexagon, Cookie, Clover)
- Minimal two-element layout: temperature in the upper-right and outlined weather icon in the lower-left (`DIcon`)
- Automatic temperature unit toggle (`-9°` vs `-9°C` / `-9°F`, following Dux Shell settings)
- System Material You colors or custom background, temperature, and icon colors
- System font or any installed font picked from `Qt.fontFamilies()`
- Configurable left-click command with Reset to Default button (defaults to opening weather in the DMS panel)

## Requirements

- Dux Shell >= 2.0.0
- Weather enabled and configured in Dux Shell settings

## Installation

```bash
git clone https://github.com/altesco/dux-material3-weather-widget.git \
    ~/.config/dms/plugins/m3WeatherWidget

dms ipc call plugin-scan scan
dms ipc call plugins enable m3WeatherWidget
```

Then open **Settings → Widgets** and place **Material 3 Weather Widget** on your desktop.

## Configuration

| Setting | Default | Description |
| --- | --- | --- |
| Widget Shape | `Pebble (Android 16)` | `Pebble`, `Circle`, `Squircle`, `Rounded square`, `Square`, `Hexagon`, `Cookie`, or `Clover` |
| Show Temperature Unit | `off` | Show `C` or `F` after the degree symbol |
| Color Theme | `System Theme` | `System Theme` (Material You) or `Custom Colors` |
| Custom Background Color | `#EBF0FA` | Background shape color when using `Custom Colors` |
| Custom Temperature Color | `#2B2E34` | Temperature text color when using `Custom Colors` |
| Custom Icon Color | `#636569` | Weather icon color when using `Custom Colors` |
| Font | `System Font` | `System Font` or `Custom Font` |
| Custom Font Family | System font | Any installed font from the system list |
| Click Action Command | `dms ipc call dash toggle weather` | Command run on clicking the widget (empty to disable; includes a Reset to Default button) |

## License

MIT
