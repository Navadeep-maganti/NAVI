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
import {
  ActionButton,
  ScreenHeader,
  SectionHeader,
  StatusPill,
} from "../components/ui/Primitives";
import { apiClient } from "../config/api";
import { colors, layout, typography } from "../theme/colors";

interface RegularPlace {
  clusterId: number;
  latitude: number;
  longitude: number;
  visitCount: number;
  distinctDays?: number;
  peakHours?: number[];
  boundary?: { radius95Metres?: number };
}

interface RoutineRoute {
  fromClusterId: number;
  toClusterId: number;
  transitionCount: number;
}

interface BehaviorProfile {
  learnedAt: string;
  profileVersion?: string;
  dataSufficiency?: {
    minimumPoints: number;
    observedPoints: number;
    minimumSpanDays: number;
    observedSpanDays: number;
  };
  regularPlaces: RegularPlace[];
  routineRoutes: RoutineRoute[];
  activityPatterns?: {
    hourlyActivity?: Record<string, number>;
    peakHours?: number[];
    peakWeekdays?: number[];
  };
  movementBaseline?: {
    meanSpeedMps?: number;
    speed95Mps?: number;
  };
  noiseSummary?: { count: number; percentage: number };
}

interface SafetyAlertItem {
  _id: string;
  type: string;
  status: string;
  triggerReason: string;
  createdAt: string;
  decisionSnapshot?: { contextualRiskLevel?: string; contextualRiskScore?: number };
}

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

