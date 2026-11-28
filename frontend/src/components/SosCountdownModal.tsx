import React, { useEffect, useRef, useState } from "react";
import { Animated, Easing, Modal, StyleSheet, Text, View } from "react-native";
import { colors, layout, typography } from "../theme/colors";
import { ActionButton, StatusPill } from "./ui/Primitives";

type Props = {
  visible: boolean;
  onCancel: () => void;
  onConfirm: () => void;
};

const COUNTDOWN_SECONDS = 5;

export const SosCountdownModal: React.FC<Props> = ({ visible, onCancel, onConfirm }) => {
  const [secondsLeft, setSecondsLeft] = useState(COUNTDOWN_SECONDS);
  const pulse = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!visible) {
      setSecondsLeft(COUNTDOWN_SECONDS);
      pulse.setValue(0);
      return;
    }

    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, {
          toValue: 1,
          duration: 600,
          easing: Easing.out(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.timing(pulse, {
          toValue: 0,
          duration: 400,
          easing: Easing.in(Easing.ease),
          useNativeDriver: true,
        }),
      ])
    );
    loop.start();

    setSecondsLeft(COUNTDOWN_SECONDS);
    const interval = setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          clearInterval(interval);
          onConfirm();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => {
      clearInterval(interval);
      loop.stop();
    };
  }, [visible]);

  const haloScale = pulse.interpolate({ inputRange: [0, 1], outputRange: [1, 1.24] });
  const haloOpacity = pulse.interpolate({ inputRange: [0, 1], outputRange: [0.45, 0.05] });

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onCancel}>
      <View style={styles.backdrop}>
        <View style={styles.card}>
          <StatusPill label="EMERGENCY DISPATCH" tone="danger" dot />
          <Text style={[typography.h1, { marginTop: 14, textAlign: "center" }]}>
            Sending SOS Alert
          </Text>
          <Text style={styles.sub}>
            Your trusted circle will receive your live GPS link and immediate distress alert.
          </Text>

          <View style={styles.ringStage}>
            <Animated.View
              style={[
                styles.ringHalo,
                { transform: [{ scale: haloScale }], opacity: haloOpacity },
              ]}
            />
            <View style={styles.circle}>
              <Text style={styles.count}>{secondsLeft}</Text>
              <Text style={styles.secLabel}>SEC</Text>
            </View>
          </View>

          <View style={styles.actions}>
            <ActionButton
              title="Cancel"
              variant="secondary"
              onPress={onCancel}
              style={{ flex: 1 }}
            />
            <ActionButton
              title="Send Now"
              variant="danger"
              onPress={onConfirm}
              style={{ flex: 1.2 }}
            />
          </View>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(5, 6, 9, 0.90)",
    justifyContent: "center",
    alignItems: "center",
    padding: 24,
  },
  card: {
    width: "100%",
    backgroundColor: colors.surface,
    borderColor: colors.dangerBorder,
    borderWidth: 1,
    borderRadius: 24,
    padding: 24,
    alignItems: "center",
  },
  sub: {
    color: colors.textSecondary,
    fontSize: 13,
    textAlign: "center",
    lineHeight: 19,
    marginTop: 8,
  },
  ringStage: {
    width: 140,
    height: 140,
    alignItems: "center",
    justifyContent: "center",
    marginVertical: 22,
  },
  ringHalo: {
    position: "absolute",
    width: 122,
    height: 122,
    borderRadius: 61,
    borderWidth: 2,
    borderColor: colors.danger,
  },
  circle: {
    width: 108,
    height: 108,
    borderRadius: 54,
    borderWidth: 3,
    borderColor: colors.danger,
    backgroundColor: colors.dangerSoft,
    alignItems: "center",
    justifyContent: "center",
  },
  count: {
    color: colors.text,
    fontSize: 40,
    fontWeight: "900",
    lineHeight: 44,
  },
  secLabel: {
    color: colors.danger,
    fontSize: 9,
    fontWeight: "800",
    letterSpacing: 1.4,
    marginTop: 2,
  },
  actions: {
    flexDirection: "row",
    gap: 10,
    width: "100%",
  },
});
