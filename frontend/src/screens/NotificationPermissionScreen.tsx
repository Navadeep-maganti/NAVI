import React, { useState } from "react";
import { Platform, ScrollView, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import * as Notifications from "expo-notifications";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { AppIcon, IconName } from "../components/AppIcon";
import { ActionButton, OnboardingProgress } from "../components/ui/Primitives";
import { apiClient } from "../config/api";
import { useAuthStore } from "../store/authStore";
import { colors, layout, typography } from "../theme/colors";

const REASONS: Array<{ icon: IconName; title: string; desc: string }> = [
  {
    icon: "bell",
    title: "Timely safety check-ins",
    desc: "Sends a calm 'Are you okay?' prompt when unusual contextual risk appears.",
  },
  {
    icon: "check",
    title: "Confirm before alerting anyone",
    desc: "Tap 'I'm Safe' directly so your trusted circle isn't alerted unnecessarily.",
  },
  {
    icon: "clock",
    title: "Session & live share updates",
    desc: "Keeps active Safe Sessions and Live Location sharing clearly visible.",
  },
];

export const NotificationPermissionScreen: React.FC = () => {
  const insets = useSafeAreaInsets();
  const { completeOnboarding } = useAuthStore();
  const [requesting, setRequesting] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const handleEnableNotifications = async () => {
    setRequesting(true);
    setStatusMessage(null);
    try {
      const { status } = await Notifications.requestPermissionsAsync();
      if (status !== "granted") {
        setStatusMessage(
          "Notifications denied. Check-in prompts won't wake your screen when backgrounded."
        );
        setRequesting(false);
        return;
      }

      if (Platform.OS === "android") {
        await Notifications.setNotificationChannelAsync("navi-safety", {
          name: "NAVI Safety Check-Ins",
          importance: Notifications.AndroidImportance.MAX,
        });
      }

      try {
        const tokenResp = await Notifications.getDevicePushTokenAsync();
        const deviceToken =
          typeof tokenResp.data === "string" ? tokenResp.data : JSON.stringify(tokenResp.data);
        if (deviceToken) {
          await apiClient.post("/api/auth/device-token", {
            fcmToken: deviceToken,
            platform: Platform.OS === "ios" ? "ios" : "android",
          });
        }
      } catch {
        // Native FCM device tokens require an Expo Dev Build / standalone binary.
      }

      await completeOnboarding();
    } catch {
      await completeOnboarding();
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
        <OnboardingProgress step={3} />

        <View style={styles.heroIcon}>
          <AppIcon name="bell" color={colors.primary} size={28} />
        </View>

        <Text style={typography.display}>Check-In Alerts</Text>
        <Text style={styles.subtitle}>
          Let NAVI reach you promptly when a check-in needs your response.
        </Text>

        <View style={styles.reasonsCard}>
          {REASONS.map((r, idx) => (
            <View key={r.title} style={[styles.reasonRow, idx > 0 && styles.rowDivider]}>
              <View style={styles.reasonIcon}>
                <AppIcon name={r.icon} color={colors.primary} size={17} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.reasonTitle}>{r.title}</Text>
                <Text style={styles.reasonDesc}>{r.desc}</Text>
              </View>
            </View>
          ))}
        </View>

        {statusMessage && (
          <View style={styles.errorBox}>
            <Text style={styles.errorText}>{statusMessage}</Text>
          </View>
        )}
      </View>

      <View style={styles.footer}>
        <ActionButton
          title="Enable Notifications & Finish"
          variant="primary"
          loading={requesting}
          onPress={handleEnableNotifications}
        />
        <TouchableOpacity activeOpacity={0.75} style={styles.skipBtn} onPress={completeOnboarding}>
          <Text style={styles.skipText}>Skip for now</Text>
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
  errorBox: {
    backgroundColor: colors.dangerSoft,
    borderColor: colors.dangerBorder,
    borderWidth: 1,
    padding: 13,
    borderRadius: layout.radiusMedium,
    marginTop: 14,
  },
  errorText: { color: colors.danger, fontSize: 13, lineHeight: 18 },
  footer: { marginTop: 24, gap: 6 },
  skipBtn: { alignItems: "center", paddingVertical: 12 },
  skipText: { color: colors.textSecondary, fontSize: 14, fontWeight: "600" },
});
