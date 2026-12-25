import { useWindowDimensions } from "react-native";

export default function useResponsive() {
  const { width, height } = useWindowDimensions();
  const isTablet = width >= 768;
  const isDesktop = width >= 1100;
  return {
    width,
    height,
    isTablet,
    isDesktop,
    // content never stretches wider than this, so it looks right on a laptop
    maxContentWidth: isDesktop ? 900 : isTablet ? 700 : "100%",
    columns: isDesktop ? 2 : 1,
  };
}