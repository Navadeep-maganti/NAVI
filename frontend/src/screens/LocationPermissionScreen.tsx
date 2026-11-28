import React, { useState } from "react";
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import * as Location from "expo-location";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { AppIcon, IconName } from "../components/AppIcon";
import { ActionButton, OnboardingProgress } from "../components/ui/Primitives";
import { apiClient } from "../config/api";
import { OnboardingStackParamList } from "../navigation/types";
import { colors, layout, typography } from "../theme/colors";

type Props = {
  navigation: NativeStackNavigationProp<OnboardingStackParamList, "LocationPermission">;
};

const REASONS: Array<{ icon: IconName; title: string; desc: string }> = [
  {
    icon: "shield",
    title: "Learns regular places privately",
    desc: "Builds your routine perimeter so familiar commutes never trigger false alerts.",
  },
  {
    icon: "map",
    title: "Background area-risk checks",
    desc: "Detects high-risk zones or unexpected stillness even when your phone is pocketed.",
  },
  {
    icon: "lock",
    title: "Strict consent control",
    desc: "Live GPS is shared only during active emergencies or links you start. Erase anytime.",
  },
];

export const LocationPermissionScreen: React.FC<Props> = ({ navigation }) => {
  const insets = useSafeAreaInsets();
  const [requesting, setRequesting] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const handleEnableLocation = async () => {
    setRequesting(true);
    setStatusMessage(null);
    try {
      const fg = await Location.requestForegroundPermissionsAsync();
      if (fg.status !== "granted") {
        setStatusMessage("Foreground location was denied. You can enable it later in Settings.");
        await apiClient.patch("/api/privacy/consent", { locationTrackingConsent: false });
        setRequesting(false);
        return;
      }

      const bg = await Location.requestBackgroundPermissionsAsync();
      await apiClient.patch("/api/privacy/consent", { locationTrackingConsent: true });

      if (bg.status !== "granted") {
        setStatusMessage(
          "Foreground location enabled. Background ('Always Allow') can be enabled in device Settings."
        );
      } else {
        navigation.navigate("NotificationPermission");
      }
    } catch {
      setStatusMessage("Location permission request could not complete on this device.");
    } finally {
      setRequesting(false);
    }
  };

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={[
        styles.content,
        { paddingTop: insets.top + 20, paddingBottom: Math.max(insets.bottom + 24, 32) },
      ]}
    >
      <View>
        <OnboardingProgress step={2} />

        <View style={styles.heroIcon}>
          <AppIcon name="location" color={colors.primary} size={28} />
        </View>

        <Text style={typography.display}>Location Access</Text>
        <Text style={styles.subtitle}>
          Required for real-time route awareness and area safety scoring.
        </Text>

        <View style={styles.reasonsCard}>
          {REASONS.map((r, idx) => (
            <View key={r.title} style={[styles.reasonRow, idx > 0 && styles.rowDivider]}>
              <View style={styles.reasonIcon}>
                <AppIcon name={r.icon} color={colors.beacon} size={17} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.reasonTitle}>{r.title}</Text>
                <Text style={styles.reasonDesc}>{r.desc}</Text>
              </View>
            </View>
          ))}
        </View>

        {statusMessage && (
          <View style={styles.infoBox}>
            <Text style={styles.infoText}>{statusMessage}</Text>
          </View>
        )}
      </View>

      <View style={styles.footer}>
        <ActionButton
          title="Allow Location Access"
          variant="primary"
          loading={requesting}
          onPress={handleEnableLocation}
        />
        <TouchableOpacity
          activeOpacity={0.75}
          style={styles.skipBtn}
          onPress={() => navigation.navigate("NotificationPermission")}
        >
          <Text style={styles.skipText}>Continue to Notifications</Text>
        </TouchableOpacity>
      </View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  content: {
    flexGrow: 1,
    paddingHorizontal: layout.screenPadding + 2,
    justifyContent: "space-between",
  },
  heroIcon: {
    width: 56,
    height: 56,
    borderRadius: 18,
    backgroundColor: colors.primarySoft,
    borderWidth: 1,
    borderColor: "rgba(230,222,200,0.28)",
    alignItems: "center",
    justifyContent: "center",
    marginTop: 8,
    marginBottom: 16,
  },
  subtitle: {
    color: colors.textSecondary,
    fontSize: 14,
    lineHeight: 20,
    marginTop: 6,
    marginBottom: 22,
  },
  reasonsCard: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: layout.radius,
    paddingHorizontal: 16,
  },
  reasonRow: {
    flexDirection: "row",
    gap: 13,
    paddingVertical: 15,
    alignItems: "flex-start",
  },
  rowDivider: { borderTopWidth: 1, borderTopColor: colors.border },
  reasonIcon: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: colors.inset,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: "center",
    justifyContent: "center",
  },
  reasonTitle: { color: colors.text, fontSize: 14, fontWeight: "700" },
  reasonDesc: { color: colors.textSecondary, fontSize: 12, lineHeight: 18, marginTop: 3 },
  infoBox: {
    backgroundColor: colors.infoSoft,
    borderColor: colors.infoBorder,
    borderWidth: 1,
    padding: 13,
    borderRadius: layout.radiusMedium,
    marginTop: 14,
  },
  infoText: { color: colors.info, fontSize: 13, lineHeight: 18 },
  footer: { marginTop: 24, gap: 6 },
  skipBtn: { alignItems: "center", paddingVertical: 12 },
  skipText: { color: colors.textSecondary, fontSize: 14, fontWeight: "600" },
});
