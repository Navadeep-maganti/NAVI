import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { apiClient } from "../config/api";
import { CheckinPromptCard } from "../components/CheckinPromptCard";
import { SosCountdownModal } from "../components/SosCountdownModal";
import {
  ActionButton,
  InputField,
  PulseDot,
  ScreenHeader,
  SectionHeader,
  StatusPill,
} from "../components/ui/Primitives";
import { useSafetyStore } from "../store/safetyStore";
import { colors, layout, typography } from "../theme/colors";

interface NotifiedContact {
  name: string;
  phone?: string;
  email?: string;
  channel: string;
  status: "dispatched" | "logged_local" | "failed";
  detail?: string;
}

interface SafetyAlertRecord {
  _id: string;
  type: "checkin" | "manual_sos" | "escalated_emergency";
  status: "pending_checkin" | "resolved_safe" | "escalated" | "cancelled";
  triggerReason: string;
  createdAt: string;
  escalatedAt?: string;
  checkinDeadline?: string;
  notes?: string;
  notifiedContacts?: NotifiedContact[];
}

const STATUS_TONE: Record<string, "warning" | "danger" | "beacon" | "neutral"> = {
  pending_checkin: "warning",
  escalated: "danger",
  resolved_safe: "beacon",
  cancelled: "neutral",
};

