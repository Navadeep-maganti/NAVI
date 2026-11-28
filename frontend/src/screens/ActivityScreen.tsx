import React, { useEffect, useState } from "react";
import { StyleSheet, View } from "react-native";
import { RouteProp, useRoute } from "@react-navigation/native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { MainTabParamList } from "../navigation/types";
import { ScreenHeader, SegmentedControl } from "../components/ui/Primitives";
import { colors, layout } from "../theme/colors";
import { SafeSessionsScreen } from "./SafeSessionsScreen";
import { InsightsScreen } from "./InsightsScreen";

type SubTab = "sessions" | "insights";

export const ActivityScreen: React.FC = () => {
  const insets = useSafeAreaInsets();
  const route = useRoute<RouteProp<MainTabParamList, "Activity">>();
  const [subTab, setSubTab] = useState<SubTab>(route.params?.initialTab || "sessions");

  useEffect(() => {
    if (route.params?.initialTab) {
      setSubTab(route.params.initialTab);
    }
  }, [route.params?.initialTab]);

  return (
    <View style={[styles.container, { paddingTop: insets.top + 14 }]}>
      <View style={styles.topSticky}>
        <ScreenHeader
          eyebrow="NAVI • ROUTINES & TELEMETRY"
          title="Activity"
          subtitle="Declared trips, GPS log, and learned patterns"
        />
        <View style={styles.segWrap}>
          <SegmentedControl<SubTab>
            value={subTab}
            onChange={setSubTab}
            options={[
              { label: "Safe Sessions", value: "sessions" },
              { label: "Behavioral Insights", value: "insights" },
            ]}
          />
        </View>
      </View>

      <View style={styles.body}>
        {subTab === "sessions" ? <SafeSessionsScreen embedded /> : <InsightsScreen embedded />}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  topSticky: {
    paddingHorizontal: layout.screenPadding,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  segWrap: {
    marginTop: 14,
  },
  body: {
    flex: 1,
  },
});
