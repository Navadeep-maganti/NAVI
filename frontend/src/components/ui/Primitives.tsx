import React, { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Animated,
  Easing,
  StyleProp,
  StyleSheet,
  Text,
  TextInput,
  TextInputProps,
  TouchableOpacity,
  View,
  ViewStyle,
} from "react-native";
import { colors, layout, typography } from "../../theme/colors";

/**
 * Editorial top screen header with tracked eyebrow, display title, optional subtitle, and right slot.
 */
export const ScreenHeader: React.FC<{
  eyebrow?: string;
  title: string;
  subtitle?: string;
  right?: React.ReactNode;
}> = ({ eyebrow, title, subtitle, right }) => (
  <View style={styles.headerWrap}>
    <View style={styles.headerTextCol}>
      {eyebrow ? <Text style={typography.eyebrow}>{eyebrow}</Text> : null}
      <Text style={[typography.display, eyebrow ? { marginTop: 4 } : null]}>{title}</Text>
      {subtitle ? <Text style={[typography.caption, { marginTop: 4 }]}>{subtitle}</Text> : null}
    </View>
    {right ? <View style={styles.headerRight}>{right}</View> : null}
  </View>
);

/**
 * Editorial section divider header (replaces stacked boxes with clean spacing and labels).
 */
export const SectionHeader: React.FC<{
  label: string;
  right?: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}> = ({ label, right, style }) => (
  <View style={[styles.sectionHeader, style]}>
    <Text style={typography.eyebrow}>{label}</Text>
    {right}
  </View>
);

/**
 * Smooth animated pulse indicator dot for live watch & session statuses.
 */
