import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Alert, Share, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import MapView, { Circle, Marker, Polyline } from "react-native-maps";
import { useFocusEffect } from "@react-navigation/native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { AppIcon } from "../components/AppIcon";
import {
  ActionButton,
  PulseDot,
  SegmentedControl,
  ToggleSwitch,
} from "../components/ui/Primitives";
import { API_BASE_URL } from "../config/api";
import {
  fetchCurrentLocation,
  startForegroundMonitoring,
  stopForegroundMonitoring,
} from "../services/locationTracker";
import { MonitoringPreset, useSafetyStore } from "../store/safetyStore";
import { colors, layout, typography } from "../theme/colors";

const PRESET_OPTIONS: Array<{ label: string; value: MonitoringPreset }> = [
  { label: "5s High", value: "high" },
  { label: "15s Bal", value: "balanced" },
  { label: "60s Saver", value: "saver" },
];

export const LiveMapScreen: React.FC = () => {
  const insets = useSafeAreaInsets();
  const mapRef = useRef<MapView | null>(null);
  const centeredOnceRef = useRef(false);

  const [showClusters, setShowClusters] = useState(true);
  const [showPaths, setShowPaths] = useState(true);
  const [showZones, setShowZones] = useState(true);

  const {
    currentLocation,
    isMonitoring,
    monitoringPreset,
    historyLocations,
    nearbyAreaZones,
    behaviorClusters,
    routineRoutes,
    liveShareActive,
    liveShareSession,
    setMonitoring,
    setMonitoringPreset,
    sendLocationAndAssess,
    fetchHistory,
    fetchNearbyZones,
    fetchBehaviorMapData,
    startLiveShare,
    stopLiveShare,
  } = useSafetyStore();

  useFocusEffect(
    useCallback(() => {
      fetchHistory(168);
      fetchBehaviorMapData();
      if (currentLocation) {
        fetchNearbyZones(currentLocation.latitude, currentLocation.longitude);
      }
    }, [currentLocation?.latitude, currentLocation?.longitude])
  );

  useEffect(() => {
    if (currentLocation && !centeredOnceRef.current && mapRef.current) {
      centeredOnceRef.current = true;
      mapRef.current.animateToRegion(
        {
          latitude: currentLocation.latitude,
          longitude: currentLocation.longitude,
          latitudeDelta: 0.018,
          longitudeDelta: 0.018,
        },
        500
      );
    }
  }, [currentLocation?.latitude, currentLocation?.longitude]);

  const handleToggleMonitoring = async (next: boolean) => {
    if (next) {
      const ok = await startForegroundMonitoring(
        (pt) => sendLocationAndAssess(pt),
        monitoringPreset
      );
      if (!ok) {
        Alert.alert("Permission Required", "Enable location access in Settings.");
        return;
      }
      setMonitoring(true);
    } else {
      stopForegroundMonitoring();
      setMonitoring(false);
    }
  };

  const handleSelectPreset = async (preset: MonitoringPreset) => {
    setMonitoringPreset(preset);
    if (isMonitoring) {
      await startForegroundMonitoring((pt) => sendLocationAndAssess(pt), preset);
    }
  };

  const handleToggleLiveShare = async () => {
    if (liveShareActive) {
      await stopLiveShare();
      return;
    }
    const token = await startLiveShare(60);
    if (token) {
      const shareUrl = `${API_BASE_URL}/share/${token}`;
      await Share.share({
        message: `Track my live NAVI location for 60 minutes: ${shareUrl}`,
      });
    }
  };

  const handlePingAndRecenter = async () => {
    const pt = await fetchCurrentLocation();
    if (pt) {
      await sendLocationAndAssess(pt);
      mapRef.current?.animateToRegion(
        {
          latitude: pt.latitude,
          longitude: pt.longitude,
          latitudeDelta: 0.015,
          longitudeDelta: 0.015,
        },
        450
      );
    } else if (currentLocation) {
      mapRef.current?.animateToRegion(
        {
          latitude: currentLocation.latitude,
          longitude: currentLocation.longitude,
          latitudeDelta: 0.015,
          longitudeDelta: 0.015,
        },
        450
      );
    }
    fetchHistory(168);
    fetchBehaviorMapData();
  };

  const initialRegion = useMemo(
    () => ({
      latitude: currentLocation?.latitude ?? behaviorClusters[0]?.latitude ?? 12.9716,
      longitude: currentLocation?.longitude ?? behaviorClusters[0]?.longitude ?? 77.5946,
      latitudeDelta: 0.018,
      longitudeDelta: 0.018,
    }),
    []
  );

  // Recent 7-day movement trail (chronological order)
  const recentTrailCoords = useMemo(
    () =>
      [...historyLocations]
        .sort((a, b) => new Date(a.recordedAt).getTime() - new Date(b.recordedAt).getTime())
        .map((p) => ({ latitude: p.latitude, longitude: p.longitude })),
    [historyLocations]
  );

  // Map clusterId -> cluster coordinates for drawing learned routine corridors
  const clusterById = useMemo(() => {
    const map = new Map<number, (typeof behaviorClusters)[number]>();
    behaviorClusters.forEach((c) => map.set(c.clusterId, c));
    return map;
  }, [behaviorClusters]);

  const routineCorridors = useMemo(
    () =>
      routineRoutes
        .map((r) => {
          const from = clusterById.get(r.fromClusterId);
          const to = clusterById.get(r.toClusterId);
          if (!from || !to) return null;
          return {
            key: `${r.fromClusterId}-${r.toClusterId}`,
            transitionCount: r.transitionCount,
            isTravelTemp: Boolean(r.isTravelTemp),
            coords: [
              { latitude: from.latitude, longitude: from.longitude },
              { latitude: to.latitude, longitude: to.longitude },
            ],
          };
        })
        .filter((x): x is NonNullable<typeof x> => x !== null),
    [routineRoutes, clusterById]
  );

  return (
    <View style={styles.container}>
      <MapView
        ref={mapRef}
        style={StyleSheet.absoluteFill}
        initialRegion={initialRegion}
        showsUserLocation
        userInterfaceStyle="dark"
      >
        {/* 1. Area Safety & Safe Hub Zones */}
        {showZones &&
          nearbyAreaZones.map((zone) => {
            const isSafeHub = zone.riskFactors.includes("safe_hub") && zone.baseRiskScore <= 0.1;
            const fill = isSafeHub
              ? "rgba(52, 211, 153, 0.14)"
              : zone.baseRiskScore >= 0.6
              ? "rgba(255, 69, 58, 0.18)"
              : "rgba(245, 166, 35, 0.16)";
            const stroke = isSafeHub
              ? colors.beacon
              : zone.baseRiskScore >= 0.6
              ? colors.danger
              : colors.warning;
            return (
              <Circle
                key={`zone-${zone.id}`}
                center={{ latitude: zone.latitude, longitude: zone.longitude }}
                radius={zone.radiusMetres}
                fillColor={fill}
                strokeColor={stroke}
                strokeWidth={1.5}
              />
            );
          })}

        {/* 2. Learned Routine Corridors (Cluster-to-Cluster Usual Paths) */}
        {showPaths &&
          routineCorridors.map((corridor) => (
            <Polyline
              key={`corridor-${corridor.key}`}
              coordinates={corridor.coords}
              strokeColor={corridor.isTravelTemp ? colors.info : colors.beacon}
              strokeWidth={3.5}
              lineDashPattern={[8, 6]}
            />
          ))}

        {/* 3. Recent Movement Trail (7-day recorded path) */}
        {showPaths && recentTrailCoords.length > 1 && (
          <Polyline
            coordinates={recentTrailCoords}
            strokeColor={colors.primary}
            strokeWidth={3}
          />
        )}

        {/* 4. Learned Usual Place Clusters */}
        {showClusters &&
          behaviorClusters.map((cluster) => {
            const radius = Math.min(
              250,
              Math.max(45, cluster.boundary?.radius95Metres ?? 90)
            );
            const isTemp = Boolean(cluster.isTravelTemp);
            const labelPrefix = isTemp
              ? `Trip P${cluster.clusterId - 1000}`
              : `Place #${cluster.clusterId}`;
            return (
              <React.Fragment key={`cluster-${cluster.clusterId}`}>
                <Circle
                  center={{ latitude: cluster.latitude, longitude: cluster.longitude }}
                  radius={radius}
                  fillColor={
                    isTemp ? "rgba(138, 180, 248, 0.16)" : "rgba(230, 222, 200, 0.14)"
                  }
                  strokeColor={isTemp ? colors.info : colors.primary}
                  strokeWidth={2}
                />
                <Marker
                  coordinate={{ latitude: cluster.latitude, longitude: cluster.longitude }}
                  title={labelPrefix}
                  description={`${cluster.visitCount} visits${
                    cluster.distinctDays ? ` • ${cluster.distinctDays}d` : ""
                  } • r=${Math.round(radius)}m`}
                  pinColor={isTemp ? "#60A5FA" : "#D4C5A3"}
                />
              </React.Fragment>
            );
          })}

        {/* 5. Current Live Pin */}
        {currentLocation && (
          <Marker
            coordinate={{
              latitude: currentLocation.latitude,
              longitude: currentLocation.longitude,
            }}
            title="You"
            description={`Speed: ${(currentLocation.speed * 3.6).toFixed(1)} km/h`}
            pinColor={colors.beacon}
          />
        )}
      </MapView>

      {/* Floating Top Telemetry HUD + Layer Filter Pills */}
      <View style={[styles.topOverlay, { top: insets.top + 10 }]}>
        <View style={styles.topHud}>
          <View style={styles.hudPill}>
            <PulseDot
              active={isMonitoring}
              color={isMonitoring ? colors.beacon : colors.textTertiary}
              size={7}
            />
            <View style={{ flex: 1 }}>
              <Text style={styles.hudTitle}>
                {isMonitoring ? "RADAR ACTIVE" : "RADAR STANDBY"}
              </Text>
              <Text style={styles.hudSub} numberOfLines={1}>
                {behaviorClusters.length} clusters • {routineCorridors.length} corridors •{" "}
                {recentTrailCoords.length} pts
              </Text>
            </View>
          </View>

          <TouchableOpacity
            activeOpacity={0.85}
            style={styles.pingFab}
            onPress={handlePingAndRecenter}
            accessibilityLabel="Ping and recenter GPS location"
          >
            <AppIcon name="location" color={colors.primary} size={20} />
          </TouchableOpacity>
        </View>

        <View style={styles.layerBar}>
          <TouchableOpacity
            activeOpacity={0.8}
            style={[styles.layerChip, showClusters && styles.layerChipPrimary]}
            onPress={() => setShowClusters((v) => !v)}
          >
            <View style={[styles.layerDot, { backgroundColor: colors.primary }]} />
            <Text style={[styles.layerText, showClusters && styles.layerTextActive]}>
              Clusters ({behaviorClusters.length})
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            activeOpacity={0.8}
            style={[styles.layerChip, showPaths && styles.layerChipBeacon]}
            onPress={() => setShowPaths((v) => !v)}
          >
            <View style={[styles.layerDot, { backgroundColor: colors.beacon }]} />
            <Text style={[styles.layerText, showPaths && styles.layerTextActive]}>
              Paths ({routineCorridors.length + (recentTrailCoords.length > 1 ? 1 : 0)})
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            activeOpacity={0.8}
            style={[styles.layerChip, showZones && styles.layerChipWarn]}
            onPress={() => setShowZones((v) => !v)}
          >
            <View style={[styles.layerDot, { backgroundColor: colors.warning }]} />
            <Text style={[styles.layerText, showZones && styles.layerTextActive]}>
              Zones ({nearbyAreaZones.length})
            </Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Floating Bottom Control Deck */}
      <View style={styles.bottomDeckWrap}>
        <View style={styles.controlsDeck}>
          <View style={styles.deckTopRow}>
            <View style={{ flex: 1 }}>
              <Text style={typography.eyebrow}>LIVE RADAR CONTROL</Text>
              <Text style={styles.deckTitle}>
                {isMonitoring ? "Tracking your path" : "Enable GPS tracking"}
              </Text>
            </View>
            <ToggleSwitch value={isMonitoring} onValueChange={handleToggleMonitoring} />
          </View>

          <SegmentedControl<MonitoringPreset>
            options={PRESET_OPTIONS}
            value={monitoringPreset}
            onChange={handleSelectPreset}
          />

          <ActionButton
            title={
              liveShareActive
                ? "Stop Live Location Sharing"
                : "Share Live Location Link (60m)"
            }
            variant={liveShareActive ? "danger" : "primary"}
            onPress={handleToggleLiveShare}
          />

          {liveShareActive && liveShareSession && (
            <View style={styles.shareLinkPill}>
              <PulseDot active color={colors.beacon} size={6} />
              <Text style={styles.shareUrl} numberOfLines={1}>
                {API_BASE_URL}/share/{liveShareSession.shareToken}
              </Text>
            </View>
          )}
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  topOverlay: {
    position: "absolute",
    left: 16,
    right: 16,
    gap: 8,
  },
  topHud: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
  },
  hudPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: "rgba(16, 18, 24, 0.92)",
    borderColor: colors.borderStrong,
    borderWidth: 1,
    borderRadius: layout.radiusPill,
    paddingHorizontal: 14,
    paddingVertical: 9,
    flex: 1,
  },
  hudTitle: {
    color: colors.text,
    fontSize: 11,
    fontWeight: "800",
    letterSpacing: 0.9,
  },
  hudSub: {
    color: colors.textSecondary,
    fontSize: 11,
    marginTop: 1,
  },
  pingFab: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: "rgba(16, 18, 24, 0.92)",
    borderColor: colors.borderStrong,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  layerBar: {
    flexDirection: "row",
    gap: 6,
  },
  layerChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "rgba(16, 18, 24, 0.85)",
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: layout.radiusPill,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  layerChipPrimary: {
    borderColor: "rgba(230, 222, 200, 0.45)",
    backgroundColor: "rgba(24, 24, 28, 0.94)",
  },
  layerChipBeacon: {
    borderColor: colors.beaconBorder,
    backgroundColor: "rgba(16, 26, 23, 0.94)",
  },
  layerChipWarn: {
    borderColor: colors.warningBorder,
    backgroundColor: "rgba(26, 22, 14, 0.94)",
  },
  layerDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  layerText: {
    color: colors.textTertiary,
    fontSize: 11,
    fontWeight: "700",
  },
  layerTextActive: {
    color: colors.text,
  },
  bottomDeckWrap: {
    position: "absolute",
    left: 14,
    right: 14,
    bottom: 14,
  },
  controlsDeck: {
    backgroundColor: "rgba(17, 19, 24, 0.95)",
    borderColor: colors.borderStrong,
    borderWidth: 1,
    borderRadius: 22,
    padding: 16,
    gap: 12,
  },
  deckTopRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  deckTitle: {
    color: colors.text,
    fontSize: 16,
    fontWeight: "700",
    marginTop: 2,
  },
  shareLinkPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: colors.inset,
    borderColor: colors.beaconBorder,
    borderWidth: 1,
    borderRadius: layout.radiusSmall,
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
  shareUrl: {
    color: colors.beacon,
    fontSize: 11,
    fontWeight: "600",
    flex: 1,
  },
});
