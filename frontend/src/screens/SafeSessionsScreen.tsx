import React, { useEffect, useState } from "react";
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { AppIcon, IconName } from "../components/AppIcon";
import {
  ActionButton,
  InputField,
  PulseDot,
  ScreenHeader,
  SectionHeader,
  SegmentedControl,
  StatusPill,
} from "../components/ui/Primitives";
import { useSafetyStore } from "../store/safetyStore";
import { colors, layout, typography } from "../theme/colors";

const ACTIVITIES: Array<{ key: string; label: string; icon: IconName }> = [
  { key: "commute", label: "Commute", icon: "location" },
  { key: "jogging", label: "Jogging", icon: "activity" },
  { key: "cycling", label: "Cycling", icon: "map" },
  { key: "night_shift", label: "Night Shift", icon: "clock" },
  { key: "traveling", label: "Traveling", icon: "shield" },
  { key: "social_event", label: "Social", icon: "contacts" },
];

const DURATIONS = [
  { label: "30m", value: 30 },
  { label: "1h", value: 60 },
  { label: "2h", value: 120 },
  { label: "4h", value: 240 },
];

export const SafeSessionsScreen: React.FC<{ embedded?: boolean }> = ({ embedded = false }) => {
  const insets = useSafeAreaInsets();
  const {
    activeSession,
    historyLocations,
    startSafeSession,
    endSafeSession,
    fetchHistory,
    refreshDashboard,
  } = useSafetyStore();

  const [activity, setActivity] = useState("commute");
  const [duration, setDuration] = useState(60);
  const [label, setLabel] = useState("");
  const [hoursFilter, setHoursFilter] = useState(24);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    refreshDashboard(true);
    fetchHistory(hoursFilter);
  }, [hoursFilter]);

  const handleStart = async () => {
    setSubmitting(true);
    await startSafeSession({
      activityType: activity,
      label: label.trim() || undefined,
      durationMinutes: duration,
    });
    setLabel("");
    setSubmitting(false);
  };

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={[
        styles.content,
        { paddingTop: embedded ? 18 : insets.top + 14 },
      ]}
      showsVerticalScrollIndicator={false}
    >
      {!embedded && (
        <ScreenHeader
          eyebrow="NAVI • SAFE SESSIONS"
          title="Safe Sessions"
          subtitle="Declare an activity so expected routes or hours won't trigger false alerts"
        />
      )}

      {activeSession ? (
        <View style={styles.activeCard}>
          <View style={styles.activeTop}>
            <View style={styles.activeBadgeRow}>
              <PulseDot active color={colors.beacon} size={7} />
              <StatusPill label="ACTIVE SESSION" tone="beacon" />
            </View>
            <Text style={styles.endTime}>
              Ends{" "}
              {new Date(activeSession.endsAt).toLocaleTimeString([], {
                hour: "2-digit",
                minute: "2-digit",
              })}
            </Text>
          </View>

          <Text style={styles.activeTitle}>
            {activeSession.activityType.replace("_", " ").toUpperCase()}
          </Text>
          {activeSession.label ? (
            <Text style={styles.activeNote}>{activeSession.label}</Text>
          ) : null}

          <ActionButton
            title="End Safe Session"
            variant="danger"
            onPress={() => endSafeSession(activeSession._id)}
            style={{ marginTop: 16 }}
          />
        </View>
      ) : (
        <View style={styles.composerCard}>
          <Text style={typography.eyebrow}>START DECLARED ACTIVITY</Text>
          <Text style={styles.composerSub}>
            Tell NAVI what you&apos;re up to so movement speed and timing stay calibrated.
          </Text>

          <View style={styles.activityGrid}>
            {ACTIVITIES.map((act) => {
              const selected = activity === act.key;
              return (
                <TouchableOpacity
                  key={act.key}
                  activeOpacity={0.8}
                  style={[styles.activityTile, selected && styles.activityTileActive]}
                  onPress={() => setActivity(act.key)}
                >
                  <AppIcon
                    name={act.icon}
                    color={selected ? colors.primaryText : colors.textSecondary}
                    size={16}
                  />
                  <Text
                    style={[styles.activityLabel, selected && styles.activityLabelActive]}
                    numberOfLines={1}
                  >
                    {act.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          <Text style={[typography.eyebrow, { marginTop: 14, marginBottom: 8 }]}>DURATION</Text>
          <SegmentedControl<number>
            options={DURATIONS}
            value={duration}
            onChange={setDuration}
          />

          <InputField
            placeholder="Optional note (e.g. Evening walk in park)"
            value={label}
            onChangeText={setLabel}
            containerStyle={{ marginTop: 12, marginBottom: 14 }}
          />

          <ActionButton
            title="Start Safe Session"
            variant="primary"
            loading={submitting}
            onPress={handleStart}
          />
        </View>
      )}

      {/* Chronological Movement Timeline */}
      <SectionHeader
        label="MOVEMENT LOG"
        style={{ marginTop: 6 }}
        right={
          <View style={styles.windowPills}>
            {[24, 168].map((h) => {
              const active = hoursFilter === h;
              return (
                <TouchableOpacity
                  key={h}
                  activeOpacity={0.8}
                  style={[styles.windowBtn, active && styles.windowBtnActive]}
                  onPress={() => setHoursFilter(h)}
                >
                  <Text style={[styles.windowText, active && styles.windowTextActive]}>
                    {h === 24 ? "24H" : "7D"}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        }
      />

      {historyLocations.length === 0 ? (
        <View style={styles.emptyBox}>
          <Text style={typography.caption}>No recorded checkpoints in this window yet.</Text>
        </View>
      ) : (
        <View style={styles.timelineWrap}>
          {historyLocations.slice(0, 30).map((pt, idx) => {
            const isLast = idx === Math.min(historyLocations.length, 30) - 1;
            const date = new Date(pt.recordedAt);
            return (
              <View key={pt._id || `${pt.recordedAt}-${idx}`} style={styles.timelineRow}>
                <View style={styles.timelineRail}>
                  <View style={[styles.timelineDot, idx === 0 && styles.timelineDotLatest]} />
                  {!isLast && <View style={styles.timelineLine} />}
                </View>

                <View style={styles.timelineCard}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.coord}>
                      {pt.latitude.toFixed(5)}, {pt.longitude.toFixed(5)}
                    </Text>
                    <Text style={styles.timeMeta}>
                      {date.toLocaleDateString([], { month: "short", day: "numeric" })} •{" "}
                      {date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                    </Text>
                  </View>
                  <View style={styles.speedPill}>
                    <Text style={styles.speedText}>
                      {((pt.speed ?? 0) * 3.6).toFixed(1)} km/h
                    </Text>
                    <Text style={styles.accText}>±{Math.round(pt.accuracy ?? 10)}m</Text>
                  </View>
                </View>
              </View>
            );
          })}
        </View>
      )}
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  content: { paddingHorizontal: layout.screenPadding, paddingBottom: 34, gap: 14 },

  activeCard: {
    backgroundColor: colors.surface,
    borderColor: colors.beaconBorder,
    borderWidth: 1,
    borderRadius: layout.radius,
    padding: 18,
  },
  activeTop: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  activeBadgeRow: { flexDirection: "row", alignItems: "center", gap: 4, marginLeft: -4 },
  endTime: { color: colors.beacon, fontSize: 12, fontWeight: "700" },
  activeTitle: { color: colors.text, fontSize: 21, fontWeight: "800", marginTop: 10 },
  activeNote: { color: colors.textSecondary, fontSize: 13, marginTop: 4 },

  composerCard: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: layout.radius,
    padding: 18,
  },
  composerSub: {
    color: colors.textSecondary,
    fontSize: 13,
    lineHeight: 18,
    marginTop: 5,
    marginBottom: 14,
  },
  activityGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  activityTile: {
    width: "31.5%",
    flexGrow: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    backgroundColor: colors.inset,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: layout.radiusSmall,
    paddingHorizontal: 10,
    paddingVertical: 11,
  },
  activityTileActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  activityLabel: {
    color: colors.textSecondary,
    fontSize: 12,
    fontWeight: "700",
    flexShrink: 1,
  },
  activityLabelActive: {
    color: colors.primaryText,
    fontWeight: "800",
  },

  windowPills: { flexDirection: "row", gap: 6 },
  windowBtn: {
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderRadius: layout.radiusPill,
    backgroundColor: colors.inset,
    borderWidth: 1,
    borderColor: colors.border,
  },
  windowBtnActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  windowText: { color: colors.textSecondary, fontSize: 11, fontWeight: "800" },
  windowTextActive: { color: colors.primaryText },

  emptyBox: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: layout.radius,
    padding: 18,
    alignItems: "center",
  },
  timelineWrap: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: layout.radius,
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  timelineRow: { flexDirection: "row", gap: 12 },
  timelineRail: { width: 14, alignItems: "center" },
  timelineDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.textTertiary,
    marginTop: 14,
  },
  timelineDotLatest: {
    backgroundColor: colors.beacon,
    width: 10,
    height: 10,
    borderRadius: 5,
    marginTop: 13,
  },
  timelineLine: {
    flex: 1,
    width: 1,
    backgroundColor: colors.border,
    marginTop: 4,
  },
  timelineCard: {
    flex: 1,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  coord: { color: colors.text, fontSize: 13, fontWeight: "700" },
  timeMeta: { color: colors.textSecondary, fontSize: 11, marginTop: 2 },
  speedPill: { alignItems: "flex-end" },
  speedText: { color: colors.primary, fontSize: 13, fontWeight: "800" },
  accText: { color: colors.textTertiary, fontSize: 10, marginTop: 2 },
});
