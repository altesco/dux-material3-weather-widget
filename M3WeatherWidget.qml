import QtQuick
import QtQuick.Effects
import QtQuick.Shapes
import QtQuick.Window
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
    property real backgroundOpacity: Math.max(0.0, Math.min(1.0, (pluginData.backgroundOpacity ?? 100) / 100.0))
    property bool useSystemBlur: pluginData.useSystemBlur ?? false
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
    readonly property color baseBgColor: {
        if (colorMode === "custom")
            return customBgColor;
        return Theme.primaryContainer !== undefined ? Theme.primaryContainer : Theme.surfaceContainerHigh;
    }

    readonly property color bgColor: Theme.withAlpha
        ? Theme.withAlpha(baseBgColor, root.backgroundOpacity)
        : Qt.rgba(baseBgColor.r, baseBgColor.g, baseBgColor.b, root.backgroundOpacity)

    // System blur state: mirrors Dux Shell's BlurService.enabled toggle and strength.
    // Reads live geometry directly from the host DesktopWidgetContent loader so the
    // wallpaper crop tracks the widget pixel-for-pixel (including while dragging).
    readonly property var hostLoader: root.parent
    readonly property var hostGeom: hostLoader?.geometry ?? null
    readonly property var hostScreen: hostLoader?.screen ?? root.Window.window?.screen ?? null
    readonly property var lockBgItem: root.lockScreen ? (hostLoader?.lockHost?.backgroundItem ?? null) : null
    readonly property bool useLockBg: root.lockScreen && root.lockBgItem !== null
    readonly property real screenW: hostGeom?.screenWidth ?? hostScreen?.width ?? 1920
    readonly property real screenH: hostGeom?.screenHeight ?? hostScreen?.height ?? 1080
    readonly property real widgetPosX: hostGeom?.widgetX ?? 0
    readonly property real widgetPosY: hostGeom?.widgetY ?? 0

    readonly property string rawWallpaperPath: {
        if (root.lockScreen && typeof SettingsData !== "undefined" && SettingsData.lockScreenWallpaperPath)
            return SettingsData.lockScreenWallpaperPath;
        const name = hostScreen?.name ?? "";
        if (typeof SessionData.getMonitorWallpaper === "function" && name !== "") {
            const perMon = SessionData.getMonitorWallpaper(name);
            if (perMon && perMon !== "")
                return perMon;
        }
        return SessionData.wallpaperPath || "";
    }
    readonly property string wallpaperUrl: {
        let p = rawWallpaperPath;
        if (!p || p === "")
            return "";
        if (typeof VideoWallpaperService !== "undefined" && typeof VideoWallpaperService.imageFor === "function")
            p = VideoWallpaperService.imageFor(p);
        if (!p || p === "")
            return "";
        if (p.startsWith("file://") || p.startsWith("http"))
            return p;
        return "file://" + p.split("/").map(seg => encodeURIComponent(seg)).join("/");
    }
    readonly property real systemBlurAmount: Math.max(0.25, Math.min(1.0, (BlurService.strength || 56) / 72.0))
    readonly property bool blurActive: root.useSystemBlur && BlurService.enabled && (root.useLockBg || root.wallpaperUrl !== "") && root.backgroundOpacity < 0.999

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

        // Vector alpha mask matching the exact M3 shape for frosted-glass blur
        Item {
            id: blurMaskItem
            anchors.fill: parent
            visible: false
            layer.enabled: root.blurActive

            Shape {
                anchors.fill: parent
                preferredRendererType: Shape.CurveRenderer
                ShapePath {
                    fillColor: "white"
                    fillRule: ShapePath.WindingFill
                    strokeColor: "transparent"
                    strokeWidth: 0
                    PathSvg {
                        path: MaterialShapes.getSvgPath(root.widgetShape, root.side, root.side, 0)
                    }
                }
            }
        }

        // Hidden padded wallpaper canvas offset to match this widget's exact screen coordinates
        Item {
            id: wallpaperSample
            readonly property real pad: 64
            x: -pad
            y: -pad
            width: parent.width + pad * 2
            height: parent.height + pad * 2
            visible: false
            clip: true
            layer.enabled: root.blurActive

            Image {
                id: blurWallImg
                visible: !root.useLockBg
                x: -(root.widgetPosX + (root.width - root.side) / 2 - wallpaperSample.pad)
                y: -(root.widgetPosY + (root.height - root.side) / 2 - wallpaperSample.pad)
                width: root.screenW
                height: root.screenH
                source: (root.blurActive && !root.useLockBg) ? root.wallpaperUrl : ""
                fillMode: Image.PreserveAspectCrop
                asynchronous: true
                cache: true
                smooth: true
            }

            ShaderEffectSource {
                anchors.fill: parent
                visible: root.useLockBg
                sourceItem: root.lockBgItem
                sourceRect: Qt.rect(
                    root.widgetPosX + (root.width - root.side) / 2 - wallpaperSample.pad,
                    root.widgetPosY + (root.height - root.side) / 2 - wallpaperSample.pad,
                    width,
                    height
                )
                live: root.blurActive && root.useLockBg
            }
        }

        // Blur the padded region first so edges never darken or clip
        MultiEffect {
            id: blurredWallpaper
            x: -wallpaperSample.pad
            y: -wallpaperSample.pad
            width: wallpaperSample.width
            height: wallpaperSample.height
            source: wallpaperSample
            visible: root.blurActive
            blurEnabled: root.blurActive
            blur: root.systemBlurAmount
            blurMax: 48
            autoPaddingEnabled: false
        }

        ShaderEffectSource {
            id: wallpaperSnapshot
            anchors.fill: parent
            sourceItem: blurredWallpaper
            sourceRect: Qt.rect(wallpaperSample.pad, wallpaperSample.pad, parent.width, parent.height)
            hideSource: true
            live: root.blurActive
            visible: false
        }

        // Mask the crisp blurred slice cleanly to the active M3 shape
        MultiEffect {
            id: blurBackdrop
            anchors.fill: parent
            source: wallpaperSnapshot
            visible: root.blurActive
            maskEnabled: true
            maskSource: blurMaskItem
            maskThresholdMin: 0.5
            maskSpreadAtMin: 1.0
        }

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
