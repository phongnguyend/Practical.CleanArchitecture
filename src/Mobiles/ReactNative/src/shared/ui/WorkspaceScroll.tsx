import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { Animated, View, useAnimatedValue, type NativeScrollEvent, type NativeSyntheticEvent } from "react-native";

export const WorkspaceScroll = createContext<(() => void) | undefined>(undefined);

export const WorkspaceLayout = createContext({ header: 0, footer: 0, scrolling: false });

export function useBarPadding(bottom = 32) {
  const { header, footer } = useContext(WorkspaceLayout);
  return { paddingTop: header + 16, paddingBottom: footer + bottom };
}

export function useWorkspaceScroll() {
  const hide = useContext(WorkspaceScroll);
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
      // Layout updates from restoring the bars also emit native scroll events.
      if (moving.current && nativeEvent.contentSize.height > nativeEvent.layoutMeasurement.height) {
        hide?.();
      }
    },
  };
}

export function useWorkspaceBars(page: string) {
  const progress = useAnimatedValue(0);
  const [scrolling, setScrolling] = useState(false);
  const [header, measureHeader] = useState(0);
  const [footer, measureFooter] = useState(0);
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
  return { progress, hide, measureHeader, measureFooter, space: { header, footer, scrolling } };
}

export function WorkspaceBar({ progress, top, children, measure }: {
  progress: Animated.Value;
  top?: boolean;
  measure: (height: number) => void;
  children: ReactNode;
}) {
  const [height, setHeight] = useState(0);
  const translateY = Animated.multiply(progress, top ? -height : height);
  return (
    <View style={{ position: "absolute", left: 0, right: 0, top: top ? 0 : undefined, bottom: top ? undefined : 0, zIndex: 2, overflow: "hidden" }} pointerEvents="box-none">
      <Animated.View onLayout={event => {
        setHeight(event.nativeEvent.layout.height);
        measure(event.nativeEvent.layout.height);
      }}
        style={{ transform: [{ translateY }] }}>
        {children}
      </Animated.View>
    </View>
  );
}
