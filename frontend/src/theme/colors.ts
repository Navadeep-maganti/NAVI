export const colors = {
  // Obsidian & Warm Bone Editorial Palette
  bg: "#090A0D",
  bgElevated: "#101218",
  surface: "#151820",
  surfaceRaised: "#1B1F29",
  inset: "#0D0F14",

  // Hairline Borders
  border: "rgba(255, 255, 255, 0.08)",
  borderStrong: "rgba(255, 255, 255, 0.16)",

  // Editorial Primary Accent (Warm Champagne Bone)
  primary: "#E6DEC8",
  primaryDark: "#C7BDA3",
  primarySoft: "rgba(230, 222, 200, 0.12)",
  primaryText: "#090A0D",

  // Semantic Signals (restrained, high-legibility)
  beacon: "#34D399",
  beaconSoft: "rgba(52, 211, 153, 0.12)",
  beaconBorder: "rgba(52, 211, 153, 0.28)",

  warning: "#F5A623",
  warningSoft: "rgba(245, 166, 35, 0.12)",
  warningBorder: "rgba(245, 166, 35, 0.30)",

  danger: "#FF453A",
  dangerSoft: "rgba(255, 69, 58, 0.13)",
  dangerBorder: "rgba(255, 69, 58, 0.32)",

  info: "#8AB4F8",
  infoSoft: "rgba(138, 180, 248, 0.12)",
  infoBorder: "rgba(138, 180, 248, 0.28)",

  // Typography Hierarchy
  text: "#F3F1EC",
  textSecondary: "#9BA1AE",
  textTertiary: "#636A79",

  // Semantic Aliases for seamless compatibility
  card: "#151820",
  cardRaised: "#1B1F29",
  success: "#34D399",
  successSoft: "rgba(52, 211, 153, 0.12)",
  muted: "#9BA1AE",
  subtle: "#636A79",
  white: "#FFFFFF",
};

export const typography = {
  display: { fontSize: 28, fontWeight: "800" as const, letterSpacing: -0.7, color: colors.text },
  h1: { fontSize: 24, fontWeight: "800" as const, letterSpacing: -0.5, color: colors.text },
  h2: { fontSize: 18, fontWeight: "700" as const, letterSpacing: -0.3, color: colors.text },
  h3: { fontSize: 15, fontWeight: "700" as const, letterSpacing: -0.1, color: colors.text },
  body: { fontSize: 14, fontWeight: "400" as const, lineHeight: 20, color: colors.textSecondary },
  caption: { fontSize: 12, fontWeight: "500" as const, lineHeight: 17, color: colors.textSecondary },
  eyebrow: {
    fontSize: 10,
    fontWeight: "800" as const,
    letterSpacing: 1.5,
    textTransform: "uppercase" as const,
    color: colors.textTertiary,
  },
};

export const layout = {
  screenPadding: 20,
  radius: 20,
  radiusMedium: 14,
  radiusSmall: 10,
  radiusPill: 999,
};
