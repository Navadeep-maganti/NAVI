import React, { useEffect } from "react";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { NavigationContainer, DefaultTheme } from "@react-navigation/native";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { BottomTabBarProps, createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import * as SplashScreen from "expo-splash-screen";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useAuthStore } from "../store/authStore";
import { useSafetyStore } from "../store/safetyStore";
import { SplashBrandScreen } from "../screens/SplashBrandScreen";
import { LoginScreen } from "../screens/LoginScreen";
import { RegisterScreen } from "../screens/RegisterScreen";
import { ProfileSetupScreen } from "../screens/ProfileSetupScreen";
import { LocationPermissionScreen } from "../screens/LocationPermissionScreen";
import { NotificationPermissionScreen } from "../screens/NotificationPermissionScreen";
import { HomeScreen } from "../screens/HomeScreen";
import { LiveMapScreen } from "../screens/LiveMapScreen";
import { ActivityScreen } from "../screens/ActivityScreen";
import { EmergencyScreen } from "../screens/EmergencyScreen";
import { TrustedContactsScreen } from "../screens/TrustedContactsScreen";
import { SettingsScreen } from "../screens/SettingsScreen";
import { colors, layout } from "../theme/colors";
import { AppIcon, IconName } from "../components/AppIcon";
import {
  AuthStackParamList,
  MainStackParamList,
  MainTabParamList,
  OnboardingStackParamList,
} from "./types";

const AuthStack = createNativeStackNavigator<AuthStackParamList>();
const OnboardingStack = createNativeStackNavigator<OnboardingStackParamList>();
const MainTabs = createBottomTabNavigator<MainTabParamList>();
const MainStack = createNativeStackNavigator<MainStackParamList>();

const ObsidianNavTheme = {
  ...DefaultTheme,
  dark: true,
  colors: {
    ...DefaultTheme.colors,
    background: colors.bg,
    card: colors.bgElevated,
    text: colors.text,
    border: colors.border,
    primary: colors.primary,
  },
};

const TAB_META: Record<keyof MainTabParamList, { label: string; icon: IconName }> = {
  Dashboard: { label: "Watch", icon: "home" },
  LiveMap: { label: "Radar", icon: "map" },
  Activity: { label: "Activity", icon: "activity" },
  Alerts: { label: "Alerts", icon: "alert" },
  Contacts: { label: "Circle", icon: "contacts" },
};

