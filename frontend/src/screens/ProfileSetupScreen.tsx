import React, { useState } from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  ActionButton,
  InputField,
  OnboardingProgress,
  SectionHeader,
  ToggleSwitch,
} from "../components/ui/Primitives";
import { apiClient } from "../config/api";
import { OnboardingStackParamList } from "../navigation/types";
import { useAuthStore } from "../store/authStore";
import { colors, layout, typography } from "../theme/colors";

type Props = {
  navigation: NativeStackNavigationProp<OnboardingStackParamList, "ProfileSetup">;
};

export const ProfileSetupScreen: React.FC<Props> = ({ navigation }) => {
  const insets = useSafeAreaInsets();
  const { user } = useAuthStore();
  const [lateNightHour, setLateNightHour] = useState("23");
  const [unknownAreaAlerts, setUnknownAreaAlerts] = useState(true);
  const [autoAlertContacts, setAutoAlertContacts] = useState(true);

  const [contactName, setContactName] = useState("");
  const [contactPhone, setContactPhone] = useState("");
  const [contactEmail, setContactEmail] = useState("");
  const [relationship, setRelationship] = useState("");

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleContinue = async () => {
    setSaving(true);
    setError(null);
    try {
      const hour = Math.max(18, Math.min(23, Number(lateNightHour) || 23));
      await apiClient.post("/api/preferences", {
        lateNightThreshold: hour,
        enableUnknownAreaAlerts: unknownAreaAlerts,
        autoAlertTrustedContacts: autoAlertContacts,
        deviationSensitivity: 0.7,
      });

      if (contactName.trim() && contactPhone.trim()) {
        await apiClient.post("/api/contacts", {
          name: contactName.trim(),
          phone: contactPhone.trim(),
          email: contactEmail.trim(),
          relationship: relationship.trim(),
        });
      }
      navigation.navigate("LocationPermission");
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        "Could not save profile setup. Please try again.";
      setError(msg);
    } finally {
      setSaving(false);
    }
  };

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={[
        styles.content,
        { paddingTop: insets.top + 20, paddingBottom: Math.max(insets.bottom + 24, 34) },
      ]}
      showsVerticalScrollIndicator={false}
    >
      <OnboardingProgress step={1} />

      <Text style={typography.display}>Safety Profile</Text>
      <Text style={styles.subtitle}>
        Hi {user?.name?.split(" ")[0] || "there"}, tailor how NAVI watches out for you.
      </Text>

      {error && (
        <View style={styles.errorBox}>
          <Text style={styles.errorText}>{error}</Text>
        </View>
      )}

      <SectionHeader label="WATCH PREFERENCES" />
      <View style={styles.group}>
        <InputField
          label="Late-night hour threshold (18–23)"
          keyboardType="number-pad"
          value={lateNightHour}
          onChangeText={setLateNightHour}
          containerStyle={{ marginBottom: 10 }}
        />

        <View style={styles.switchRow}>
          <Text style={styles.switchLabel}>Alert on unfamiliar high-risk areas</Text>
          <ToggleSwitch value={unknownAreaAlerts} onValueChange={setUnknownAreaAlerts} />
        </View>
        <View style={styles.hairline} />
        <View style={styles.switchRow}>
          <Text style={styles.switchLabel}>Auto-notify contacts if check-in times out</Text>
          <ToggleSwitch value={autoAlertContacts} onValueChange={setAutoAlertContacts} />
        </View>
      </View>

      <SectionHeader label="FIRST TRUSTED CONTACT (OPTIONAL)" />
      <View style={styles.group}>
        <InputField
          label="Name"
          placeholder="Contact Name"
          value={contactName}
          onChangeText={setContactName}
        />
        <InputField
          label="Phone"
          placeholder="Phone Number"
          keyboardType="phone-pad"
          value={contactPhone}
          onChangeText={setContactPhone}
        />
        <InputField
          label="Email"
          placeholder="For live emergency map links"
          keyboardType="email-address"
          autoCapitalize="none"
          value={contactEmail}
          onChangeText={setContactEmail}
        />
        <InputField
          label="Relationship"
          placeholder="e.g. Parent, Friend"
          value={relationship}
          onChangeText={setRelationship}
        />
      </View>

      <ActionButton
        title="Save & Continue"
        variant="primary"
        loading={saving}
        onPress={handleContinue}
        style={{ marginTop: 8 }}
      />
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  content: { paddingHorizontal: layout.screenPadding + 2, gap: 10 },
  subtitle: {
    color: colors.textSecondary,
    fontSize: 14,
    lineHeight: 20,
    marginBottom: 8,
  },
  errorBox: {
    backgroundColor: colors.dangerSoft,
    borderColor: colors.dangerBorder,
    borderWidth: 1,
    padding: 12,
    borderRadius: layout.radiusMedium,
    marginBottom: 8,
  },
  errorText: { color: colors.danger, fontSize: 13, fontWeight: "600" },
  group: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: layout.radius,
    padding: 16,
    gap: 12,
  },
  switchRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 4,
    gap: 12,
  },
  switchLabel: { color: colors.text, fontSize: 14, fontWeight: "600", flex: 1 },
  hairline: { height: 1, backgroundColor: colors.border },
});
