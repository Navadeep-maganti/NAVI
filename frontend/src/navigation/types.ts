export type AuthStackParamList = {
  Welcome: undefined;
  Login: undefined;
  Register: undefined;
};

export type OnboardingStackParamList = {
  ProfileSetup: undefined;
  LocationPermission: undefined;
  NotificationPermission: undefined;
};

export type MainTabParamList = {
  Dashboard: undefined;
  LiveMap: undefined;
  Activity: { initialTab?: "sessions" | "insights" } | undefined;
  Alerts: undefined;
  Contacts: undefined;
};

export type MainStackParamList = {
  Tabs: undefined;
  Settings: undefined;
};
