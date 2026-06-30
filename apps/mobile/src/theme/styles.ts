import { StyleSheet } from "react-native";

export const colors = {
  ink: "#18211f",
  muted: "#65736f",
  line: "#d9e2df",
  surface: "#ffffff",
  soft: "#eef5f2",
  sage: "#4f7f6f",
  teal: "#1f6f78",
  coral: "#b85f52",
  amber: "#a77821",
  background: "#f7faf8"
};

export const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.background
  },
  container: {
    padding: 18,
    gap: 14
  },
  title: {
    color: colors.ink,
    fontSize: 28,
    fontWeight: "700",
    letterSpacing: 0
  },
  heading: {
    color: colors.ink,
    fontSize: 20,
    fontWeight: "700",
    letterSpacing: 0
  },
  subheading: {
    color: colors.muted,
    fontSize: 15,
    lineHeight: 21
  },
  card: {
    backgroundColor: colors.surface,
    borderColor: colors.line,
    borderWidth: 1,
    borderRadius: 8,
    padding: 14,
    gap: 10
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10
  },
  wrapRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8
  },
  input: {
    backgroundColor: colors.surface,
    borderColor: colors.line,
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    color: colors.ink,
    fontSize: 16
  },
  label: {
    color: colors.ink,
    fontSize: 13,
    fontWeight: "700"
  },
  button: {
    minHeight: 44,
    borderRadius: 8,
    paddingHorizontal: 14,
    paddingVertical: 10,
    backgroundColor: colors.teal,
    alignItems: "center",
    justifyContent: "center",
    flexDirection: "row",
    gap: 8
  },
  secondaryButton: {
    minHeight: 44,
    borderRadius: 8,
    paddingHorizontal: 14,
    paddingVertical: 10,
    backgroundColor: colors.soft,
    borderColor: colors.line,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
    flexDirection: "row",
    gap: 8
  },
  buttonText: {
    color: "#ffffff",
    fontSize: 15,
    fontWeight: "700"
  },
  secondaryButtonText: {
    color: colors.ink,
    fontSize: 15,
    fontWeight: "700"
  },
  tab: {
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.surface
  },
  activeTab: {
    backgroundColor: colors.ink,
    borderColor: colors.ink
  },
  tabText: {
    color: colors.ink,
    fontWeight: "700"
  },
  activeTabText: {
    color: "#ffffff"
  },
  pill: {
    borderColor: colors.line,
    borderWidth: 1,
    borderRadius: 8,
    backgroundColor: colors.soft,
    paddingHorizontal: 10,
    paddingVertical: 7
  },
  small: {
    color: colors.muted,
    fontSize: 12,
    lineHeight: 17
  },
  image: {
    width: "100%",
    aspectRatio: 1,
    borderRadius: 8,
    backgroundColor: colors.soft
  }
});
