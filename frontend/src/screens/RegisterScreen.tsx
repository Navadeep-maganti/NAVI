import React, { useState } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { AppIcon } from "../components/AppIcon";
import { ActionButton, InputField } from "../components/ui/Primitives";
import { AuthStackParamList } from "../navigation/types";
import { useAuthStore } from "../store/authStore";
import { colors, layout, typography } from "../theme/colors";

type Props = {
  navigation: NativeStackNavigationProp<AuthStackParamList, "Register">;
};

export const RegisterScreen: React.FC<Props> = ({ navigation }) => {
  const insets = useSafeAreaInsets();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const { register, isLoading, error, clearError } = useAuthStore();

  const handleRegister = async () => {
    if (!name.trim() || !email.trim() || password.length < 6) return;
    await register(name, email, password);
  };

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingTop: insets.top + 16, paddingBottom: Math.max(insets.bottom + 24, 32) },
        ]}
        keyboardShouldPersistTaps="handled"
      >
        <TouchableOpacity
          activeOpacity={0.75}
          style={styles.backBtn}
          onPress={() => navigation.goBack()}
          accessibilityLabel="Go back"
        >
          <AppIcon name="back" color={colors.text} size={18} />
        </TouchableOpacity>

        <View style={styles.headerBlock}>
          <Text style={typography.eyebrow}>NAVI • CREATE ACCOUNT</Text>
          <Text style={styles.title}>Protection, made personal.</Text>
          <Text style={styles.subtitle}>
            Configure your safety companion and trusted contacts in three quick steps.
          </Text>
        </View>

        {error && (
          <View style={styles.errorBox}>
            <Text style={styles.errorText}>{error}</Text>
          </View>
        )}

        <View style={styles.form}>
          <InputField
            label="Full Name"
            placeholder="Aarav Sharma"
            value={name}
            onChangeText={(v) => {
              clearError();
              setName(v);
            }}
          />

          <InputField
            label="Email"
            placeholder="you@example.com"
            autoCapitalize="none"
            keyboardType="email-address"
            value={email}
            onChangeText={(v) => {
              clearError();
              setEmail(v);
            }}
          />

          <InputField
            label="Password (min 6 characters)"
            placeholder="••••••••"
            secureTextEntry
            value={password}
            onChangeText={(v) => {
              clearError();
              setPassword(v);
            }}
          />

          <ActionButton
            title="Create Account"
            variant="primary"
            loading={isLoading}
            onPress={handleRegister}
            style={{ marginTop: 8 }}
          />
        </View>

        <TouchableOpacity
          activeOpacity={0.75}
          onPress={() => navigation.navigate("Login")}
          style={styles.linkWrap}
        >
          <Text style={styles.linkMuted}>
            Already registered? <Text style={styles.linkHighlight}>Sign in</Text>
          </Text>
        </TouchableOpacity>
      </ScrollView>
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  content: {
    flexGrow: 1,
    paddingHorizontal: layout.screenPadding + 4,
    justifyContent: "space-between",
  },
  backBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: "center",
    justifyContent: "center",
  },
  headerBlock: { marginTop: 24 },
  title: {
    ...typography.display,
    fontSize: 31,
    marginTop: 8,
  },
  subtitle: {
    color: colors.textSecondary,
    fontSize: 14,
    lineHeight: 21,
    marginTop: 8,
  },
  errorBox: {
    backgroundColor: colors.dangerSoft,
    borderColor: colors.dangerBorder,
    borderWidth: 1,
    borderRadius: layout.radiusMedium,
    padding: 13,
    marginTop: 20,
  },
  errorText: { color: colors.danger, fontSize: 13, fontWeight: "600" },
  form: {
    gap: 15,
    marginTop: 24,
    marginBottom: "auto",
  },
  linkWrap: {
    paddingVertical: 14,
    alignItems: "center",
  },
  linkMuted: { color: colors.textSecondary, fontSize: 14 },
  linkHighlight: { color: colors.primary, fontWeight: "700" },
});
