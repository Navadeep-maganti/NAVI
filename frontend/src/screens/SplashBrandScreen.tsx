import React, { useEffect, useRef } from "react";
import { Animated, Easing, StyleSheet, Text, View } from "react-native";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ActionButton } from "../components/ui/Primitives";
import { AuthStackParamList } from "../navigation/types";
import { colors, layout, typography } from "../theme/colors";

type Props = {
  navigation?: NativeStackNavigationProp<AuthStackParamList, "Welcome">;
  loadingOnly?: boolean;
};

export const SplashBrandScreen: React.FC<Props> = ({ navigation, loadingOnly }) => {
  const insets = useSafeAreaInsets();
  const halo = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(halo, {
          toValue: 1,
          duration: 2400,
          easing: Easing.out(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.timing(halo, {
          toValue: 0,
          duration: 2000,
          easing: Easing.in(Easing.ease),
          useNativeDriver: true,
        }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [halo]);

  const haloScale = halo.interpolate({ inputRange: [0, 1], outputRange: [1, 1.18] });
  const haloOpacity = halo.interpolate({ inputRange: [0, 1], outputRange: [0.32, 0.06] });

  return (
    <View
      style={[
        styles.container,
        { paddingTop: insets.top + 32, paddingBottom: Math.max(insets.bottom + 20, 32) },
      ]}
    >
      <View style={styles.centerStage}>
        <View style={styles.emblemStage}>
          <Animated.View
            style={[
              styles.outerRing,
              { transform: [{ scale: haloScale }], opacity: haloOpacity },
            ]}
          />
          <View style={styles.midRing} />
          <View style={styles.emblemCore}>
            <View style={styles.compassNeedle} />
            <View style={styles.beaconPoint} />
          </View>
        </View>

        <Text style={styles.brand}>NAVI</Text>
        <Text style={styles.tagline}>PERSONAL SAFETY WATCH</Text>

        <Text style={styles.headline}>Quiet vigilance, wherever your day takes you.</Text>
        <Text style={styles.description}>
          Adaptive route awareness, low-friction check-ins, and one-tap trusted circle dispatch.
        </Text>
      </View>

      {!loadingOnly && navigation && (
        <View style={styles.actions}>
          <ActionButton
            title="Create Account"
            variant="primary"
            onPress={() => navigation.navigate("Register")}
          />
          <ActionButton
            title="I already have an account"
            variant="ghost"
            onPress={() => navigation.navigate("Login")}
          />
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.bg,
    paddingHorizontal: layout.screenPadding + 4,
    justifyContent: "space-between",
  },
  centerStage: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  emblemStage: {
    width: 140,
    height: 140,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 24,
  },
  outerRing: {
    position: "absolute",
    width: 132,
    height: 132,
    borderRadius: 66,
    borderWidth: 1,
    borderColor: colors.primary,
  },
  midRing: {
    position: "absolute",
    width: 102,
    height: 102,
    borderRadius: 51,
    borderWidth: 1,
    borderColor: colors.borderStrong,
  },
  emblemCore: {
    width: 72,
    height: 72,
    borderRadius: 24,
    backgroundColor: colors.primary,
    alignItems: "center",
    justifyContent: "center",
    transform: [{ rotate: "45deg" }],
  },
  compassNeedle: {
    width: 24,
    height: 24,
    borderRadius: 8,
    borderWidth: 2.5,
    borderColor: colors.primaryText,
  },
  beaconPoint: {
    position: "absolute",
    width: 7,
    height: 7,
    borderRadius: 3.5,
    backgroundColor: colors.primaryText,
  },
  brand: {
    color: colors.text,
    fontSize: 32,
    fontWeight: "900",
    letterSpacing: 6,
    marginLeft: 6,
  },
  tagline: {
    ...typography.eyebrow,
    color: colors.primary,
    marginTop: 6,
  },
  headline: {
    color: colors.text,
    fontSize: 22,
    fontWeight: "800",
    letterSpacing: -0.4,
    textAlign: "center",
    marginTop: 28,
    lineHeight: 28,
  },
  description: {
    color: colors.textSecondary,
    fontSize: 14,
    textAlign: "center",
    marginTop: 10,
    lineHeight: 21,
    paddingHorizontal: 8,
  },
  actions: {
    width: "100%",
    gap: 10,
  },
});
