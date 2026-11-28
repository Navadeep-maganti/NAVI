import React, { useState } from "react";
import { StyleSheet, Text, TextInput, TouchableOpacity, View } from "react-native";
import { PendingCheckin } from "../store/safetyStore";
import { colors, layout, typography } from "../theme/colors";
import { ActionButton, StatusPill } from "./ui/Primitives";

type Props = {
  checkin: PendingCheckin;
  onRespond: (response: "safe" | "need_help", safeDurationMinutes?: number) => Promise<void>;
};

const QUICK_DURATIONS = [45, 120, 240];

export const CheckinPromptCard: React.FC<Props> = ({ checkin, onRespond }) => {
  const [durationText, setDurationText] = useState("45");
  const [submitting, setSubmitting] = useState<"safe" | "need_help" | null>(null);

  const parsedMinutes = () => {
    const n = Number(durationText);
    if (!Number.isFinite(n) || n < 5) return 45;
    return Math.min(720, Math.round(n));
  };

  const handleAction = async (resp: "safe" | "need_help") => {
    setSubmitting(resp);
    try {
      await onRespond(resp, resp === "safe" ? parsedMinutes() : undefined);
    } finally {
      setSubmitting(null);
    }
  };

  return (
    <View style={styles.card}>
      <View style={styles.topRow}>
        <StatusPill label="CHECK-IN REQUIRED" tone="warning" dot />
        <Text style={styles.deadline}>
          Due {new Date(checkin.checkinDeadline).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
        </Text>
      </View>

      <Text style={styles.title}>Are you okay right now?</Text>
      <Text style={styles.sub}>
        Contextual risk is {checkin.contextualRiskLevel.toLowerCase()}. Confirm you&apos;re safe or request help immediately.
      </Text>

      <Text style={[typography.eyebrow, { marginTop: 14, marginBottom: 8 }]}>
        PAUSE CHECK-INS HERE FOR
      </Text>

      <View style={styles.durationRow}>
        {QUICK_DURATIONS.map((m) => {
          const active = Number(durationText) === m;
          return (
            <TouchableOpacity
              key={m}
              activeOpacity={0.8}
              style={[styles.chip, active && styles.chipActive]}
              onPress={() => setDurationText(String(m))}
            >
              <Text style={[styles.chipText, active && styles.chipTextActive]}>
                {m >= 60 ? `${m / 60}h` : `${m}m`}
              </Text>
            </TouchableOpacity>
          );
        })}
        <View style={styles.customInputWrap}>
          <TextInput
            style={styles.input}
            keyboardType="number-pad"
            value={durationText}
            onChangeText={setDurationText}
            placeholder="45"
            placeholderTextColor={colors.textTertiary}
          />
          <Text style={styles.unit}>min</Text>
        </View>
      </View>

      <View style={styles.actions}>
        <ActionButton
          title={`I'm Safe (${parsedMinutes()}m)`}
          variant="beacon"
          loading={submitting === "safe"}
          disabled={submitting !== null}
          onPress={() => handleAction("safe")}
          style={{ flex: 1.2 }}
        />
        <ActionButton
          title="Need Help"
          variant="danger"
          loading={submitting === "need_help"}
          disabled={submitting !== null}
          onPress={() => handleAction("need_help")}
          style={{ flex: 1 }}
        />
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    backgroundColor: "#17140E",
    borderColor: colors.warningBorder,
    borderWidth: 1,
    borderRadius: layout.radius,
    padding: 18,
  },
  topRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 12,
  },
  deadline: {
    color: colors.warning,
    fontSize: 12,
    fontWeight: "700",
  },
  title: {
    color: colors.text,
    fontSize: 19,
    fontWeight: "800",
    letterSpacing: -0.3,
  },
  sub: {
    color: colors.textSecondary,
    fontSize: 13,
    lineHeight: 19,
    marginTop: 5,
  },
  durationRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 16,
  },
  chip: {
    borderWidth: 1,
    borderColor: colors.borderStrong,
    backgroundColor: colors.inset,
    borderRadius: layout.radiusSmall,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  chipActive: {
    backgroundColor: colors.warning,
    borderColor: colors.warning,
  },
  chipText: {
    color: colors.textSecondary,
    fontSize: 12,
    fontWeight: "700",
  },
  chipTextActive: {
    color: colors.primaryText,
    fontWeight: "800",
  },
  customInputWrap: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: colors.inset,
    borderColor: colors.borderStrong,
    borderWidth: 1,
    borderRadius: layout.radiusSmall,
    paddingHorizontal: 10,
    paddingVertical: 5,
    marginLeft: "auto",
  },
  input: {
    color: colors.text,
    fontSize: 13,
    fontWeight: "700",
    minWidth: 32,
    textAlign: "center",
    padding: 0,
  },
  unit: {
    color: colors.textTertiary,
    fontSize: 11,
    fontWeight: "600",
    marginLeft: 2,
  },
  actions: {
    flexDirection: "row",
    gap: 10,
  },
});
