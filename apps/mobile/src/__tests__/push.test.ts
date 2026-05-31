import * as Notifications from 'expo-notifications';

import { registerPushToken } from '../api/notifications';
import { registerForPushNotifications } from '../lib/push';

// expo-notifications / expo-device are mocked granted in jest.setup.ts; this
// suite overrides per case. registerPushToken is mocked so no network is hit.
jest.mock('../api/notifications', () => ({ registerPushToken: jest.fn() }));

const mockedRegister = registerPushToken as jest.MockedFunction<typeof registerPushToken>;
const getPerms = Notifications.getPermissionsAsync as jest.Mock;
const reqPerms = Notifications.requestPermissionsAsync as jest.Mock;
const getToken = Notifications.getExpoPushTokenAsync as jest.Mock;

beforeEach(() => {
  jest.clearAllMocks(); // keeps the granted implementations from jest.setup
});

describe('registerForPushNotifications (project L3)', () => {
  it('registers the Expo token when permission is granted (P10n)', async () => {
    const result = await registerForPushNotifications('t');
    expect(result).toBe('ExponentPushToken[test]');
    expect(mockedRegister).toHaveBeenCalledWith('t', {
      token: 'ExponentPushToken[test]',
      platform: 'ios',
    });
  });

  it('returns null and does not register when permission is denied (P10n)', async () => {
    getPerms.mockResolvedValueOnce({ status: 'denied' });
    reqPerms.mockResolvedValueOnce({ status: 'denied' });
    const result = await registerForPushNotifications('t');
    expect(result).toBeNull();
    expect(mockedRegister).not.toHaveBeenCalled();
  });

  it('never throws when the token lookup fails (best-effort, P10n)', async () => {
    getToken.mockRejectedValueOnce(new Error('no token'));
    await expect(registerForPushNotifications('t')).resolves.toBeNull();
    expect(mockedRegister).not.toHaveBeenCalled();
  });
});