const CustomTabBar: React.FC<BottomTabBarProps> = ({ state, navigation }) => {
  const insets = useSafeAreaInsets();
  const pendingCheckin = useSafetyStore((s) => s.pendingCheckin);

  return (
    <View style={[styles.dockOuter, { paddingBottom: Math.max(insets.bottom, 10) }]}>
      <View style={styles.dockInner}>
        {state.routes.map((route, index) => {
          const isFocused = state.index === index;
          const meta = TAB_META[route.name as keyof MainTabParamList];
          const showBadge = route.name === "Alerts" && Boolean(pendingCheckin);

          const onPress = () => {
            const event = navigation.emit({
              type: "tabPress",
              target: route.key,
              canPreventDefault: true,
            });
            if (!isFocused && !event.defaultPrevented) {
              navigation.navigate(route.name);
            }
          };

          return (
            <TouchableOpacity
              key={route.key}
              accessibilityRole="button"
              accessibilityState={isFocused ? { selected: true } : {}}
              onPress={onPress}
              activeOpacity={0.8}
              style={[styles.tabItem, isFocused && styles.tabItemFocused]}
            >
              <View style={styles.iconSlot}>
                <AppIcon
                  name={meta.icon}
                  active={isFocused}
                  color={isFocused ? colors.primary : colors.textSecondary}
                  size={19}
                />
                {showBadge && <View style={styles.alertBadge} />}
              </View>
              <Text style={[styles.tabLabel, isFocused && styles.tabLabelFocused]} numberOfLines={1}>
                {meta.label}
              </Text>
              {isFocused && <View style={styles.activeIndicator} />}
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );
};

const MainTabsNavigator: React.FC = () => (
  <MainTabs.Navigator
    tabBar={(props) => <CustomTabBar {...props} />}
    screenOptions={{ headerShown: false }}
  >
    <MainTabs.Screen name="Dashboard" component={HomeScreen} />
    <MainTabs.Screen name="LiveMap" component={LiveMapScreen} />
    <MainTabs.Screen name="Activity" component={ActivityScreen} />
    <MainTabs.Screen name="Alerts" component={EmergencyScreen} />
    <MainTabs.Screen name="Contacts" component={TrustedContactsScreen} />
  </MainTabs.Navigator>
);

export const RootNavigator: React.FC = () => {
  const { token, isHydrated, onboardingCompleted, hydrate } = useAuthStore();

  useEffect(() => {
    hydrate().finally(() => {
      SplashScreen.hideAsync().catch(() => {});
    });
  }, [hydrate]);

  if (!isHydrated) {
    return <SplashBrandScreen loadingOnly />;
  }

  return (
    <NavigationContainer theme={ObsidianNavTheme}>
      {!token ? (
        <AuthStack.Navigator screenOptions={{ headerShown: false, animation: "fade_from_bottom" }}>
          <AuthStack.Screen name="Welcome" component={SplashBrandScreen} />
          <AuthStack.Screen name="Login" component={LoginScreen} />
          <AuthStack.Screen name="Register" component={RegisterScreen} />
        </AuthStack.Navigator>
      ) : !onboardingCompleted ? (
        <OnboardingStack.Navigator screenOptions={{ headerShown: false, animation: "slide_from_right" }}>
          <OnboardingStack.Screen name="ProfileSetup" component={ProfileSetupScreen} />
          <OnboardingStack.Screen name="LocationPermission" component={LocationPermissionScreen} />
          <OnboardingStack.Screen name="NotificationPermission" component={NotificationPermissionScreen} />
        </OnboardingStack.Navigator>
      ) : (
        <MainStack.Navigator
          screenOptions={{
            headerStyle: { backgroundColor: colors.bg },
            headerShadowVisible: false,
            headerTintColor: colors.primary,
            headerTitleStyle: { color: colors.text, fontWeight: "800", fontSize: 17 },
            animation: "slide_from_right",
          }}
        >
          <MainStack.Screen name="Tabs" component={MainTabsNavigator} options={{ headerShown: false }} />
          <MainStack.Screen
            name="Settings"
            component={SettingsScreen}
            options={{ title: "Preferences & Privacy" }}
          />
        </MainStack.Navigator>
      )}
    </NavigationContainer>
  );
};

const styles = StyleSheet.create({
  dockOuter: {
    backgroundColor: colors.bgElevated,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingTop: 8,
    paddingHorizontal: 10,
  },
  dockInner: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 4,
  },
  tabItem: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 7,
    borderRadius: layout.radiusMedium,
    position: "relative",
  },
  tabItemFocused: {
    backgroundColor: colors.primarySoft,
  },
  iconSlot: {
    position: "relative",
    alignItems: "center",
    justifyContent: "center",
  },
  alertBadge: {
    position: "absolute",
    top: -2,
    right: -4,
    width: 7,
    height: 7,
    borderRadius: 3.5,
    backgroundColor: colors.danger,
  },
  tabLabel: {
    color: colors.textSecondary,
    fontSize: 10,
    fontWeight: "600",
    marginTop: 3,
    letterSpacing: 0.2,
  },
  tabLabelFocused: {
    color: colors.primary,
    fontWeight: "800",
  },
  activeIndicator: {
    position: "absolute",
    bottom: 2,
    width: 14,
    height: 2,
    borderRadius: 1,
    backgroundColor: colors.primary,
  },
});
