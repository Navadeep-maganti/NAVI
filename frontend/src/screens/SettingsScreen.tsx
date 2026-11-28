import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Linking,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import * as Location from "expo-location";
import { AppIcon } from "../components/AppIcon";
import {
  ActionButton,
  InputField,
  SectionHeader,
  SegmentedControl,
  StatusPill,
  ToggleSwitch,
} from "../components/ui/Primitives";
import { apiClient } from "../config/api";
import { useAuthStore } from "../store/authStore";
import { MonitoringPreset, useSafetyStore } from "../store/safetyStore";
import { colors, layout, typography } from "../theme/colors";

const SENSITIVITY_OPTIONS = [
  { label: "Low", value: 0.4 },
  { label: "Balanced", value: 0.7 },
  { label: "High", value: 1.0 },
];

const PRESET_OPTIONS: Array<{ label: string; value: MonitoringPreset }> = [
  { label: "5s High", value: "high" },
  { label: "15s Bal", value: "balanced" },
  { label: "60s Saver", value: "saver" },
];

const RETENTION_OPTIONS = [
  { label: "7 Days", value: 7 },
  { label: "30 Days", value: 30 },
  { label: "90 Days", value: 90 },
];

const getInitials = (name?: string) =>
  (name || "U")
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || "")
    .join("");

