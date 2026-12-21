import { Platform } from 'react-native';

export const colors = {
  bg: '#1b1c1f',
  bgDeep: '#141517',
  surface: '#26272b',
  surface2: '#303136',
  card: '#222327',
  line: 'rgba(255,255,255,0.07)',
  text: '#f4f4f5',
  muted: '#9a9ba3',
  green: '#1fd38f',
  greenInk: '#0b2219',
  amber: '#f5c451',
  red: '#ff6b5b',
};

export const fonts = {
  /** SF Pro Rounded on iOS, for the wordmark. */
  rounded: Platform.select({ ios: 'ui-rounded', default: undefined }),
};
