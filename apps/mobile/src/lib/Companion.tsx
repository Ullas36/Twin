import { useEffect, useRef } from "react";
import { Animated, Easing, AccessibilityInfo } from "react-native";
import Svg, { Circle, Ellipse, G, Path, Rect, Text as SvgText } from "react-native-svg";
import type { Pose } from "@twin/core";

const AEllipse = Animated.createAnimatedComponent(Ellipse);
const ARect = Animated.createAnimatedComponent(Rect);

/** The Twin character from the web prototype, drawn with the same shapes and colours. */
export function Companion({ pose, ink = "#16161a", height = 180 }: { pose: Pose; ink?: string; height?: number }) {
  const arm = useRef(new Animated.Value(0)).current;
  const lid = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    let reduce = false;
    let typing: Animated.CompositeAnimation | null = null;
    let blink: Animated.CompositeAnimation | null = null;
    AccessibilityInfo.isReduceMotionEnabled().then((r) => {
      reduce = r;
      if (reduce) return;
      blink = Animated.loop(Animated.sequence([
        Animated.delay(3700),
        Animated.timing(lid, { toValue: 1, duration: 90, useNativeDriver: false }),
        Animated.timing(lid, { toValue: 0, duration: 90, useNativeDriver: false }),
      ]));
      blink.start();
      if (pose === "work") {
        typing = Animated.loop(Animated.sequence([
          Animated.timing(arm, { toValue: 1, duration: 350, easing: Easing.inOut(Easing.ease), useNativeDriver: false }),
          Animated.timing(arm, { toValue: 0, duration: 350, easing: Easing.inOut(Easing.ease), useNativeDriver: false }),
        ]));
        typing.start();
      } else arm.setValue(0);
    });
    return () => { typing?.stop(); blink?.stop(); };
  }, [pose, arm, lid]);

  const look = pose === "nudge" ? -5 : 0;
  const mouth = pose === "happy" ? "M186 182q14 14 28 0" : pose === "nudge" ? "M192 186h16" : "M190 184q10 7 20 0";
  const leftY = arm.interpolate({ inputRange: [0, 1], outputRange: [226, 220] });
  const rightY = arm.interpolate({ inputRange: [0, 1], outputRange: [220, 226] });
  const lidH = lid.interpolate({ inputRange: [0, 1], outputRange: [0, 20] });

  return (
    <Svg viewBox="0 0 400 300" width="100%" height={height} preserveAspectRatio="xMidYMax meet" accessible={false}>
      <Ellipse cx="200" cy="286" rx="150" ry="10" fill="rgba(0,0,0,.12)" />
      <Rect x="40" y="232" width="320" height="16" rx="6" fill="#7a4f2a" />
      <Rect x="40" y="232" width="320" height="5" rx="2" fill="#a46c3c" />
      <Rect x="70" y="248" width="12" height="40" fill="#6a4423" />
      <Rect x="318" y="248" width="12" height="40" fill="#6a4423" />
      <Path d="M138 232c-6-70 26-118 62-118s68 48 62 118z" fill="#ff8a5c" />
      <Path d="M240 140c18 22 26 52 22 92h-18c4-40-2-70-4-92z" fill="#e8693c" />
      <Ellipse cx="185" cy="132" rx="14" ry="8" fill="#ffb08f" opacity={0.7} />
      <Circle cx="180" cy="160" r="9" fill="#fff" />
      <Circle cx="220" cy="160" r="9" fill="#fff" />
      <Circle cx={182 + look} cy="163" r="4.5" fill="#16161a" />
      <Circle cx={222 + look} cy="163" r="4.5" fill="#16161a" />
      <ARect x="170" y="150" width="20" height={lidH} fill="#ff8a5c" />
      <ARect x="210" y="150" width="20" height={lidH} fill="#ff8a5c" />
      <Path d={mouth} stroke="#16161a" strokeWidth="3" fill="none" strokeLinecap="round" />
      <Circle cx="166" cy="180" r="6" fill="#ff6a6a" opacity={0.35} />
      <Circle cx="234" cy="180" r="6" fill="#ff6a6a" opacity={0.35} />
      <Path d="M150 232l10-44h80l10 44z" fill="#2b2d36" />
      <Path d="M150 232h100l6 4H144z" fill="#4a4d5a" />
      <Circle cx="200" cy="212" r="4" fill="#7d97ff" />
      <AEllipse cx="160" cy={leftY} rx="12" ry="8" fill="#e8693c" />
      <AEllipse cx="240" cy={rightY} rx="12" ry="8" fill="#e8693c" />
      {pose === "break" && (
        <G>
          <Rect x="282" y="206" width="26" height="26" rx="5" fill="#fff" />
          <Path d="M308 212q12 0 12 9t-12 9" stroke="#fff" strokeWidth="4" fill="none" />
        </G>
      )}
      {pose === "paused" && (
        <G fill={ink}>
          <SvgText x="250" y="120" fontSize="22" fontWeight="700">z</SvgText>
          <SvgText x="268" y="100" fontSize="16" fontWeight="700">z</SvgText>
        </G>
      )}
      {/* desk lamp */}
      <Rect x="62" y="222" width="34" height="10" rx="4" fill="#16161a" />
      <Path d="M78 222L70 160" stroke="#16161a" strokeWidth="5" />
      <Path d="M52 168l34-26 14 22-38 12z" fill="#16161a" />
    </Svg>
  );
}