export const SettingsScreen: React.FC = () => {
  const { user, logout } = useAuthStore();
  const { monitoringPreset, setMonitoringPreset, refreshDashboard } = useSafetyStore();

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [fgPerm, setFgPerm] = useState<string>("unknown");
  const [bgPerm, setBgPerm] = useState<string>("unknown");
  const [trackingConsent, setTrackingConsent] = useState(true);
  const [retentionDays, setRetentionDays] = useState(30);

  const [lateNightHour, setLateNightHour] = useState("23");
  const [unknownAreaAlerts, setUnknownAreaAlerts] = useState(true);
  const [autoAlertContacts, setAutoAlertContacts] = useState(true);
  const [sensitivity, setSensitivity] = useState(0.7);

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [changingPw, setChangingPw] = useState(false);

  const loadSettings = async () => {
    try {
      const [fg, bg, prefRes, privRes] = await Promise.allSettled([
        Location.getForegroundPermissionsAsync(),
        Location.getBackgroundPermissionsAsync(),
        apiClient.get("/api/preferences"),
        apiClient.get("/api/privacy"),
      ]);

      if (fg.status === "fulfilled") setFgPerm(fg.value.status);
      if (bg.status === "fulfilled") setBgPerm(bg.value.status);
      if (prefRes.status === "fulfilled" && prefRes.value.data?.preferences) {
        const p = prefRes.value.data.preferences;
        setLateNightHour(String(p.lateNightThreshold ?? 23));
        setUnknownAreaAlerts(p.enableUnknownAreaAlerts ?? true);
        setAutoAlertContacts(p.autoAlertTrustedContacts ?? true);
        setSensitivity(p.deviationSensitivity ?? 0.7);
      }
      if (privRes.status === "fulfilled" && privRes.value.data?.privacy) {
        const pr = privRes.value.data.privacy;
        setTrackingConsent(pr.locationTrackingConsent ?? true);
        setRetentionDays(pr.dataRetentionDays ?? 30);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadSettings();
  }, []);

  const handleSavePreferences = async () => {
    setSaving(true);
    try {
      const hour = Math.max(18, Math.min(23, Number(lateNightHour) || 23));
      await apiClient.post("/api/preferences", {
        lateNightThreshold: hour,
        enableUnknownAreaAlerts: unknownAreaAlerts,
        autoAlertTrustedContacts: autoAlertContacts,
        deviationSensitivity: sensitivity,
      });
      Alert.alert("Saved", "Monitoring preferences and alert sensitivity updated.");
    } catch {
      Alert.alert("Error", "Failed to save preferences.");
    } finally {
      setSaving(false);
    }
  };

  const handleToggleConsent = async (value: boolean) => {
    setTrackingConsent(value);
    try {
      await apiClient.patch("/api/privacy/consent", { locationTrackingConsent: value });
    } catch {
      setTrackingConsent(!value);
    }
  };

  const handleSetRetention = async (days: number) => {
    setRetentionDays(days);
    try {
      await apiClient.patch("/api/privacy/consent", { dataRetentionDays: days });
    } catch {
      // Keep UI responsive.
    }
  };

  const handlePurgeData = () => {
    Alert.alert(
      "Erase All Location Data?",
      "This permanently deletes your stored GPS history, learned behavior profile, live shares, and alert logs.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Erase Everything",
          style: "destructive",
          onPress: async () => {
            try {
              const { data } = await apiClient.delete("/api/privacy/location-data");
              await refreshDashboard(true);
              Alert.alert(
                "Data Erased",
                `Removed ${data.deleted?.locations ?? 0} locations and ${data.deleted?.behaviorProfiles ?? 0} profile(s).`
              );
            } catch {
              Alert.alert("Error", "Could not erase location data.");
            }
          },
        },
      ]
    );
  };

  const handleChangePassword = async () => {
    if (!currentPassword || newPassword.length < 6) {
      Alert.alert("Invalid Input", "Enter current password and a new password (min 6 chars).");
      return;
    }
    setChangingPw(true);
    try {
      await apiClient.post("/api/auth/change-password", { currentPassword, newPassword });
      setCurrentPassword("");
      setNewPassword("");
      Alert.alert("Updated", "Your password has been changed.");
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        "Could not update password.";
      Alert.alert("Error", msg);
    } finally {
      setChangingPw(false);
    }
  };

  if (loading) {
    return (
      <View style={[styles.container, { justifyContent: "center", alignItems: "center" }]}>
        <ActivityIndicator color={colors.primary} size="large" />
      </View>
    );
  }

  const normalizedSensitivity =
    SENSITIVITY_OPTIONS.find((o) => Math.abs(o.value - sensitivity) < 0.05)?.value ?? 0.7;

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
      {/* Profile Identity Strip */}
      <View style={styles.identityCard}>
        <View style={styles.avatar}>
          <Text style={styles.avatarText}>{getInitials(user?.name)}</Text>
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.profileName}>{user?.name || "NAVI Member"}</Text>
          <Text style={styles.profileEmail}>{user?.email || ""}</Text>
        </View>
        <StatusPill label="ACTIVE" tone="beacon" dot />
      </View>

      {/* 1. Permissions & Consent */}
      <SectionHeader label="PERMISSIONS & TRACKING" />
      <View style={styles.group}>
        <View style={styles.groupRow}>
          <Text style={styles.rowLabel}>Foreground GPS</Text>
          <StatusPill
            label={fgPerm.toUpperCase()}
            tone={fgPerm === "granted" ? "beacon" : "warning"}
          />
        </View>
        <View style={styles.hairline} />
        <View style={styles.groupRow}>
          <Text style={styles.rowLabel}>Background GPS</Text>
          <StatusPill
            label={bgPerm.toUpperCase()}
            tone={bgPerm === "granted" ? "beacon" : "warning"}
          />
        </View>
        <View style={styles.hairline} />
        <View style={styles.groupRow}>
          <Text style={styles.rowLabel}>Allow NAVI location tracking</Text>
          <ToggleSwitch value={trackingConsent} onValueChange={handleToggleConsent} />
        </View>
        <View style={styles.hairline} />
        <TouchableOpacity
          activeOpacity={0.75}
          style={styles.groupRow}
          onPress={() => Linking.openSettings()}
        >
          <Text style={[styles.rowLabel, { color: colors.primary }]}>
            Open Device Permission Settings
          </Text>
          <AppIcon name="arrow" color={colors.primary} size={15} />
        </TouchableOpacity>
      </View>

      {/* 2. Monitoring & Alert Calibration */}
      <SectionHeader label="CALIBRATION & SENSITIVITY" />
      <View style={styles.groupPadded}>
        <Text style={styles.fieldLabel}>GPS Polling Interval</Text>
        <SegmentedControl<MonitoringPreset>
          options={PRESET_OPTIONS}
          value={monitoringPreset}
          onChange={setMonitoringPreset}
        />

        <Text style={styles.fieldLabel}>Deviation Sensitivity</Text>
        <SegmentedControl<number>
          options={SENSITIVITY_OPTIONS}
          value={normalizedSensitivity}
          onChange={setSensitivity}
        />

        <InputField
          label="Late-Night Threshold Hour (18–23)"
          keyboardType="number-pad"
          value={lateNightHour}
          onChangeText={setLateNightHour}
          containerStyle={{ marginTop: 14 }}
        />

        <View style={[styles.groupRow, { paddingHorizontal: 0, marginTop: 8 }]}>
          <Text style={styles.rowLabel}>Alert on unfamiliar areas</Text>
          <ToggleSwitch value={unknownAreaAlerts} onValueChange={setUnknownAreaAlerts} />
        </View>
        <View style={styles.hairlineFlat} />
        <View style={[styles.groupRow, { paddingHorizontal: 0 }]}>
          <Text style={styles.rowLabel}>Auto-notify contacts on timeout</Text>
          <ToggleSwitch value={autoAlertContacts} onValueChange={setAutoAlertContacts} />
        </View>

        <ActionButton
          title="Save Monitoring Settings"
          variant="primary"
          loading={saving}
          onPress={handleSavePreferences}
          style={{ marginTop: 12 }}
        />
      </View>

      {/* 3. Data Retention & Purge */}
      <SectionHeader label="DATA RETENTION & PRIVACY" />
      <View style={styles.groupPadded}>
        <Text style={[styles.fieldLabel, { marginTop: 0 }]}>Location History Window</Text>
        <SegmentedControl<number>
          options={RETENTION_OPTIONS}
          value={retentionDays}
          onChange={handleSetRetention}
        />

        <ActionButton
          title="Erase All Location & Profile Data"
          variant="ghost"
          onPress={handlePurgeData}
          style={styles.purgeBtn}
        />
      </View>

      {/* 4. Security & Account */}
      <SectionHeader label="ACCOUNT SECURITY" />
      <View style={styles.groupPadded}>
        <InputField
          label="Change Password"
          placeholder="Current Password"
          secureTextEntry
          value={currentPassword}
          onChangeText={setCurrentPassword}
        />
        <InputField
          placeholder="New Password (min 6 chars)"
          secureTextEntry
          value={newPassword}
          onChangeText={setNewPassword}
          containerStyle={{ marginTop: 10 }}
        />
        <ActionButton
          title="Update Password"
          variant="secondary"
          loading={changingPw}
          onPress={handleChangePassword}
          style={{ marginTop: 12 }}
        />
      </View>

      <ActionButton
        title="Sign Out"
        variant="danger"
        onPress={logout}
        style={{ marginTop: 6 }}
      />
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  content: { paddingHorizontal: layout.screenPadding, paddingTop: 12, paddingBottom: 42, gap: 10 },

  identityCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: layout.radius,
    padding: 16,
    marginBottom: 4,
  },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.primarySoft,
    borderWidth: 1,
    borderColor: "rgba(230,222,200,0.28)",
    alignItems: "center",
    justifyContent: "center",
  },
  avatarText: { color: colors.primary, fontSize: 15, fontWeight: "800" },
  profileName: { color: colors.text, fontSize: 16, fontWeight: "800" },
  profileEmail: { color: colors.textSecondary, fontSize: 12, marginTop: 2 },

  group: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: layout.radius,
    overflow: "hidden",
  },
  groupPadded: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: layout.radius,
    padding: 16,
  },
  groupRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 13,
    gap: 10,
  },
  rowLabel: { color: colors.text, fontSize: 14, fontWeight: "600", flex: 1 },
  hairline: { height: 1, backgroundColor: colors.border, marginHorizontal: 16 },
  hairlineFlat: { height: 1, backgroundColor: colors.border },
  fieldLabel: {
    ...typography.eyebrow,
    marginTop: 12,
    marginBottom: 8,
  },
  purgeBtn: {
    marginTop: 14,
    borderColor: colors.dangerBorder,
  },
});
