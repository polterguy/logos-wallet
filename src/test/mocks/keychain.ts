/** An in-memory keychain that remembers the rule each item was saved with. */
export const items = new Map<
  string,
  { username: string; password: string; accessControl?: string; accessible?: string }
>();
export const prompts: string[] = [];

export const ACCESS_CONTROL = {
  BIOMETRY_ANY_OR_DEVICE_PASSCODE: 'BiometryAnyOrDevicePasscode',
  DEVICE_PASSCODE: 'DevicePasscode',
  BIOMETRY_CURRENT_SET: 'BiometryCurrentSet',
};
export const ACCESSIBLE = { WHEN_UNLOCKED_THIS_DEVICE_ONLY: 'AccessibleWhenUnlockedThisDeviceOnly' };

type Options = {
  service: string;
  accessControl?: string;
  accessible?: string;
  authenticationPrompt?: { title: string };
};
export const setGenericPassword = jest.fn(async (username: string, password: string, o: Options) => {
  items.set(o.service, { username, password, accessControl: o.accessControl, accessible: o.accessible });
  return { service: o.service, storage: 'memory' };
});
export const getGenericPassword = jest.fn(async (o: Options) => {
  const item = items.get(o.service);
  if (item?.accessControl) prompts.push(o.authenticationPrompt?.title ?? '');
  return item
    ? { username: item.username, password: item.password, service: o.service, storage: 'memory' }
    : false;
});
export const resetGenericPassword = jest.fn(async (o: Options) => items.delete(o.service));
