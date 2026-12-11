import { memo, useId } from 'react';
import Svg, {
  Circle,
  Defs,
  Line,
  LinearGradient,
  Path,
  RadialGradient,
  Stop,
} from 'react-native-svg';

import type { CoachTone } from '@/features/goals/coach-voice';

type Props = {
  tone: CoachTone;
  size?: number;
};

export const CoachStateIcon = memo(function CoachStateIcon({
  tone,
  size = 44,
}: Props) {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, '');

  if (tone === 'critical') {
    const glowId = `${uid}-crit-glow`;
    const boltId = `${uid}-crit-bolt`;
    return (
      <Svg width={size} height={size} viewBox="0 0 44 44" fill="none">
        <Defs>
          <RadialGradient id={glowId} cx="50%" cy="50%" r="50%">
            <Stop offset="0%" stopColor="#EF4444" stopOpacity={0.34} />
            <Stop offset="68%" stopColor="#EF4444" stopOpacity={0.08} />
            <Stop offset="100%" stopColor="#EF4444" stopOpacity={0} />
          </RadialGradient>
          <LinearGradient id={boltId} x1="25%" y1="10%" x2="75%" y2="90%">
            <Stop offset="0%" stopColor="#FCA5A5" />
            <Stop offset="45%" stopColor="#F87171" />
            <Stop offset="100%" stopColor="#DC2626" />
          </LinearGradient>
        </Defs>
        <Circle cx={22} cy={22} r={21} fill={`url(#${glowId})`} />
        <Circle
          cx={22}
          cy={22}
          r={16.5}
          stroke="#F87171"
          strokeOpacity={0.32}
          strokeWidth={1.25}
        />
        <Path
          d="M24.2 10.5L14.5 23.2H21.2L19.6 33.5L29.5 20.6H22.8L24.2 10.5Z"
          fill={`url(#${boltId})`}
        />
        <Path
          d="M23.1 13.8L17.4 21.8H21.8L23.1 13.8Z"
          fill="#FEE2E2"
          fillOpacity={0.55}
        />
      </Svg>
    );
  }

  if (tone === 'behind') {
    const glowId = `${uid}-beh-glow`;
    const glassId = `${uid}-beh-glass`;
    return (
      <Svg width={size} height={size} viewBox="0 0 44 44" fill="none">
        <Defs>
          <RadialGradient id={glowId} cx="50%" cy="50%" r="50%">
            <Stop offset="0%" stopColor="#F59E0B" stopOpacity={0.3} />
            <Stop offset="70%" stopColor="#F59E0B" stopOpacity={0.07} />
            <Stop offset="100%" stopColor="#F59E0B" stopOpacity={0} />
          </RadialGradient>
          <LinearGradient id={glassId} x1="0%" y1="0%" x2="100%" y2="100%">
            <Stop offset="0%" stopColor="#FDE68A" />
            <Stop offset="55%" stopColor="#FBBF24" />
            <Stop offset="100%" stopColor="#D97706" />
          </LinearGradient>
        </Defs>
        <Circle cx={22} cy={22} r={21} fill={`url(#${glowId})`} />
        <Circle
          cx={22}
          cy={22}
          r={16.5}
          stroke="#FBBF24"
          strokeOpacity={0.3}
          strokeWidth={1.25}
        />
        {/* Hourglass frame */}
        <Line
          x1={15.5}
          y1={12.5}
          x2={28.5}
          y2={12.5}
          stroke={`url(#${glassId})`}
          strokeWidth={2}
          strokeLinecap="round"
        />
        <Line
          x1={15.5}
          y1={31.5}
          x2={28.5}
          y2={31.5}
          stroke={`url(#${glassId})`}
          strokeWidth={2}
          strokeLinecap="round"
        />
        <Path
          d="M17 13.2V16.2C17 18.6 19.6 20.4 22 22C24.4 20.4 27 18.6 27 16.2V13.2"
          stroke={`url(#${glassId})`}
          strokeWidth={1.7}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <Path
          d="M17 30.8V27.8C17 25.4 19.6 23.6 22 22C24.4 23.6 27 25.4 27 27.8V30.8"
          stroke={`url(#${glassId})`}
          strokeWidth={1.7}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {/* Sand falling */}
        <Path d="M19.3 15.8H24.7L22 19.3L19.3 15.8Z" fill="#FDE68A" fillOpacity={0.8} />
        <Path d="M18.6 29.8H25.4L22 25.6L18.6 29.8Z" fill="#F59E0B" />
      </Svg>
    );
  }

  if (tone === 'ahead') {
    const glowId = `${uid}-ah-glow`;
    const flameId = `${uid}-ah-flame`;
    return (
      <Svg width={size} height={size} viewBox="0 0 44 44" fill="none">
        <Defs>
          <RadialGradient id={glowId} cx="50%" cy="50%" r="50%">
            <Stop offset="0%" stopColor="#10B981" stopOpacity={0.32} />
            <Stop offset="70%" stopColor="#10B981" stopOpacity={0.07} />
            <Stop offset="100%" stopColor="#10B981" stopOpacity={0} />
          </RadialGradient>
          <LinearGradient id={flameId} x1="50%" y1="0%" x2="50%" y2="100%">
            <Stop offset="0%" stopColor="#A7F3D0" />
            <Stop offset="48%" stopColor="#34D399" />
            <Stop offset="100%" stopColor="#059669" />
          </LinearGradient>
        </Defs>
        <Circle cx={22} cy={22} r={21} fill={`url(#${glowId})`} />
        <Circle
          cx={22}
          cy={22}
          r={16.5}
          stroke="#34D399"
          strokeOpacity={0.32}
          strokeWidth={1.25}
        />
        <Path
          d="M22.8 10.6C23.5 14.5 27.9 16.9 28.4 22.1C28.8 26.5 25.8 30.8 21.8 31.4C17.4 32 14.2 28.6 14.4 24.1C14.6 20.6 16.6 18.2 18.4 16.4C18.3 18.3 19.3 19.6 20.5 20C20.2 16.3 21.1 13.1 22.8 10.6Z"
          fill={`url(#${flameId})`}
        />
        <Path
          d="M22.1 21.6C23.6 23.2 24.5 24.8 24.3 26.9C24.1 28.6 22.8 29.8 21.4 29.8C19.8 29.8 18.8 28.4 19 26.6C19.2 24.7 20.6 23.1 22.1 21.6Z"
          fill="#ECFDF5"
          fillOpacity={0.85}
        />
      </Svg>
    );
  }

  if (tone === 'prep') {
    const glowId = `${uid}-pr-glow`;
    const starId = `${uid}-pr-star`;
    return (
      <Svg width={size} height={size} viewBox="0 0 44 44" fill="none">
        <Defs>
          <RadialGradient id={glowId} cx="50%" cy="50%" r="50%">
            <Stop offset="0%" stopColor="#F59E0B" stopOpacity={0.28} />
            <Stop offset="70%" stopColor="#F59E0B" stopOpacity={0.06} />
            <Stop offset="100%" stopColor="#F59E0B" stopOpacity={0} />
          </RadialGradient>
          <LinearGradient id={starId} x1="50%" y1="0%" x2="50%" y2="100%">
            <Stop offset="0%" stopColor="#FEF3C7" />
            <Stop offset="55%" stopColor="#FBBF24" />
            <Stop offset="100%" stopColor="#D97706" />
          </LinearGradient>
        </Defs>
        <Circle cx={22} cy={22} r={21} fill={`url(#${glowId})`} />
        <Circle
          cx={22}
          cy={22}
          r={16.5}
          stroke="#F59E0B"
          strokeOpacity={0.28}
          strokeWidth={1.25}
        />
        {/* Four-point north star above horizon */}
        <Path
          d="M22 11.5L24.1 18.1L30.5 20.2L24.1 22.3L22 28.8L19.9 22.3L13.5 20.2L19.9 18.1L22 11.5Z"
          fill={`url(#${starId})`}
        />
        <Line
          x1={14}
          y1={30.5}
          x2={30}
          y2={30.5}
          stroke="#FBBF24"
          strokeOpacity={0.55}
          strokeWidth={1.5}
          strokeLinecap="round"
        />
      </Svg>
    );
  }

  // steady
  const glowId = `${uid}-st-glow`;
  const needleId = `${uid}-st-needle`;
  return (
    <Svg width={size} height={size} viewBox="0 0 44 44" fill="none">
      <Defs>
        <RadialGradient id={glowId} cx="50%" cy="50%" r="50%">
          <Stop offset="0%" stopColor="#94A3B8" stopOpacity={0.26} />
          <Stop offset="70%" stopColor="#94A3B8" stopOpacity={0.05} />
          <Stop offset="100%" stopColor="#94A3B8" stopOpacity={0} />
        </RadialGradient>
        <LinearGradient id={needleId} x1="0%" y1="0%" x2="100%" y2="100%">
          <Stop offset="0%" stopColor="#F1F5F9" />
          <Stop offset="100%" stopColor="#94A3B8" />
        </LinearGradient>
      </Defs>
      <Circle cx={22} cy={22} r={21} fill={`url(#${glowId})`} />
      <Circle
        cx={22}
        cy={22}
        r={16.5}
        stroke="#94A3B8"
        strokeOpacity={0.34}
        strokeWidth={1.25}
      />
      <Circle
        cx={22}
        cy={22}
        r={10.5}
        stroke="#94A3B8"
        strokeOpacity={0.22}
        strokeWidth={1}
      />
      <Path d="M27.8 16.2L23.9 23.9L16.2 27.8L20.1 20.1L27.8 16.2Z" fill={`url(#${needleId})`} />
      <Circle cx={22} cy={22} r={2} fill="#0F172A" />
    </Svg>
  );
});