export const PulseDot: React.FC<{
  active?: boolean;
  color?: string;
  size?: number;
}> = ({ active = true, color = colors.beacon, size = 8 }) => {
  const pulse = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!active) {
      pulse.setValue(0);
      return;
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, {
          toValue: 1,
          duration: 1400,
          easing: Easing.out(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.timing(pulse, {
          toValue: 0,
          duration: 1000,
          easing: Easing.in(Easing.ease),
          useNativeDriver: true,
        }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [active, pulse]);

  const haloScale = pulse.interpolate({ inputRange: [0, 1], outputRange: [1, 2.2] });
  const haloOpacity = pulse.interpolate({ inputRange: [0, 1], outputRange: [0.55, 0] });

  return (
    <View style={{ width: size * 2.2, height: size * 2.2, alignItems: "center", justifyContent: "center" }}>
      {active && (
        <Animated.View
          style={{
            position: "absolute",
            width: size,
            height: size,
            borderRadius: size / 2,
            backgroundColor: color,
            transform: [{ scale: haloScale }],
            opacity: haloOpacity,
          }}
        />
      )}
      <View
        style={{
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: color,
        }}
      />
    </View>
  );
};

/**
 * Custom animated tactile toggle switch (consistent across iOS & Android).
 */
export const ToggleSwitch: React.FC<{
  value: boolean;
  onValueChange: (next: boolean) => void;
  activeColor?: string;
}> = ({ value, onValueChange, activeColor = colors.beacon }) => {
  const anim = useRef(new Animated.Value(value ? 1 : 0)).current;

  useEffect(() => {
    Animated.timing(anim, {
      toValue: value ? 1 : 0,
      duration: 190,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    }).start();
  }, [value, anim]);

  const translateX = anim.interpolate({ inputRange: [0, 1], outputRange: [3, 23] });
  const trackBg = anim.interpolate({
    inputRange: [0, 1],
    outputRange: [colors.surfaceRaised, activeColor],
  });

  return (
    <TouchableOpacity
      activeOpacity={0.85}
      onPress={() => onValueChange(!value)}
      accessibilityRole="switch"
      accessibilityState={{ checked: value }}
    >
      <Animated.View
        style={[
          styles.switchTrack,
          {
            backgroundColor: trackBg,
            borderColor: value ? "transparent" : colors.borderStrong,
          },
        ]}
      >
        <Animated.View
          style={[
            styles.switchThumb,
            {
              transform: [{ translateX }],
              backgroundColor: value ? colors.primaryText : colors.textSecondary,
            },
          ]}
        />
      </Animated.View>
    </TouchableOpacity>
  );
};

/**
 * Tactile segmented control pill bar.
 */
export function SegmentedControl<T extends string | number>({
  options,
  value,
  onChange,
}: {
  options: Array<{ label: string; value: T }>;
  value: T;
  onChange: (v: T) => void;
}) {
  return (
    <View style={styles.segTrack}>
      {options.map((opt) => {
        const selected = opt.value === value;
        return (
          <TouchableOpacity
            key={String(opt.value)}
            activeOpacity={0.8}
            style={[styles.segItem, selected && styles.segItemActive]}
            onPress={() => onChange(opt.value)}
          >
            <Text style={[styles.segText, selected && styles.segTextActive]} numberOfLines={1}>
              {opt.label}
            </Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

/**
 * Recessed editorial text input with smooth focus border.
 */
export const InputField: React.FC<
  TextInputProps & {
    label?: string;
    containerStyle?: StyleProp<ViewStyle>;
  }
> = ({ label, containerStyle, style, onFocus, onBlur, ...rest }) => {
  const [focused, setFocused] = useState(false);

  return (
    <View style={containerStyle}>
      {label ? <Text style={styles.inputLabel}>{label}</Text> : null}
      <TextInput
        {...rest}
        placeholderTextColor={colors.textTertiary}
        onFocus={(e) => {
          setFocused(true);
          onFocus?.(e);
        }}
        onBlur={(e) => {
          setFocused(false);
          onBlur?.(e);
        }}
        style={[styles.input, focused && styles.inputFocused, style]}
      />
    </View>
  );
};

/**
 * Consistent tactile CTA button variants.
 */
export const ActionButton: React.FC<{
  title: string;
  onPress: () => void;
  variant?: "primary" | "beacon" | "danger" | "secondary" | "ghost";
  loading?: boolean;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
}> = ({ title, onPress, variant = "primary", loading = false, disabled = false, style }) => {
  const bgStyle =
    variant === "primary"
      ? styles.btnPrimary
      : variant === "beacon"
      ? styles.btnBeacon
      : variant === "danger"
      ? styles.btnDanger
      : variant === "secondary"
      ? styles.btnSecondary
      : styles.btnGhost;

  const textColor =
    variant === "primary" || variant === "beacon"
      ? colors.primaryText
      : variant === "danger"
      ? colors.white
      : colors.text;

  return (
    <TouchableOpacity
      activeOpacity={0.84}
      onPress={onPress}
      disabled={disabled || loading}
      style={[styles.btnBase, bgStyle, (disabled || loading) && { opacity: 0.58 }, style]}
    >
      {loading ? (
        <ActivityIndicator color={textColor} size="small" />
      ) : (
        <Text style={[styles.btnText, { color: textColor }]}>{title}</Text>
      )}
    </TouchableOpacity>
  );
};

/**
 * Refined status micro-pill.
 */
export const StatusPill: React.FC<{
  label: string;
  tone?: "neutral" | "beacon" | "warning" | "danger" | "info" | "primary";
  dot?: boolean;
}> = ({ label, tone = "neutral", dot = false }) => {
  const palette = {
    neutral: { bg: colors.surfaceRaised, border: colors.border, text: colors.textSecondary },
    primary: { bg: colors.primarySoft, border: "rgba(230,222,200,0.24)", text: colors.primary },
    beacon: { bg: colors.beaconSoft, border: colors.beaconBorder, text: colors.beacon },
    warning: { bg: colors.warningSoft, border: colors.warningBorder, text: colors.warning },
    danger: { bg: colors.dangerSoft, border: colors.dangerBorder, text: colors.danger },
    info: { bg: colors.infoSoft, border: colors.infoBorder, text: colors.info },
  }[tone];

  return (
    <View style={[styles.pill, { backgroundColor: palette.bg, borderColor: palette.border }]}>
      {dot && <View style={[styles.pillDot, { backgroundColor: palette.text }]} />}
      <Text style={[styles.pillText, { color: palette.text }]}>{label}</Text>
    </View>
  );
};

/**
 * 3-step onboarding progress ribbon.
 */
export const OnboardingProgress: React.FC<{ step: 1 | 2 | 3 }> = ({ step }) => (
  <View style={styles.progressWrap}>
    <View style={styles.progressBars}>
      {[1, 2, 3].map((idx) => (
        <View
          key={idx}
          style={[
            styles.progressSeg,
            idx <= step ? { backgroundColor: colors.primary } : { backgroundColor: colors.surfaceRaised },
          ]}
        />
      ))}
    </View>
    <Text style={typography.eyebrow}>STEP 0{step} OF 03</Text>
  </View>
);

const styles = StyleSheet.create({
  headerWrap: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: 12,
  },
  headerTextCol: { flex: 1 },
  headerRight: { paddingTop: 2 },
  sectionHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: 8,
    marginBottom: 8,
  },
  switchTrack: {
    width: 48,
    height: 28,
    borderRadius: 14,
    borderWidth: 1,
    justifyContent: "center",
  },
  switchThumb: {
    width: 22,
    height: 22,
    borderRadius: 11,
  },
  segTrack: {
    flexDirection: "row",
    backgroundColor: colors.inset,
    borderRadius: layout.radiusMedium,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 4,
    gap: 4,
  },
  segItem: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: layout.radiusSmall,
    alignItems: "center",
    justifyContent: "center",
  },
  segItemActive: {
    backgroundColor: colors.primary,
  },
  segText: {
    color: colors.textSecondary,
    fontSize: 12,
    fontWeight: "700",
  },
  segTextActive: {
    color: colors.primaryText,
    fontWeight: "800",
  },
  inputLabel: {
    ...typography.eyebrow,
    marginBottom: 7,
  },
  input: {
    backgroundColor: colors.inset,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: layout.radiusMedium,
    paddingHorizontal: 15,
    paddingVertical: 14,
    color: colors.text,
    fontSize: 15,
  },
  inputFocused: {
    borderColor: colors.primary,
  },
  btnBase: {
    borderRadius: layout.radiusMedium,
    paddingVertical: 15,
    paddingHorizontal: 18,
    alignItems: "center",
    justifyContent: "center",
  },
  btnPrimary: {
    backgroundColor: colors.primary,
  },
  btnBeacon: {
    backgroundColor: colors.beacon,
  },
  btnDanger: {
    backgroundColor: colors.danger,
  },
  btnSecondary: {
    backgroundColor: colors.surfaceRaised,
    borderWidth: 1,
    borderColor: colors.borderStrong,
  },
  btnGhost: {
    backgroundColor: "transparent",
    borderWidth: 1,
    borderColor: colors.borderStrong,
  },
  btnText: {
    fontSize: 15,
    fontWeight: "800",
    letterSpacing: 0.2,
  },
  pill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: layout.radiusPill,
    borderWidth: 1,
    alignSelf: "flex-start",
  },
  pillDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  pillText: {
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 0.9,
  },
  progressWrap: {
    gap: 10,
    marginBottom: 14,
  },
  progressBars: {
    flexDirection: "row",
    gap: 6,
  },
  progressSeg: {
    flex: 1,
    height: 3,
    borderRadius: 2,
  },
});