export const InsightsScreen: React.FC<{ embedded?: boolean }> = ({ embedded = false }) => {
  const insets = useSafeAreaInsets();
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [adapting, setAdapting] = useState(false);

  const [profileReady, setProfileReady] = useState(false);
  const [sufficiency, setSufficiency] = useState<BehaviorProfile["dataSufficiency"] | null>(null);
  const [profile, setProfile] = useState<BehaviorProfile | null>(null);
  const [alerts, setAlerts] = useState<SafetyAlertItem[]>([]);

  const loadInsights = async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    try {
      const [profRes, alertRes] = await Promise.allSettled([
        apiClient.get("/api/ml/behavior-profile"),
        apiClient.get("/api/alerts", { params: { limit: 15 } }),
      ]);

      if (profRes.status === "fulfilled") {
        const d = profRes.value.data;
        setProfileReady(Boolean(d.profileReady));
        setProfile(d.profile || null);
        setSufficiency(d.profile?.dataSufficiency || d.dataSufficiency || null);
      }
      if (alertRes.status === "fulfilled") {
        setAlerts(alertRes.value.data?.alerts || []);
      }
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    loadInsights();
  }, []);

  const handleAdaptNow = async () => {
    setAdapting(true);
    try {
      const { data } = await apiClient.post("/api/ml/behavior-profile/adapt?days=30", {});
      if (data.profileReady) {
        setProfileReady(true);
        setProfile(data.profile);
        setSufficiency(data.profile?.dataSufficiency || null);
      } else {
        setSufficiency(data.dataSufficiency || null);
        Alert.alert(
          "Still Learning",
          `Need 50+ points across 7+ days (currently ${data.dataSufficiency?.observedPoints ?? 0} pts / ${data.dataSufficiency?.observedSpanDays ?? 0} days).`
        );
      }
    } catch {
      Alert.alert("Unavailable", "ML service could not be reached right now.");
    } finally {
      setAdapting(false);
    }
  };

  if (loading) {
    return (
      <View style={[styles.container, { justifyContent: "center", alignItems: "center" }]}>
        <ActivityIndicator color={colors.primary} size="large" />
      </View>
    );
  }

  const hourly = profile?.activityPatterns?.hourlyActivity || {};
  const maxHourCount = Math.max(1, ...Object.values(hourly).map(Number));
  const ptsProgress = sufficiency
    ? Math.min(1, sufficiency.observedPoints / Math.max(1, sufficiency.minimumPoints))
    : 0;
  const daysProgress = sufficiency
    ? Math.min(1, sufficiency.observedSpanDays / Math.max(1, sufficiency.minimumSpanDays))
    : 0;
  const peakWeekdays = profile?.activityPatterns?.peakWeekdays || [];

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={[
        styles.content,
        { paddingTop: embedded ? 18 : insets.top + 14 },
      ]}
      showsVerticalScrollIndicator={false}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={() => loadInsights(true)}
          tintColor={colors.primary}
        />
      }
    >
      {!embedded && (
        <ScreenHeader
          eyebrow="NAVI • TELEMETRY"
          title="Behavioral Insights"
          subtitle="Personalized movement baselines learned over time"
        />
      )}

      {/* 1. Behavioral Model Status */}
      <View style={styles.panel}>
        <View style={styles.rowBetween}>
          <View>
            <Text style={typography.eyebrow}>ADAPTIVE MODEL</Text>
            <Text style={styles.panelTitle}>
              {profileReady ? "Baseline Calibrated" : "Collecting Routine Data"}
            </Text>
          </View>
          <StatusPill
            label={profileReady ? "READY" : "LEARNING"}
            tone={profileReady ? "beacon" : "warning"}
            dot
          />
        </View>

        {sufficiency && (
          <View style={styles.progressGrid}>
            <View style={styles.progressItem}>
              <View style={styles.rowBetween}>
                <Text style={styles.progressLabel}>Samples</Text>
                <Text style={styles.progressValue}>
                  {sufficiency.observedPoints} / {sufficiency.minimumPoints}
                </Text>
              </View>
              <View style={styles.progressTrack}>
                <View style={[styles.progressFill, { width: `${Math.round(ptsProgress * 100)}%` }]} />
              </View>
            </View>

            <View style={styles.progressItem}>
              <View style={styles.rowBetween}>
                <Text style={styles.progressLabel}>Span</Text>
                <Text style={styles.progressValue}>
                  {sufficiency.observedSpanDays} / {sufficiency.minimumSpanDays}d
                </Text>
              </View>
              <View style={styles.progressTrack}>
                <View
                  style={[
                    styles.progressFill,
                    { width: `${Math.round(daysProgress * 100)}%`, backgroundColor: colors.beacon },
                  ]}
                />
              </View>
            </View>
          </View>
        )}

        {profile?.learnedAt && (
          <Text style={styles.metaText}>
            Updated {new Date(profile.learnedAt).toLocaleString()} • {profile.profileVersion || "dbscan-v1"}
          </Text>
        )}

        <ActionButton
          title="Run Adaptive Re-Clustering"
          variant="primary"
          loading={adapting}
          onPress={handleAdaptNow}
          style={{ marginTop: 14 }}
        />
      </View>

      {/* 2. 24h Rhythm Chart */}
      <SectionHeader label="HOURLY ACTIVITY RHYTHM" />
      <View style={styles.panel}>
        {Object.keys(hourly).length === 0 ? (
          <Text style={typography.caption}>
            Hourly movement distribution appears once your baseline profile is calibrated.
          </Text>
        ) : (
          <>
            <View style={styles.chartWell}>
              <View style={styles.barChart}>
                {Array.from({ length: 24 }, (_, h) => {
                  const count = Number(hourly[String(h)] || 0);
                  const heightPct = Math.max(8, Math.round((count / maxHourCount) * 100));
                  const isPeak = profile?.activityPatterns?.peakHours?.includes(h);
                  return (
                    <View key={h} style={styles.barCol}>
                      <View
                        style={[
                          styles.bar,
                          {
                            height: `${heightPct}%`,
                            backgroundColor: isPeak ? colors.beacon : colors.primary,
                            opacity: count > 0 ? (isPeak ? 1 : 0.72) : 0.14,
                          },
                        ]}
                      />
                    </View>
                  );
                })}
              </View>
              <View style={styles.axisRow}>
                {["00h", "06h", "12h", "18h", "23h"].map((tick) => (
                  <Text key={tick} style={styles.axisText}>
                    {tick}
                  </Text>
                ))}
              </View>
            </View>

            <View style={styles.weekdayRow}>
              {WEEKDAYS.map((day, idx) => {
                const active = peakWeekdays.includes(idx);
                return (
                  <View key={day} style={[styles.dayChip, active && styles.dayChipActive]}>
                    <Text style={[styles.dayText, active && styles.dayTextActive]}>{day}</Text>
                  </View>
                );
              })}
            </View>
          </>
        )}
      </View>

      {/* 3. Familiar Places */}
      <SectionHeader
        label="FAMILIAR CLUSTERS"
        right={
          profile?.regularPlaces?.length ? (
            <Text style={styles.rightCount}>{profile.regularPlaces.length} places</Text>
          ) : null
        }
      />
      <View style={styles.listCard}>
        {!profile?.regularPlaces?.length ? (
          <Text style={typography.caption}>
            No regular clusters learned yet (requires 7+ days of GPS history).
          </Text>
        ) : (
          profile.regularPlaces.slice(0, 6).map((p, idx) => (
            <View
              key={p.clusterId}
              style={[styles.clusterRow, idx > 0 && styles.rowDivider]}
            >
              <View style={styles.clusterBadge}>
                <Text style={styles.clusterBadgeText}>P{p.clusterId}</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.itemTitle}>
                  Zone #{p.clusterId} • {p.visitCount} visits
                  {p.distinctDays ? ` (${p.distinctDays}d)` : ""}
                </Text>
                <Text style={styles.metaText}>
                  {p.latitude.toFixed(4)}, {p.longitude.toFixed(4)} • Radius{" "}
                  {p.boundary?.radius95Metres ?? "?"}m
                  {p.peakHours?.length ? ` • Peak ${p.peakHours.join(", ")}h` : ""}
                </Text>
              </View>
            </View>
          ))
        )}
      </View>

      {/* 4. Routine Routes */}
      <SectionHeader label="COMMON CORRIDORS" />
      <View style={styles.listCard}>
        {profile?.movementBaseline && (
          <View style={styles.speedStrip}>
            <Text style={styles.speedMetric}>
              Avg {((profile.movementBaseline.meanSpeedMps ?? 0) * 3.6).toFixed(1)} km/h
            </Text>
            <Text style={styles.speedMetric}>
              95th {((profile.movementBaseline.speed95Mps ?? 0) * 3.6).toFixed(1)} km/h
            </Text>
          </View>
        )}
        {!profile?.routineRoutes?.length ? (
          <Text style={typography.caption}>
            No recurring place-to-place corridors detected yet.
          </Text>
        ) : (
          profile.routineRoutes.slice(0, 6).map((r, i) => (
            <View
              key={`${r.fromClusterId}-${r.toClusterId}-${i}`}
              style={[styles.routeRow, i > 0 && styles.rowDivider]}
            >
              <View style={styles.routeEnd}>
                <Text style={styles.routeCode}>P{r.fromClusterId}</Text>
                <Text style={styles.routeArrow}>→</Text>
                <Text style={styles.routeCode}>P{r.toClusterId}</Text>
              </View>
              <StatusPill label={`${r.transitionCount} TRIPS`} tone="neutral" />
            </View>
          ))
        )}
      </View>

      {/* 5. Unusual Activity Summary */}
      <SectionHeader label="ANOMALY & ALERT LOG" />
      <View style={styles.listCard}>
        {profile?.noiseSummary && (
          <View style={styles.noiseBanner}>
            <Text style={styles.noiseText}>
              Non-routine samples: {profile.noiseSummary.count} ({profile.noiseSummary.percentage}%)
            </Text>
          </View>
        )}
        {alerts.length === 0 ? (
          <Text style={typography.caption}>No safety check-ins or emergency alerts recorded.</Text>
        ) : (
          alerts.slice(0, 6).map((a, idx) => (
            <View key={a._id} style={[styles.alertRow, idx > 0 && styles.rowDivider]}>
              <View style={styles.rowBetween}>
                <Text style={styles.itemTitle}>{a.type.replace(/_/g, " ").toUpperCase()}</Text>
                <StatusPill
                  label={a.status.replace(/_/g, " ").toUpperCase()}
                  tone={
                    a.status === "escalated"
                      ? "danger"
                      : a.status === "pending_checkin"
                      ? "warning"
                      : "beacon"
                  }
                />
              </View>
              <Text style={styles.metaText}>
                {a.triggerReason}
                {a.decisionSnapshot?.contextualRiskLevel
                  ? ` • ${a.decisionSnapshot.contextualRiskLevel} risk`
                  : ""}{" "}
                • {new Date(a.createdAt).toLocaleString()}
              </Text>
            </View>
          ))
        )}
      </View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  content: { paddingHorizontal: layout.screenPadding, paddingBottom: 34, gap: 12 },

  panel: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: layout.radius,
    padding: 18,
  },
  rowBetween: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 8,
  },
  panelTitle: {
    color: colors.text,
    fontSize: 18,
    fontWeight: "800",
    marginTop: 4,
  },
  progressGrid: {
    flexDirection: "row",
    gap: 12,
    marginTop: 14,
    marginBottom: 8,
  },
  progressItem: { flex: 1, gap: 6 },
  progressLabel: { color: colors.textSecondary, fontSize: 11, fontWeight: "600" },
  progressValue: { color: colors.text, fontSize: 11, fontWeight: "800" },
  progressTrack: {
    height: 6,
    borderRadius: 3,
    backgroundColor: colors.inset,
    overflow: "hidden",
  },
  progressFill: {
    height: "100%",
    borderRadius: 3,
    backgroundColor: colors.primary,
  },
  metaText: {
    color: colors.textSecondary,
    fontSize: 12,
    lineHeight: 17,
    marginTop: 3,
  },

  chartWell: {
    backgroundColor: colors.inset,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: layout.radiusMedium,
    padding: 12,
  },
  barChart: {
    flexDirection: "row",
    alignItems: "flex-end",
    height: 82,
    gap: 3,
  },
  barCol: { flex: 1, height: "100%", justifyContent: "flex-end" },
  bar: { borderRadius: 2, width: "100%" },
  axisRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: 8,
    paddingTop: 6,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  axisText: { color: colors.textTertiary, fontSize: 10, fontWeight: "700" },

  weekdayRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: 6,
    marginTop: 12,
  },
  dayChip: {
    flex: 1,
    alignItems: "center",
    paddingVertical: 7,
    borderRadius: layout.radiusSmall,
    backgroundColor: colors.inset,
    borderWidth: 1,
    borderColor: colors.border,
  },
  dayChipActive: {
    backgroundColor: colors.primarySoft,
    borderColor: "rgba(230,222,200,0.35)",
  },
  dayText: { color: colors.textTertiary, fontSize: 11, fontWeight: "700" },
  dayTextActive: { color: colors.primary, fontWeight: "800" },

  rightCount: { color: colors.textSecondary, fontSize: 11, fontWeight: "700" },
  listCard: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: layout.radius,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  rowDivider: {
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  clusterRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 10,
  },
  clusterBadge: {
    width: 36,
    height: 36,
    borderRadius: 12,
    backgroundColor: colors.primarySoft,
    borderWidth: 1,
    borderColor: "rgba(230,222,200,0.22)",
    alignItems: "center",
    justifyContent: "center",
  },
  clusterBadgeText: { color: colors.primary, fontSize: 12, fontWeight: "800" },
  itemTitle: { color: colors.text, fontSize: 14, fontWeight: "700" },

  speedStrip: {
    flexDirection: "row",
    justifyContent: "space-between",
    backgroundColor: colors.inset,
    borderRadius: layout.radiusSmall,
    paddingHorizontal: 12,
    paddingVertical: 8,
    marginBottom: 8,
  },
  speedMetric: { color: colors.textSecondary, fontSize: 12, fontWeight: "700" },
  routeRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 10,
  },
  routeEnd: { flexDirection: "row", alignItems: "center", gap: 8 },
  routeCode: { color: colors.text, fontSize: 14, fontWeight: "800" },
  routeArrow: { color: colors.primary, fontSize: 15, fontWeight: "800" },

  noiseBanner: {
    backgroundColor: colors.inset,
    borderRadius: layout.radiusSmall,
    paddingHorizontal: 12,
    paddingVertical: 8,
    marginBottom: 8,
  },
  noiseText: { color: colors.textSecondary, fontSize: 12, fontWeight: "600" },
  alertRow: { paddingVertical: 10 },
});
