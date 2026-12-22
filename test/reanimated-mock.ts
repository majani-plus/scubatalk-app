// Minimal Reanimated stand-in: its own mock boots the native module, which Jest doesn't have.
const { View } = jest.requireActual<typeof import('react-native')>('react-native');
const chain: object = new Proxy({}, { get: () => () => chain });
export default { View, createAnimatedComponent: (c: unknown) => c };
export const Easing = { bezier: () => () => 0 };
export const FadeIn = chain;
export const FadeOut = chain;
export const ReduceMotion = { System: 'system', Always: 'always', Never: 'never' };
export const useReducedMotion = () => false;
export const useSharedValue = (v: unknown) => ({ get: () => v, set: () => {} });
export const useAnimatedStyle = (f: () => object) => f();
export const withTiming = (v: unknown) => v;
export const withSequence = (...v: unknown[]) => v.at(-1);
