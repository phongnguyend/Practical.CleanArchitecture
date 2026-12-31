import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { Animated, useAnimatedValue, type NativeScrollEvent, type NativeSyntheticEvent } from "react-native";
import { useStyles } from "./ui";

export const WorkspaceScroll = createContext<{
  scrolling: boolean;
  hide?: () => void;
  headerHeight: number;
  footerHeight: number;
}>({ scrolling: false, headerHeight: 0, footerHeight: 0 });

export function useWorkspaceScroll(options: { floating?: boolean; gap?: number } = {}) {
  const { hide, headerHeight, footerHeight } = useContext(WorkspaceScroll);
  const { body } = useStyles();
  const moving = useRef(false);
  const begin = () => {
    moving.current = true;
  };
  const end = () => {
    moving.current = false;
  };
  return {
    // Only the ends of the content need clearance. Keep the viewport full height throughout the animation.
    contentContainerStyle: {
      ...body,
      gap: options.gap ?? body.gap,
      paddingTop: headerHeight + body.padding,
      paddingBottom: footerHeight + (options.floating ? 88 : body.paddingBottom),
    },
    scrollIndicatorInsets: { top: headerHeight, bottom: footerHeight },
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

export function WorkspaceBar({ progress, top, children, scrolling, height, onHeight, overlay = true }: {
  progress: Animated.Value;
  height: number;
  onHeight: (height: number) => void;
  overlay?: boolean;
  top?: boolean;
  scrolling: boolean;
  children: ReactNode;
}) {
  const translateY = Animated.multiply(progress, top ? -height : height);
  return (
    <Animated.View
      testID={top ? "workspace-header" : "workspace-footer"}
      onLayout={event => onHeight(event.nativeEvent.layout.height)}
      style={overlay && {
        position: "absolute", left: 0, right: 0, zIndex: 1,
        ...(top ? { top: 0 } : { bottom: 0 }),
        transform: [{ translateY }],
      }}
      pointerEvents={scrolling ? "none" : "auto"}
      accessibilityElementsHidden={scrolling}
      importantForAccessibility={scrolling ? "no-hide-descendants" : "auto"}
    >
      {children}
    </Animated.View>
  );
}
