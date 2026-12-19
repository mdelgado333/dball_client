// Progress and language sync between the device and the account (context/Session).
import React from 'react';
import { AppState, AppStateStatus } from 'react-native';
import { act, render, waitFor } from '@testing-library/react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import i18n, { setLanguage } from '../i18n';
import { SessionProvider, useSession } from '../context/Session';
import ProgressService from '../services/progress.service';
import ProfileService from '../services/profile.service';

let mockSignedIn = true;
jest.mock('../lib/supabase', () => ({
  supabase: {
    auth: {
      getSession: jest.fn(async () => ({ data: { session: mockSignedIn ? { user: { id: 'user-1' } } : null } })),
      onAuthStateChange: jest.fn(() => ({ data: { subscription: { unsubscribe: jest.fn() } } })),
    },
  },
}));
jest.mock('../services/progress.service', () => ({
  __esModule: true,
  default: { save: jest.fn(), list: jest.fn(), clear: jest.fn() },
}));
jest.mock('../services/profile.service', () => ({
  __esModule: true,
  default: { getLanguage: jest.fn(), setLanguage: jest.fn() },
}));
jest.mock('../context/Purchases', () => ({
  usePurchases: () => ({ configured: false, isSubscriber: false, ownedPrograms: new Set() }),
}));
jest.mock('../context/Content', () => ({
  useContent: () => ({ findDay: mockFindDay, status: 'ready' }),
}));
const mockFindDay = (id: string) => (id === 'removed-day' ? undefined : { day: { id } });

const save = ProgressService.save as jest.Mock;
const list = ProgressService.list as jest.Mock;
const getLanguage = ProfileService.getLanguage as jest.Mock;
const saveLanguage = ProfileService.setLanguage as jest.Mock;

let session: ReturnType<typeof useSession>;
function Probe() {
  session = useSession();
  return null;
}
const mount = () => render(<SessionProvider><Probe /></SessionProvider>);

let appStateHandler: ((s: AppStateStatus) => void) | undefined;
beforeEach(async () => {
  jest.clearAllMocks();
  mockSignedIn = true;
  await AsyncStorage.clear();
  await i18n.changeLanguage('es');
  save.mockResolvedValue(undefined);
  list.mockResolvedValue([]);
  getLanguage.mockResolvedValue('es');
  saveLanguage.mockResolvedValue(undefined);
  jest.spyOn(AppState, 'addEventListener').mockImplementation((_event, handler) => {
    appStateHandler = handler as (s: AppStateStatus) => void;
    return { remove: jest.fn() } as never;
  });
});

describe('progress', () => {
  it('on sign-in uploads what was done on the device and merges the account copy', async () => {
    await AsyncStorage.setItem(
      'completed-days-v1',
      JSON.stringify([
        { dayId: 'day-a', completedAt: '2026-12-01T10:00:00Z' },
        { dayId: 'removed-day', completedAt: '2026-12-01T10:00:00Z' },
      ])
    );
    list.mockResolvedValue([{ dayId: 'day-b', completedAt: '2026-12-02T10:00:00Z' }]);
    mount();

    await waitFor(() => expect(session.completed.has('day-b')).toBe(true));
    expect(session.completed.has('day-a')).toBe(true);
    const uploaded = save.mock.calls.flatMap(([rows]) => rows.map((r: { dayId: string }) => r.dayId));
    expect(uploaded).toContain('day-a');
    expect(uploaded).not.toContain('removed-day');
  });

  it('keeps a day done offline and uploads it when the app returns to the foreground', async () => {
    mount();
    await waitFor(() => expect(list).toHaveBeenCalled());

    save.mockRejectedValue(new Error('offline'));
    act(() => session.completeDay('day-offline', 1800));
    expect(session.completed.has('day-offline')).toBe(true);

    save.mockClear();
    save.mockResolvedValue(undefined);
    await act(async () => appStateHandler?.('active'));

    await waitFor(() =>
      expect(save).toHaveBeenCalledWith(expect.arrayContaining([expect.objectContaining({ dayId: 'day-offline' })]))
    );
    expect(session.completed.has('day-offline')).toBe(true);
  });

  it('keeps the first completion date when both copies have the same day', async () => {
    await AsyncStorage.setItem('completed-days-v1', JSON.stringify([{ dayId: 'day-a', completedAt: '2026-12-05T10:00:00Z' }]));
    list.mockResolvedValue([{ dayId: 'day-a', completedAt: '2026-12-01T10:00:00Z' }]);
    mount();
    await waitFor(() => expect(session.completions[0]?.completedAt).toBe('2026-12-01T10:00:00Z'));
    expect(session.completions).toHaveLength(1);
  });
});

describe('language', () => {
  it('applies the language saved on the account when signing in on a new phone', async () => {
    getLanguage.mockResolvedValue('en');
    mount();
    await waitFor(() => expect(i18n.language).toBe('en'));
    expect(saveLanguage).not.toHaveBeenCalled();
  });

  it("stores the phone's language on an account that has none yet", async () => {
    getLanguage.mockResolvedValue(null);
    mount();
    await waitFor(() => expect(saveLanguage).toHaveBeenCalledWith('es'));
  });

  it('saves a language picked in Ajustes to the account', async () => {
    mount();
    await waitFor(() => expect(getLanguage).toHaveBeenCalled());
    await act(async () => setLanguage('en'));
    expect(saveLanguage).toHaveBeenCalledWith('en');
  });
});
