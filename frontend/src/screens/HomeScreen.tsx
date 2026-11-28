import React, { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Animated,
  Alert,
  Easing,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { CompositeNavigationProp, useNavigation } from "@react-navigation/native";
import { BottomTabNavigationProp } from "@react-navigation/bottom-tabs";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { CheckinPromptCard } from "../components/CheckinPromptCard";
import { SosCountdownModal } from "../components/SosCountdownModal";
import { AppIcon } from "../components/AppIcon";
import { ActionButton, PulseDot, StatusPill, ToggleSwitch } from "../components/ui/Primitives";
import { MainStackParamList, MainTabParamList } from "../navigation/types";
import {
  fetchCurrentLocation,
  startForegroundMonitoring,
  stopForegroundMonitoring,
} from "../services/locationTracker";
import { useAuthStore } from "../store/authStore";
import { useSafetyStore } from "../store/safetyStore";
import { colors, layout, typography } from "../theme/colors";

type HomeNavProp = CompositeNavigationProp<
  BottomTabNavigationProp<MainTabParamList, "Dashboard">,
  NativeStackNavigationProp<MainStackParamList>
>;

const RISK_META: Record<
  string,
  { color: string; tone: "beacon" | "info" | "warning" | "danger"; headline: string; sub: string }
> = {
  low: {
    color: colors.beacon,
    tone: "beacon",
    headline: "All Clear",
    sub: "Surroundings match your familiar routine",
  },
  moderate: {
    color: colors.primary,
    tone: "info",
    headline: "Stay Aware",
    sub: "Mild contextual factors detected nearby",
  },
  elevated: {
    color: colors.warning,
    tone: "warning",
    headline: "Elevated Watch",
    sub: "Unusual pattern or higher-risk environment",
  },
  critical: {
    color: colors.danger,
    tone: "danger",
    headline: "Critical Alert",
    sub: "High contextual risk — check-in recommended",
  },
};

const formatDistance = (metres: number) =>
  metres >= 1000 ? `${(metres / 1000).toFixed(2)} km` : `${metres} m`;

const formatFactor = (raw: string) =>
  raw
    .replace(/_/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase());

const getTimeGreeting = () => {
  const hour = new Date().getHours();
  if (hour < 5) return "Good night";
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
};

export const HomeScreen: React.FC = () => {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<HomeNavProp>();
  const { token, user } = useAuthStore();
  const {
    currentLocation,
    isMonitoring,
    socketConnected,
    safetyStatus,
    todaySummary,
    activeSessionType,
    liveShareActive,
    pendingCheckin,
    travelPrompt,
    travelStatus,
    sosLoading,
    lastSosMessage,
    setMonitoring,
    connectSocket,
    disconnectSocket,
    refreshDashboard,
    sendLocationAndAssess,
    triggerSOS,
    respondToCheckin,
    respondToTravelPrompt,
  } = useSafetyStore();

  const [pullRefreshing, setPullRefreshing] = useState(false);
  const [sosModalVisible, setSosModalVisible] = useState(false);

  const ringAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (token) connectSocket(token);
    refreshDashboard(true);
    fetchCurrentLocation().then((loc) => loc && sendLocationAndAssess(loc));
    return () => {
      stopForegroundMonitoring();
      disconnectSocket();
    };
  }, [token]);

  useEffect(() => {
    if (!isMonitoring) {
      ringAnim.setValue(0);
      return;
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(ringAnim, {
          toValue: 1,
          duration: 1800,
          easing: Easing.out(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.timing(ringAnim, {
          toValue: 0,
          duration: 1400,
          easing: Easing.in(Easing.ease),
          useNativeDriver: true,
        }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [isMonitoring, ringAnim]);

  const handleToggleMonitoring = async (next: boolean) => {
    if (next) {
      const started = await startForegroundMonitoring((pt) => sendLocationAndAssess(pt));
      if (!started) {
        Alert.alert(
          "Location Permission Needed",
          "Enable location access in Settings to start live monitoring."
        );
        return;
      }
      setMonitoring(true);
    } else {
      stopForegroundMonitoring();
      setMonitoring(false);
    }
  };

  const handleRefreshNow = async () => {
    setPullRefreshing(true);
    try {
      const loc = await fetchCurrentLocation();
      if (loc) await sendLocationAndAssess(loc);
      else await refreshDashboard(true);
    } finally {
      setPullRefreshing(false);
    }
  };

  const riskLevel = safetyStatus?.contextualRiskLevel || "low";
  const meta = RISK_META[riskLevel] || RISK_META.low;
  const riskScore = safetyStatus ? Math.round(safetyStatus.contextualRiskScore * 100) : null;
  const firstName = user?.name?.split(" ")[0] || "there";
  const ringHaloScale = ringAnim.interpolate({ inputRange: [0, 1], outputRange: [1, 1.15] });
  const ringHaloOpacity = ringAnim.interpolate({ inputRange: [0, 1], outputRange: [0.35, 0.04] });

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={[
        styles.content,
        { paddingTop: insets.top + 14, paddingBottom: 28 },
      ]}
      showsVerticalScrollIndicator={false}
      refreshControl={
        <RefreshControl
          refreshing={pullRefreshing}
          onRefresh={handleRefreshNow}
          tintColor={colors.primary}
        />
      }
    >
      {/* Top Watch Bar */}
      <View style={styles.topBar}>
        <View style={{ flex: 1 }}>
          <View style={styles.brandChipRow}>
            <PulseDot active={isMonitoring} color={isMonitoring ? colors.beacon : colors.textTertiary} size={6} />
            <Text style={styles.brandKicker}>
              NAVI WATCH • {isMonitoring ? (socketConnected ? "LIVE" : "SYNCING") : "STANDBY"}
            </Text>
          </View>
          <Text style={styles.greeting}>
            {getTimeGreeting()}, {firstName}
          </Text>
        </View>

        <TouchableOpacity
          accessibilityLabel="Open settings"
          activeOpacity={0.8}
          style={styles.settingsBtn}
          onPress={() => navigation.navigate("Settings")}
        >
          <AppIcon name="settings" color={colors.text} size={19} />
        </TouchableOpacity>
      </View>

      {/* Priority Check-In & Travel Prompts */}
      {pendingCheckin && (
        <CheckinPromptCard checkin={pendingCheckin} onRespond={respondToCheckin} />
      )}

      {travelPrompt && (
        <View style={styles.travelCard}>
          <StatusPill label="TRAVEL DETECTED" tone="info" dot />
          <Text style={styles.travelTitle}>
            About {travelPrompt.distanceKm} km from your usual area
          </Text>
          <Text style={styles.travelSub}>
            Enable Travel Mode so temporary hotel and transit stays adapt smoothly without false alerts.
          </Text>
          <View style={styles.travelActions}>
            <ActionButton
              title="Yes, Traveling"
              variant="primary"
              onPress={() => respondToTravelPrompt(true)}
              style={{ flex: 1.3, paddingVertical: 11 }}
            />
            <ActionButton
              title="Stay Home Mode"
              variant="ghost"
              onPress={() => respondToTravelPrompt(false)}
              style={{ flex: 1, paddingVertical: 11 }}
            />
          </View>
        </View>
      )}

      {lastSosMessage && (
        <View style={styles.feedbackPill}>
          <AppIcon name="shield" color={colors.primary} size={16} />
          <Text style={styles.feedbackText}>{lastSosMessage}</Text>
        </View>
      )}

      {/* Architectural Safety Posture Hero */}
      <View style={styles.heroPanel}>
        <View style={styles.heroMainRow}>
          <View style={styles.heroCopy}>
            <StatusPill
              label={riskScore === null ? "SCANNING" : `${riskLevel.toUpperCase()} RISK`}
              tone={meta.tone}
              dot
            />
            <Text style={styles.heroTitle}>{meta.headline}</Text>
            <Text style={styles.heroSub}>{meta.sub}</Text>
          </View>

          <View style={styles.gaugeWrap}>
            {isMonitoring && (
              <Animated.View
                style={[
                  styles.gaugeHalo,
                  {
                    borderColor: meta.color,
                    transform: [{ scale: ringHaloScale }],
                    opacity: ringHaloOpacity,
                  },
                ]}
              />
            )}
            <View style={[styles.gaugeRing, { borderColor: meta.color }]}>
              <Text style={[styles.gaugeNumber, { color: meta.color }]}>
                {riskScore ?? "—"}
              </Text>
              <Text style={styles.gaugeUnit}>INDEX</Text>
            </View>
          </View>
        </View>

        {/* Active Context & Factor Pills */}
        {(activeSessionType || travelStatus?.active || liveShareActive || (safetyStatus?.factors?.length ?? 0) > 0) && (
          <View style={styles.contextStrip}>
            {activeSessionType && (
              <StatusPill
                label={activeSessionType.replace("_", " ").toUpperCase()}
                tone="beacon"
                dot
              />
            )}
            {travelStatus?.active && (
              <StatusPill
                label={
                  travelStatus.mode === "local_pattern"
                    ? `TRAVEL • ${travelStatus.temporaryPlacesCount} PLACES`
                    : "TRAVEL ROAMING"
                }
                tone="info"
              />
            )}
            {liveShareActive && <StatusPill label="LIVE SHARE ON" tone="primary" dot />}
            {safetyStatus?.factors?.slice(0, 2).map((factor) => (
              <StatusPill key={factor} label={formatFactor(factor)} tone="neutral" />
            ))}
          </View>
        )}
      </View>

      {/* Unified Live Protection & GPS Strip */}
      <View style={styles.controlPanel}>
        <View style={styles.monitorRow}>
          <View style={{ flex: 1, paddingRight: 12 }}>
            <Text style={typography.eyebrow}>LIVE PROTECTION</Text>
            <Text style={styles.monitorTitle}>
              {isMonitoring ? "Background Watch Active" : "Monitoring Paused"}
            </Text>
          </View>
          <ToggleSwitch value={isMonitoring} onValueChange={handleToggleMonitoring} />
        </View>

        <View style={styles.hairline} />

        <TouchableOpacity
          activeOpacity={0.75}
          style={styles.gpsRow}
          onPress={handleRefreshNow}
        >
          <View style={styles.gpsIconWrap}>
            <AppIcon name="location" color={colors.primary} size={16} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.gpsCoords}>
              {currentLocation
                ? `${currentLocation.latitude.toFixed(4)}, ${currentLocation.longitude.toFixed(4)}`
                : "Acquiring GPS fix…"}
            </Text>
            <Text style={styles.gpsMeta}>
              {currentLocation
                ? `Accuracy ±${Math.round(currentLocation.accuracy)}m • Tap to ping now`
                : "Tap to request current coordinates"}
            </Text>
          </View>
          <AppIcon name="arrow" color={colors.textTertiary} size={15} />
        </TouchableOpacity>
      </View>

      {/* Today's Telemetry Bar */}
      <View style={styles.telemetrySection}>
        <View style={styles.telemetryHead}>
          <Text style={typography.eyebrow}>TODAY&apos;S TELEMETRY</Text>
          {todaySummary.lastUpdated && (
            <Text style={styles.telemetryTime}>
              Updated{" "}
              {new Date(todaySummary.lastUpdated).toLocaleTimeString([], {
                hour: "2-digit",
                minute: "2-digit",
              })}
            </Text>
          )}
        </View>
        <View style={styles.statsStrip}>
          <View style={styles.statCell}>
            <Text style={styles.statValue}>{formatDistance(todaySummary.distanceMetres)}</Text>
            <Text style={styles.statLabel}>Distance</Text>
          </View>
          <View style={styles.statDivider} />
          <View style={styles.statCell}>
            <Text style={styles.statValue}>{todaySummary.pointsCount}</Text>
            <Text style={styles.statLabel}>Checkpoints</Text>
          </View>
          <View style={styles.statDivider} />
          <View style={styles.statCell}>
            <Text style={styles.statValue}>{(todaySummary.maxSpeedMps * 3.6).toFixed(0)} km/h</Text>
            <Text style={styles.statLabel}>Peak Speed</Text>
          </View>
        </View>
      </View>

      {/* Quick Action Shortcuts */}
      <View style={styles.quickRow}>
        <TouchableOpacity
          activeOpacity={0.8}
          style={styles.quickTile}
          onPress={() => navigation.navigate("Activity", { initialTab: "sessions" })}
        >
          <View style={styles.quickIcon}>
            <AppIcon name="clock" color={colors.primary} size={17} />
          </View>
          <Text style={styles.quickTitle}>
            {activeSessionType ? "Manage Session" : "Safe Session"}
          </Text>
          <Text style={styles.quickSub}>
            {activeSessionType ? "Currently active" : "Declare trip or walk"}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          activeOpacity={0.8}
          style={styles.quickTile}
          onPress={() => navigation.navigate("LiveMap")}
        >
          <View style={styles.quickIcon}>
            <AppIcon name="map" color={colors.beacon} size={17} />
          </View>
          <Text style={styles.quickTitle}>Radar &amp; Share</Text>
          <Text style={styles.quickSub}>
            {liveShareActive ? "Live link active" : "View zones & share"}
          </Text>
        </TouchableOpacity>
      </View>

      {/* Anchored Emergency SOS Trigger */}
      <TouchableOpacity
        activeOpacity={0.85}
        style={[styles.sosBar, sosLoading && { opacity: 0.7 }]}
        onPress={() => setSosModalVisible(true)}
        disabled={sosLoading}
      >
        {sosLoading ? (
          <ActivityIndicator color={colors.white} />
        ) : (
          <>
            <View style={styles.sosEmblem}>
              <Text style={styles.sosEmblemText}>SOS</Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.sosTitle}>Trigger Emergency SOS</Text>
              <Text style={styles.sosSub}>
                5-second countdown • Alerts your trusted circle
              </Text>
            </View>
            <AppIcon name="arrow" color={colors.white} size={18} />
          </>
        )}
      </TouchableOpacity>

      <SosCountdownModal
        visible={sosModalVisible}
        onCancel={() => setSosModalVisible(false)}
        onConfirm={() => {
          setSosModalVisible(false);
          triggerSOS("Manual SOS from NAVI Watch");
        }}
      />
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  content: { paddingHorizontal: layout.screenPadding, gap: 14 },

  topBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 4,
  },
  brandChipRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    marginLeft: -4,
  },
  brandKicker: {
    ...typography.eyebrow,
    color: colors.textSecondary,
  },
  greeting: {
    ...typography.display,
    marginTop: 2,
  },
  settingsBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: "center",
    justifyContent: "center",
  },

  travelCard: {
    backgroundColor: colors.surface,
    borderColor: colors.infoBorder,
    borderWidth: 1,
    borderRadius: layout.radius,
    padding: 16,
  },
  travelTitle: {
    color: colors.text,
    fontSize: 16,
    fontWeight: "800",
    marginTop: 10,
  },
  travelSub: {
    color: colors.textSecondary,
    fontSize: 13,
    lineHeight: 18,
    marginTop: 4,
    marginBottom: 14,
  },
  travelActions: { flexDirection: "row", gap: 8 },

  feedbackPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: colors.primarySoft,
    borderColor: "rgba(230,222,200,0.22)",
    borderWidth: 1,
    borderRadius: layout.radiusMedium,
    paddingHorizontal: 14,
    paddingVertical: 11,
  },
  feedbackText: {
    color: colors.primary,
    fontSize: 12,
    fontWeight: "700",
    flex: 1,
  },

  heroPanel: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: 22,
    padding: 20,
    gap: 16,
  },
  heroMainRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 14,
  },
  heroCopy: { flex: 1 },
  heroTitle: {
    color: colors.text,
    fontSize: 25,
    fontWeight: "800",
    letterSpacing: -0.5,
    marginTop: 10,
  },
  heroSub: {
    color: colors.textSecondary,
    fontSize: 13,
    lineHeight: 18,
    marginTop: 4,
  },
  gaugeWrap: {
    width: 88,
    height: 88,
    alignItems: "center",
    justifyContent: "center",
  },
  gaugeHalo: {
    position: "absolute",
    width: 86,
    height: 86,
    borderRadius: 43,
    borderWidth: 1.5,
  },
  gaugeRing: {
    width: 78,
    height: 78,
    borderRadius: 39,
    borderWidth: 3,
    backgroundColor: colors.inset,
    alignItems: "center",
    justifyContent: "center",
  },
  gaugeNumber: {
    fontSize: 24,
    fontWeight: "900",
    lineHeight: 26,
  },
  gaugeUnit: {
    color: colors.textTertiary,
    fontSize: 8,
    fontWeight: "800",
    letterSpacing: 1.2,
    marginTop: 2,
  },
  contextStrip: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },

  controlPanel: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: layout.radius,
    overflow: "hidden",
  },
  monitorRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 18,
    paddingVertical: 15,
  },
  monitorTitle: {
    color: colors.text,
    fontSize: 16,
    fontWeight: "700",
    marginTop: 3,
  },
  hairline: {
    height: 1,
    backgroundColor: colors.border,
    marginHorizontal: 18,
  },
  gpsRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 18,
    paddingVertical: 13,
  },
  gpsIconWrap: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: colors.inset,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: "center",
    justifyContent: "center",
  },
  gpsCoords: {
    color: colors.text,
    fontSize: 13,
    fontWeight: "700",
  },
  gpsMeta: {
    color: colors.textSecondary,
    fontSize: 11,
    marginTop: 2,
  },

  telemetrySection: { gap: 8 },
  telemetryHead: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 2,
  },
  telemetryTime: {
    color: colors.textTertiary,
    fontSize: 11,
    fontWeight: "600",
  },
  statsStrip: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: colors.inset,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: layout.radius,
    paddingVertical: 15,
  },
  statCell: {
    flex: 1,
    alignItems: "center",
  },
  statDivider: {
    width: 1,
    height: 26,
    backgroundColor: colors.border,
  },
  statValue: {
    color: colors.text,
    fontSize: 17,
    fontWeight: "800",
    letterSpacing: -0.3,
  },
  statLabel: {
    color: colors.textTertiary,
    fontSize: 11,
    fontWeight: "600",
    marginTop: 3,
  },

  quickRow: {
    flexDirection: "row",
    gap: 10,
  },
  quickTile: {
    flex: 1,
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: layout.radius,
    padding: 15,
  },
  quickIcon: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: colors.inset,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 10,
  },
  quickTitle: {
    color: colors.text,
    fontSize: 14,
    fontWeight: "800",
  },
  quickSub: {
    color: colors.textSecondary,
    fontSize: 11,
    marginTop: 2,
  },

  sosBar: {
    backgroundColor: colors.danger,
    borderRadius: layout.radius,
    paddingVertical: 15,
    paddingHorizontal: 16,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginTop: 2,
  },
  sosEmblem: {
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 10,
    backgroundColor: "rgba(9, 10, 13, 0.25)",
  },
  sosEmblemText: {
    color: colors.white,
    fontSize: 12,
    fontWeight: "900",
    letterSpacing: 1,
  },
  sosTitle: {
    color: colors.white,
    fontSize: 16,
    fontWeight: "800",
  },
  sosSub: {
    color: "rgba(255, 255, 255, 0.84)",
    fontSize: 11,
    marginTop: 2,
  },
});
