import { Tabs } from 'expo-router';
import Svg, { Circle, Path } from 'react-native-svg';
import { colors } from '../../theme';

function TunerIcon({ color }: { color: string }) {
  return (
    <Svg width={25} height={25} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2}>
      <Circle cx={12} cy={9.5} r={6} />
      <Path d="M9.6 15.2L12 19l2.4-3.8" strokeLinejoin="round" />
      <Path d="M12 19v3" strokeLinecap="round" />
    </Svg>
  );
}

function MetronomeIcon({ color }: { color: string }) {
  return (
    <Svg width={25} height={25} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2}>
      <Path d="M9 3h6l4.5 18h-15L9 3z" strokeLinejoin="round" />
      <Path d="M12 16L17 6" strokeLinecap="round" />
      <Path d="M6.5 15h11" />
    </Svg>
  );
}

export default function TabLayout() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.green,
        tabBarInactiveTintColor: '#8a8b92',
        tabBarStyle: { backgroundColor: colors.bgDeep, borderTopColor: colors.line },
        tabBarLabelStyle: { fontSize: 12 },
        sceneStyle: { backgroundColor: colors.bg },
      }}
    >
      <Tabs.Screen name="index" options={{ title: 'Tuner', tabBarIcon: ({ color }) => <TunerIcon color={String(color)} /> }} />
      <Tabs.Screen name="metronome" options={{ title: 'Metronome', tabBarIcon: ({ color }) => <MetronomeIcon color={String(color)} /> }} />
    </Tabs>
  );
}
