// The app's first module. @noble/hashes reads globalThis.crypto once, when it loads, and in a release build Expo Router
// may load a route that uses it before app/_layout.tsx runs. So the random source has to exist before the router does.
import 'react-native-get-random-values';
import 'expo-router/entry';
