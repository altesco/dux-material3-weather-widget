import QtQuick
import QtQuick.Shapes
import Quickshell
import qs.Common
import qs.Services
import qs.Modules.Plugins
import qs.DCommon.Widgets
import "MaterialShapes.js" as MaterialShapes

DesktopPluginComponent {
    id: root

    width: widgetWidth
    height: widgetHeight
    implicitWidth: widgetWidth
    implicitHeight: widgetHeight

    minWidth: 120
    minHeight: 120
    readonly property int defaultWidth: 220
    readonly property int defaultHeight: 220
    readonly property bool forceSquare: true

    // Settings
    property string widgetShape: pluginData.widgetShape ?? "pebble"
    property bool showTempUnit: pluginData.showTempUnit ?? false
    property string colorMode: pluginData.colorMode ?? "system"
    property color customBgColor: pluginData.customBgColor ?? "#EBF0FA"
    property color customTempColor: pluginData.customTempColor ?? "#2B2E34"
    property color customIconColor: pluginData.customIconColor ?? "#636569"
    property string fontMode: pluginData.fontMode ?? "system"
    property string customFontFamily: pluginData.customFontFamily ?? (Theme.fontFamily || "Sans Serif")
    property string clickCommand: pluginData.clickCommand ?? "dms ipc call dash toggle weather"

    function runClickAction() {
        const cmd = (root.clickCommand || "").trim();
        if (cmd === "")
            return;
        Quickshell.execDetached(["sh", "-c", cmd]);
    }

    // Strictly uses Dux Shell's built-in WeatherService
    Component.onCompleted: WeatherService.addRef()
    Component.onDestruction: WeatherService.removeRef()

    readonly property var weatherData: WeatherService.weather
    readonly property bool available: !!(weatherData && weatherData.available)

    readonly property string tempText: {
        const fallbackUnit = root.showTempUnit ? (SettingsData.useFahrenheit ? "°F" : "°C") : "°";
        if (!available)
            return "--" + fallbackUnit;
        // unitsShort=true -> "-9°", unitsShort=false -> "-9°C" / "-9°F"
        const formatted = WeatherService.formatTempPair(weatherData.temp, weatherData.tempF, true, !root.showTempUnit);
        return formatted !== null && formatted !== "" ? formatted : ("--" + fallbackUnit);
    }

    readonly property string iconName: {
        if (!available)
            return "cloud";
        return WeatherService.getWeatherIcon(weatherData.wCode, weatherData.isDay);
    }

    // Colors: system Material You tokens by default, or user custom colors
    readonly property color bgColor: {
        if (colorMode === "custom")
            return customBgColor;
        return Theme.primaryContainer !== undefined ? Theme.primaryContainer : Theme.surfaceContainerHigh;
    }

    readonly property color tempColor: {
        if (colorMode === "custom")
            return customTempColor;
        return Theme.onPrimaryContainer !== undefined ? Theme.onPrimaryContainer : Theme.surfaceText;
    }

    readonly property color iconColor: {
        if (colorMode === "custom")
            return customIconColor;
        const base = Theme.onPrimaryContainer !== undefined ? Theme.onPrimaryContainer : Theme.surfaceText;
        return Theme.withAlpha ? Theme.withAlpha(base, 0.68) : Qt.rgba(base.r, base.g, base.b, 0.68);
    }

    // Font: system Theme font or user-selected installed font
    readonly property string activeFont: (fontMode === "custom" && customFontFamily !== "")
        ? customFontFamily
        : (Theme.fontFamily || "")

    // Proportions pixel-matched to the Android 16 Weather widget screenshot:
    //   temp glyph: w=46%, h=27%, top=25.5%, right=17%
    //   icon glyph: w=29%, left=17%, bottom=21%
    readonly property real side: Math.min(width, height)
    readonly property int tempPixelSize: {
        const len = tempText.length;
        const ratio = len >= 5 ? 0.23 : (len === 4 ? 0.28 : (len === 3 ? 0.365 : 0.385));
        return Math.round(Math.max(24, side * ratio));
    }
    readonly property int iconPixelSize: Math.round(Math.max(28, side * 0.325))

    Item {
        id: container
        anchors.centerIn: parent
        width: root.side
        height: root.side

        // Crisp GPU vector background silhouette (pebble by default, or any chosen M3 shape)
        Shape {
            anchors.fill: parent
            preferredRendererType: Shape.CurveRenderer

            ShapePath {
                fillColor: root.bgColor
                fillRule: ShapePath.WindingFill
                strokeColor: "transparent"
                strokeWidth: 0
                PathSvg {
                    path: MaterialShapes.getSvgPath(root.widgetShape, root.side, root.side, 0)
                }
            }
        }

        // Upper-right temperature label anchored by its exact center from the phone screenshot:
        //   center = (0.599, 0.389), offset from (0.5, 0.5) = (+0.099, -0.111)
        // Measured on GoogleSans-Medium: visible "-9°" center matches line-box center within 0.75%.
        StyledText {
            id: tempLabel
            text: root.tempText
            color: root.tempColor
            font.family: root.activeFont
            font.pixelSize: root.tempPixelSize
            font.weight: Font.Medium
            renderType: Text.NativeRendering
            horizontalAlignment: Text.AlignHCenter
            verticalAlignment: Text.AlignVCenter
            anchors.centerIn: parent
            anchors.horizontalCenterOffset: Math.round(root.side * (root.widgetShape === "pebble" ? 0.099 : 0.095))
            anchors.verticalCenterOffset: Math.round(root.side * (root.widgetShape === "pebble" ? -0.111 : -0.125))
        }

        // Lower-left outlined Material weather condition icon anchored by its exact center:
        //   center = (0.316, 0.690), offset from (0.5, 0.5) = (-0.184, +0.190)
        // Relative vector (temp - icon) = (+0.283, -0.301), matching the 45° capsule axis.
        DIcon {
            id: weatherIcon
            name: root.iconName
            size: root.iconPixelSize
            color: root.iconColor
            filled: false
            weight: 400
            anchors.centerIn: parent
            anchors.horizontalCenterOffset: Math.round(root.side * (root.widgetShape === "pebble" ? -0.184 : -0.175))
            anchors.verticalCenterOffset: Math.round(root.side * (root.widgetShape === "pebble" ? 0.190 : 0.185))
        }

        // Click action over the weather widget
        MouseArea {
            anchors.fill: parent
            acceptedButtons: Qt.LeftButton
            cursorShape: (root.clickCommand || "").trim() !== "" ? Qt.PointingHandCursor : Qt.ArrowCursor
            onClicked: root.runClickAction()
        }
    }
}
