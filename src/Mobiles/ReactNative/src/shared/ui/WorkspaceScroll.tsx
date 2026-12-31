import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { Animated, View, useAnimatedValue, type NativeScrollEvent, type NativeSyntheticEvent } from "react-native";

export const WorkspaceScroll = createContext<{ scrolling: boolean; hide?: () => void }>({ scrolling: false });

export function useWorkspaceScroll() {
  const { hide } = useContext(WorkspaceScroll);
  const moving = useRef(false);
  const begin = () => {
    moving.current = true;
  };
  const end = () => {
    moving.current = false;
  };
  return {
    scrollEventThrottle: 64,
    onScrollBeginDrag: begin,
    onScrollEndDrag: end,
    onMomentumScrollBegin: begin,
    onMomentumScrollEnd: end,
    onScroll: ({ nativeEvent }: NativeSyntheticEvent<NativeScrollEvent>) => {
      // Ignore native scroll events triggered by layout changes.
      if (moving.current && nativeEvent.contentSize.height > nativeEvent.layoutMeasurement.height) {
        hide?.();
      }
    },
  };
}

export function useWorkspaceBars(page: string) {
  const progress = useAnimatedValue(0);
  const [scrolling, setScrolling] = useState(false);
  const restore = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => {
    progress.setValue(0);
    return () => {
      setScrolling(false);
      clearTimeout(restore.current);
      restore.current = undefined;
    };
  }, [page, progress]);

  const hide = useCallback(() => {
    if (!restore.current) {
      setScrolling(true);
      Animated.timing(progress, { toValue: 1, duration: 180, useNativeDriver: true }).start();
    }
    clearTimeout(restore.current);
    restore.current = setTimeout(() => {
      setScrolling(false);
      restore.current = undefined;
      Animated.timing(progress, { toValue: 0, duration: 180, useNativeDriver: true }).start();
    }, 900);
  }, [progress]);
  return { progress, hide, scrolling };
}

export function WorkspaceBar({ progress, top, children, scrolling }: {
  progress: Animated.Value;
  top?: boolean;
  scrolling: boolean;
  children: ReactNode;
}) {
  const [height, setHeight] = useState(0);
  const translateY = Animated.multiply(progress, top ? -height : height);
  // Keep the bar's slot in the layout even while its contents slide away.
  // A missing or delayed measurement must never put controls under a bar.
  return (
    <View
      style={{ flexShrink: 0, overflow: "hidden" }}
      accessibilityElementsHidden={scrolling}
      importantForAccessibility={scrolling ? "no-hide-descendants" : "auto"}
    >
      <Animated.View
        onLayout={event => setHeight(event.nativeEvent.layout.height)}
        style={{ transform: [{ translateY }] }}
      >
        {children}
      </Animated.View>
    </View>
  );
}
