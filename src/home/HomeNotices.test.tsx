import { act, cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { registerSW } from 'virtual:pwa-register';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { watchInstallPrompt } from '../offline/install';
import { registerServiceWorker } from '../offline/updates';
import { HomeNotices } from './HomeNotices';
import { InstallGuide } from '../offline/InstallGuide';

vi.mock('virtual:pwa-register', () => ({ registerSW: vi.fn() }));

const iPhone = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) Safari/604.1';
const mac = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Safari/605.1.15';

function pretendDevice(userAgent: string, maxTouchPoints = 0) {
  vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue(userAgent);
  Object.defineProperty(navigator, 'maxTouchPoints', { value: maxTouchPoints, configurable: true });
}

function offerInstall() {
  const prompt = vi.fn(() => Promise.resolve());
  const event = Object.assign(new Event('beforeinstallprompt', { cancelable: true }), { prompt });
  act(() => {
    window.dispatchEvent(event);
  });
  return { event, prompt };
}

const notice = () => screen.queryByRole('region', { name: 'Install DuckDeck' });

beforeAll(() => {
  watchInstallPrompt();
});

afterEach(() => {
  localStorage.clear();
  vi.restoreAllMocks();
});

describe('the notice about installing', () => {
  it('opens the browser’s own question where there is one', async () => {
    const onInstallHelp = vi.fn();
    render(<HomeNotices onInstallHelp={onInstallHelp} />);
    expect(notice()).not.toBeInTheDocument();
    const { event, prompt } = offerInstall();
    expect(event.defaultPrevented).toBe(true);
    await userEvent.click(screen.getByRole('button', { name: 'Install' }));
    expect(prompt).toHaveBeenCalledOnce();
    expect(onInstallHelp).not.toHaveBeenCalled();
    expect(notice()).not.toBeInTheDocument();
  });

  it('shows the way on an iPhone or iPad', async () => {
    pretendDevice(iPhone);
    const onInstallHelp = vi.fn();
    render(<HomeNotices onInstallHelp={onInstallHelp} />);
    expect(notice()).toHaveTextContent('without your progress from the browser');
    await userEvent.click(screen.getByRole('button', { name: 'Show me how' }));
    expect(onInstallHelp).toHaveBeenCalledOnce();

    cleanup();
    pretendDevice(mac, 5);
    render(<InstallGuide />);
    expect(screen.getAllByRole('listitem')[1]).toHaveTextContent('Add to Home Screen');
  });

  it('stays away on a Mac, in the installed app, and once the player closed it', async () => {
    pretendDevice(mac);
    render(<HomeNotices onInstallHelp={vi.fn()} />);
    expect(notice()).not.toBeInTheDocument();

    cleanup();
    pretendDevice(iPhone);
    const matching = { matches: true } as MediaQueryList;
    const spy = vi.spyOn(window, 'matchMedia').mockReturnValue(matching);
    render(<HomeNotices onInstallHelp={vi.fn()} />);
    expect(notice()).not.toBeInTheDocument();
    spy.mockRestore();

    cleanup();
    render(<HomeNotices onInstallHelp={vi.fn()} />);
    await userEvent.click(screen.getByRole('button', { name: 'Not now' }));
    expect(notice()).not.toBeInTheDocument();
    cleanup();
    render(<HomeNotices onInstallHelp={vi.fn()} />);
    expect(notice()).not.toBeInTheDocument();
  });
});

// This comes last, because the new version stays ready until the page reloads.
describe('the notice about a new version', () => {
  it('appears when one is ready, and moves to it when the player agrees', async () => {
    const applyUpdate = vi.fn(() => Promise.resolve());
    vi.mocked(registerSW).mockReturnValue(applyUpdate);
    registerServiceWorker();
    render(<HomeNotices onInstallHelp={vi.fn()} />);
    expect(screen.queryByText(/new version/)).not.toBeInTheDocument();
    act(() => {
      vi.mocked(registerSW).mock.calls[0]?.[0]?.onNeedRefresh?.();
    });
    expect(applyUpdate).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole('button', { name: 'Update now' }));
    expect(applyUpdate).toHaveBeenCalledOnce();
  });
});
