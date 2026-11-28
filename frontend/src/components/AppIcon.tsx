import React from "react";
import { StyleSheet, View } from "react-native";
import { colors } from "../theme/colors";

export type IconName =
  | "home"
  | "map"
  | "activity"
  | "session"
  | "insights"
  | "alert"
  | "contacts"
  | "settings"
  | "shield"
  | "location"
  | "bell"
  | "arrow"
  | "back"
  | "plus"
  | "check"
  | "clock"
  | "lock";

interface Props {
  name: IconName;
  active?: boolean;
  color?: string;
  size?: number;
}

/**
 * Custom geometric icons built purely with React Native Views so iconography
 * stays sharp, consistent, and free of OS-specific Unicode font quirks.
 */
export const AppIcon: React.FC<Props> = ({ name, active, color, size = 20 }) => {
  const strokeColor = color ?? (active ? colors.primary : colors.textSecondary);
  const scale = size / 20;

  const renderGlyph = () => {
    switch (name) {
      case "home":
        return (
          <View style={styles.box20}>
            {/* Minimal architectural roof + foundation */}
            <View
              style={{
                width: 11,
                height: 11,
                borderTopWidth: 2,
                borderLeftWidth: 2,
                borderColor: strokeColor,
                transform: [{ rotate: "45deg" }],
                marginTop: 2,
              }}
            />
            <View
              style={{
                width: 12,
                height: 7,
                borderLeftWidth: 2,
                borderRightWidth: 2,
                borderBottomWidth: 2,
                borderColor: strokeColor,
                borderBottomLeftRadius: 2,
                borderBottomRightRadius: 2,
                marginTop: -6,
              }}
            />
          </View>
        );

      case "map":
        return (
          <View style={styles.box20}>
            <View
              style={{
                width: 14,
                height: 14,
                borderRadius: 7,
                borderWidth: 1.8,
                borderColor: strokeColor,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <View
                style={{
                  width: 5,
                  height: 5,
                  borderRadius: 2.5,
                  backgroundColor: strokeColor,
                }}
              />
            </View>
          </View>
        );

      case "activity":
      case "insights":
        return (
          <View style={[styles.box20, { flexDirection: "row", alignItems: "flex-end", gap: 2.5, paddingBottom: 3 }]}>
            <View style={{ width: 2.5, height: 6, borderRadius: 1.5, backgroundColor: strokeColor }} />
            <View style={{ width: 2.5, height: 13, borderRadius: 1.5, backgroundColor: strokeColor }} />
            <View style={{ width: 2.5, height: 9, borderRadius: 1.5, backgroundColor: strokeColor }} />
            <View style={{ width: 2.5, height: 15, borderRadius: 1.5, backgroundColor: strokeColor }} />
          </View>
        );

      case "session":
      case "clock":
        return (
          <View style={styles.box20}>
            <View
              style={{
                width: 15,
                height: 15,
                borderRadius: 7.5,
                borderWidth: 1.8,
                borderColor: strokeColor,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <View
                style={{
                  width: 1.8,
                  height: 4.5,
                  backgroundColor: strokeColor,
                  position: "absolute",
                  top: 2.5,
                }}
              />
              <View
                style={{
                  width: 4,
                  height: 1.8,
                  backgroundColor: strokeColor,
                  position: "absolute",
                  right: 3,
                }}
              />
            </View>
          </View>
        );

      case "alert":
        return (
          <View style={styles.box20}>
            <View
              style={{
                width: 15,
                height: 15,
                borderRadius: 5,
                borderWidth: 1.8,
                borderColor: strokeColor,
                alignItems: "center",
                justifyContent: "center",
                gap: 2,
              }}
            >
              <View style={{ width: 2, height: 5.5, borderRadius: 1, backgroundColor: strokeColor }} />
              <View style={{ width: 2.2, height: 2.2, borderRadius: 1.1, backgroundColor: strokeColor }} />
            </View>
          </View>
        );

      case "contacts":
        return (
          <View style={styles.box20}>
            <View
              style={{
                width: 6.5,
                height: 6.5,
                borderRadius: 3.5,
                borderWidth: 1.8,
                borderColor: strokeColor,
                marginBottom: 1.5,
              }}
            />
            <View
              style={{
                width: 13,
                height: 6.5,
                borderTopLeftRadius: 6.5,
                borderTopRightRadius: 6.5,
                borderWidth: 1.8,
                borderBottomWidth: 0,
                borderColor: strokeColor,
              }}
            />
          </View>
        );

      case "settings":
        return (
          <View style={[styles.box20, { gap: 4 }]}>
            <View style={{ flexDirection: "row", alignItems: "center", width: 15 }}>
              <View style={{ flex: 1, height: 1.8, backgroundColor: strokeColor, borderRadius: 1 }} />
              <View
                style={{
                  width: 5,
                  height: 5,
                  borderRadius: 2.5,
                  borderWidth: 1.8,
                  borderColor: strokeColor,
                  backgroundColor: colors.surface,
                  marginLeft: -8,
                  marginRight: 4,
                }}
              />
            </View>
            <View style={{ flexDirection: "row", alignItems: "center", width: 15 }}>
              <View style={{ flex: 1, height: 1.8, backgroundColor: strokeColor, borderRadius: 1 }} />
              <View
                style={{
                  width: 5,
                  height: 5,
                  borderRadius: 2.5,
                  borderWidth: 1.8,
                  borderColor: strokeColor,
                  backgroundColor: colors.surface,
                  marginLeft: -4,
                }}
              />
            </View>
          </View>
        );

      case "location":
        return (
          <View style={styles.box20}>
            <View
              style={{
                width: 13,
                height: 13,
                borderRadius: 6.5,
                borderWidth: 1.8,
                borderColor: strokeColor,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <View style={{ width: 4, height: 4, borderRadius: 2, backgroundColor: strokeColor }} />
            </View>
            <View style={{ position: "absolute", top: 0.5, width: 1.8, height: 3.5, backgroundColor: strokeColor }} />
            <View style={{ position: "absolute", bottom: 0.5, width: 1.8, height: 3.5, backgroundColor: strokeColor }} />
            <View style={{ position: "absolute", left: 0.5, height: 1.8, width: 3.5, backgroundColor: strokeColor }} />
            <View style={{ position: "absolute", right: 0.5, height: 1.8, width: 3.5, backgroundColor: strokeColor }} />
          </View>
        );

      case "bell":
        return (
          <View style={styles.box20}>
            <View
              style={{
                width: 11,
                height: 11,
                borderTopLeftRadius: 5.5,
                borderTopRightRadius: 5.5,
                borderWidth: 1.8,
                borderColor: strokeColor,
              }}
            />
            <View style={{ width: 14, height: 2, borderRadius: 1, backgroundColor: strokeColor, marginTop: -1 }} />
            <View style={{ width: 4, height: 2, borderBottomLeftRadius: 2, borderBottomRightRadius: 2, backgroundColor: strokeColor, marginTop: 1 }} />
          </View>
        );

      case "shield":
        return (
          <View style={styles.box20}>
            <View
              style={{
                width: 12,
                height: 14,
                borderTopLeftRadius: 3,
                borderTopRightRadius: 3,
                borderBottomLeftRadius: 8,
                borderBottomRightRadius: 8,
                borderWidth: 1.8,
                borderColor: strokeColor,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <View style={{ width: 4, height: 4, borderRadius: 2, backgroundColor: strokeColor }} />
            </View>
          </View>
        );

      case "arrow":
        return (
          <View style={styles.box20}>
            <View
              style={{
                width: 7,
                height: 7,
                borderTopWidth: 2,
                borderRightWidth: 2,
                borderColor: strokeColor,
                transform: [{ rotate: "45deg" }],
                marginLeft: -2,
              }}
            />
          </View>
        );

      case "back":
        return (
          <View style={styles.box20}>
            <View
              style={{
                width: 8,
                height: 8,
                borderBottomWidth: 2,
                borderLeftWidth: 2,
                borderColor: strokeColor,
                transform: [{ rotate: "45deg" }],
                marginLeft: 2,
              }}
            />
          </View>
        );

      case "plus":
        return (
          <View style={styles.box20}>
            <View style={{ width: 12, height: 2, borderRadius: 1, backgroundColor: strokeColor }} />
            <View style={{ position: "absolute", width: 2, height: 12, borderRadius: 1, backgroundColor: strokeColor }} />
          </View>
        );

      case "check":
        return (
          <View style={styles.box20}>
            <View
              style={{
                width: 10,
                height: 5.5,
                borderLeftWidth: 2,
                borderBottomWidth: 2,
                borderColor: strokeColor,
                transform: [{ rotate: "-45deg" }],
                marginTop: -2,
              }}
            />
          </View>
        );

      case "lock":
        return (
          <View style={styles.box20}>
            <View
              style={{
                width: 8,
                height: 6,
                borderTopLeftRadius: 4,
                borderTopRightRadius: 4,
                borderWidth: 1.8,
                borderBottomWidth: 0,
                borderColor: strokeColor,
              }}
            />
            <View
              style={{
                width: 12,
                height: 8,
                borderRadius: 2.5,
                borderWidth: 1.8,
                borderColor: strokeColor,
              }}
            />
          </View>
        );
    }
  };

  return (
    <View style={[styles.wrap, { transform: [{ scale }] }]}>
      {renderGlyph()}
    </View>
  );
};

const styles = StyleSheet.create({
  wrap: {
    width: 22,
    height: 22,
    alignItems: "center",
    justifyContent: "center",
  },
  box20: {
    width: 20,
    height: 20,
    alignItems: "center",
    justifyContent: "center",
  },
});