export const EmergencyScreen: React.FC = () => {
  const insets = useSafeAreaInsets();
  const { pendingCheckin, sosLoading, triggerSOS, respondToCheckin } = useSafetyStore();
  const [alerts, setAlerts] = useState<SafetyAlertRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [sosNote, setSosNote] = useState("");
  const [sosModalVisible, setSosModalVisible] = useState(false);

  const loadAlerts = async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    try {
      const { data } = await apiClient.get("/api/alerts", { params: { limit: 30 } });
      setAlerts(data.alerts || []);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    loadAlerts();
  }, []);

  const confirmSOS = async () => {
    setSosModalVisible(false);
    await triggerSOS(sosNote.trim() || "Manual SOS from Alerts tab");
    setSosNote("");
    await loadAlerts();
  };

  const handleResolve = async (alertId: string) => {
    try {
      await apiClient.post(`/api/alerts/${alertId}/resolve`);
      await loadAlerts();
    } catch {
      Alert.alert("Error", "Could not resolve emergency alert.");
    }
  };

  const activeEscalation = alerts.find((a) => a.status === "escalated");

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={[
        styles.content,
        { paddingTop: insets.top + 14 },
      ]}
      showsVerticalScrollIndicator={false}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={() => loadAlerts(true)}
          tintColor={colors.primary}
        />
      }
    >
      <ScreenHeader
        eyebrow="NAVI • RESPONSE"
        title="Alerts & SOS"
        subtitle="Active check-ins, dispatch status, and emergency log"
        right={
          <StatusPill
            label={activeEscalation ? "ACTIVE SOS" : pendingCheckin ? "CHECK-IN" : "CALM"}
            tone={activeEscalation ? "danger" : pendingCheckin ? "warning" : "beacon"}
            dot
          />
        }
      />

      {/* 1. Active Pending Check-In */}
      {pendingCheckin && (
        <CheckinPromptCard
          checkin={pendingCheckin}
          onRespond={async (resp, mins) => {
            await respondToCheckin(resp, mins);
            await loadAlerts();
          }}
        />
      )}

      {/* 2. Active Emergency Escalation & Contact Notification Status */}
      {activeEscalation && (
        <View style={styles.escalatedPanel}>
          <View style={styles.escalatedHeader}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 4, marginLeft: -4 }}>
              <PulseDot active color={colors.danger} size={7} />
              <StatusPill label="EMERGENCY ESCALATED" tone="danger" />
            </View>
            <Text style={styles.escalatedTime}>
              {new Date(activeEscalation.escalatedAt || activeEscalation.createdAt).toLocaleTimeString(
                [],
                { hour: "2-digit", minute: "2-digit" }
              )}
            </Text>
          </View>

          <Text style={styles.escalatedTitle}>
            {activeEscalation.triggerReason.replace(/_/g, " ").toUpperCase()}
          </Text>

          <Text style={[typography.eyebrow, { marginTop: 14, marginBottom: 6 }]}>
            CONTACT DISPATCH STATUS
          </Text>
          {!activeEscalation.notifiedContacts?.length ? (
            <Text style={typography.caption}>No active emergency contacts configured.</Text>
          ) : (
            <View style={styles.dispatchList}>
              {activeEscalation.notifiedContacts.map((nc, idx) => (
                <View
                  key={`${nc.name}-${idx}`}
                  style={[styles.contactRow, idx > 0 && styles.contactRowDivider]}
                >
                  <View style={{ flex: 1 }}>
                    <Text style={styles.contactName}>{nc.name}</Text>
                    <Text style={styles.contactMeta}>
                      {nc.channel} • {nc.detail || nc.status}
                    </Text>
                  </View>
                  <StatusPill
                    label={nc.status.replace("_", " ").toUpperCase()}
                    tone={
                      nc.status === "dispatched"
                        ? "beacon"
                        : nc.status === "failed"
                        ? "danger"
                        : "warning"
                    }
                  />
                </View>
              ))}
            </View>
          )}

          <ActionButton
            title="I'm Safe Now — Resolve Emergency"
            variant="beacon"
            onPress={() => handleResolve(activeEscalation._id)}
            style={{ marginTop: 14 }}
          />
        </View>
      )}

      {/* 3. Manual SOS Activation Deck */}
      <View style={styles.sosDeck}>
        <Text style={typography.eyebrow}>MANUAL EMERGENCY DISPATCH</Text>
        <Text style={styles.sosDeckSub}>
          Optionally attach a quick note before initiating the 5-second SOS countdown.
        </Text>
        <InputField
          placeholder="Optional note (e.g. Need pickup near station)"
          value={sosNote}
          onChangeText={setSosNote}
          containerStyle={{ marginTop: 12, marginBottom: 14 }}
        />
        <ActionButton
          title="Activate SOS Emergency"
          variant="danger"
          loading={sosLoading}
          onPress={() => setSosModalVisible(true)}
        />
      </View>

      {/* 4. Alert History Timeline */}
      <SectionHeader
        label="INCIDENT HISTORY"
        right={
          alerts.length > 0 ? (
            <Text style={styles.historyCount}>{alerts.length} events</Text>
          ) : null
        }
      />

      {loading ? (
        <ActivityIndicator color={colors.primary} style={{ marginTop: 20 }} />
      ) : alerts.length === 0 ? (
        <View style={styles.emptyCard}>
          <Text style={typography.caption}>No safety alerts or check-ins recorded yet.</Text>
        </View>
      ) : (
        <View style={styles.historyList}>
          {alerts.map((a, idx) => {
            const tone = STATUS_TONE[a.status] || "neutral";
            const accentColor =
              tone === "danger"
                ? colors.danger
                : tone === "warning"
                ? colors.warning
                : tone === "beacon"
                ? colors.beacon
                : colors.textTertiary;

            return (
              <View
                key={a._id}
                style={[styles.historyRow, idx > 0 && styles.historyRowDivider]}
              >
                <View style={[styles.leftBar, { backgroundColor: accentColor }]} />
                <View style={{ flex: 1 }}>
                  <View style={styles.rowBetween}>
                    <Text style={styles.historyType}>
                      {a.type.replace(/_/g, " ").toUpperCase()}
                    </Text>
                    <StatusPill
                      label={a.status.replace(/_/g, " ").toUpperCase()}
                      tone={tone}
                    />
                  </View>
                  <Text style={styles.historyMeta}>
                    {a.triggerReason.replace(/_/g, " ")} •{" "}
                    {new Date(a.createdAt).toLocaleString()}
                  </Text>
                  {a.notifiedContacts && a.notifiedContacts.length > 0 && (
                    <Text style={styles.historyContacts}>
                      Notified {a.notifiedContacts.length} contact(s) •{" "}
                      {a.notifiedContacts.filter((c) => c.status === "dispatched").length} dispatched
                    </Text>
                  )}
                </View>
              </View>
            );
          })}
        </View>
      )}

      <SosCountdownModal
        visible={sosModalVisible}
        onCancel={() => setSosModalVisible(false)}
        onConfirm={confirmSOS}
      />
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  content: { paddingHorizontal: layout.screenPadding, paddingBottom: 34, gap: 14 },

  escalatedPanel: {
    backgroundColor: "#1A0F12",
    borderColor: colors.dangerBorder,
    borderWidth: 1,
    borderRadius: layout.radius,
    padding: 18,
  },
  escalatedHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  escalatedTime: { color: colors.danger, fontSize: 12, fontWeight: "700" },
  escalatedTitle: {
    color: colors.text,
    fontSize: 18,
    fontWeight: "800",
    marginTop: 10,
  },
  dispatchList: {
    backgroundColor: colors.inset,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: layout.radiusMedium,
    paddingHorizontal: 12,
  },
  contactRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 10,
    gap: 10,
  },
  contactRowDivider: {
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  contactName: { color: colors.text, fontSize: 14, fontWeight: "700" },
  contactMeta: { color: colors.textSecondary, fontSize: 11, marginTop: 2 },

  sosDeck: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: layout.radius,
    padding: 18,
  },
  sosDeckSub: {
    color: colors.textSecondary,
    fontSize: 13,
    lineHeight: 18,
    marginTop: 5,
  },

  historyCount: { color: colors.textSecondary, fontSize: 11, fontWeight: "700" },
  emptyCard: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: layout.radius,
    padding: 20,
    alignItems: "center",
  },
  historyList: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: layout.radius,
    overflow: "hidden",
  },
  historyRow: {
    flexDirection: "row",
    padding: 15,
    gap: 12,
  },
  historyRowDivider: {
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  leftBar: {
    width: 3,
    borderRadius: 2,
  },
  rowBetween: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 8,
  },
  historyType: {
    color: colors.text,
    fontSize: 13,
    fontWeight: "800",
    flex: 1,
  },
  historyMeta: {
    color: colors.textSecondary,
    fontSize: 12,
    marginTop: 5,
  },
  historyContacts: {
    color: colors.primary,
    fontSize: 11,
    fontWeight: "700",
    marginTop: 4,
  },
});
