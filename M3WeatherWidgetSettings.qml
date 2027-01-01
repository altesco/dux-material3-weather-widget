import QtQuick
import qs.Common
import qs.Modules.Plugins
import qs.DCommon.Widgets

PluginSettings {
    id: root
    pluginId: "m3WeatherWidget"

    readonly property var installedFonts: {
        const raw = Qt.fontFamilies();
        const seen = {};
        const list = [];
        for (let i = 0; i < raw.length; i++) {
            const name = raw[i];
            if (!name || seen[name])
                continue;
            seen[name] = true;
            list.push(name);
        }
        list.sort((a, b) => a.localeCompare(b));
        return list.map(name => ({ label: name, value: name }));
    }

    SelectionSetting {
        settingKey: "widgetShape"
        label: I18n.tr("Widget Shape")
        description: I18n.tr("Choose the Material 3 silhouette for the weather widget")
        options: [
            { label: "Pebble (Android 16)", value: "pebble" },
            { label: "Circle", value: "circle" },
            { label: "Squircle", value: "squircle" },
            { label: "Rounded square", value: "rounded_square" },
            { label: "Square", value: "square" },
            { label: "Hexagon", value: "hexagon" },
            { label: "Cookie (M3 9-sided)", value: "cookie" },
            { label: "Clover (M3 4-leaf)", value: "clover" }
        ]
        defaultValue: "pebble"
    }

    ToggleSetting {
        settingKey: "showTempUnit"
        label: I18n.tr("Show Temperature Unit")
        description: I18n.tr("Display C or F after the degree symbol (follows Dux Shell's unit setting)")
        defaultValue: false
    }

    SliderSetting {
        settingKey: "backgroundOpacity"
        label: I18n.tr("Background Opacity")
        description: I18n.tr("Opacity of the widget background shape")
        defaultValue: 100
        minimum: 0
        maximum: 100
        unit: "%"
    }

    ToggleSetting {
        settingKey: "useSystemBlur"
        label: I18n.tr("Use System Blur")
        description: I18n.tr("Blur the wallpaper behind the shape when system blur is enabled in Dux Shell")
        defaultValue: false
    }

    SelectionSetting {
        settingKey: "colorMode"
        label: I18n.tr("Color Theme")
        description: I18n.tr("Use system Material You colors or pick custom colors")
        options: [
            { label: I18n.tr("System Theme (Material You)"), value: "system" },
            { label: I18n.tr("Custom Colors"), value: "custom" }
        ]
        defaultValue: "system"
    }

    ColorSetting {
        settingKey: "customBgColor"
        label: I18n.tr("Custom Background Color")
        description: I18n.tr("Background shape color when Color Theme is set to Custom Colors")
        defaultValue: "#EBF0FA"
    }

    ColorSetting {
        settingKey: "customTempColor"
        label: I18n.tr("Custom Temperature Color")
        description: I18n.tr("Temperature text color when Color Theme is set to Custom Colors")
        defaultValue: "#2B2E34"
    }

    ColorSetting {
        settingKey: "customIconColor"
        label: I18n.tr("Custom Icon Color")
        description: I18n.tr("Weather icon color when Color Theme is set to Custom Colors")
        defaultValue: "#636569"
    }

    SelectionSetting {
        settingKey: "fontMode"
        label: I18n.tr("Font")
        description: I18n.tr("Use the system font or pick one from installed fonts")
        options: [
            { label: I18n.tr("System Font"), value: "system" },
            { label: I18n.tr("Custom Font"), value: "custom" }
        ]
        defaultValue: "system"
    }

    SelectionSetting {
        settingKey: "customFontFamily"
        label: I18n.tr("Custom Font Family")
        description: I18n.tr("Installed font used when Font is set to Custom Font")
        options: root.installedFonts
        defaultValue: Theme.fontFamily || "Sans Serif"
    }

    StringSetting {
        id: clickCommandSetting
        settingKey: "clickCommand"
        label: I18n.tr("Click Action Command")
        description: I18n.tr("Shell command executed when clicking the weather widget (leave empty to disable)")
        defaultValue: "dms ipc call dash toggle weather"
    }

    DButton {
        variant: "tonal"
        iconName: "restart_alt"
        text: I18n.tr("Reset to Default")
        visible: clickCommandSetting.value !== clickCommandSetting.defaultValue
        onClicked: {
            root.saveValue("clickCommand", clickCommandSetting.defaultValue);
            clickCommandSetting.loadValue();
        }
    }
}
