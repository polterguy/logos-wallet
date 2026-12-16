import { screen } from '@testing-library/react-native';
import { Dimensions } from 'react-native';
import { MarketsScreen } from '@/features/exchange';
import { ProposalsScreen } from '@/features/governance';
import { HomeScreen, SendScreen } from '@/features/wallet';
import { TestLedger } from '../ledger-builder';
import { renderApp, setUp } from '../render';
import { serve } from '../serve';
import { server } from '../server';

const HOME = 'https://oak.example.com/magic/modules/logos/v1';
const SIZES = [390, 820, 1366];
const SCALES = [1, 1.3, 2];
const CASES = SIZES.flatMap((width) => SCALES.map((fontScale) => [width, fontScale] as const));
const SCREENS = {
  Home: [<HomeScreen key="h" />, 'Send'],
  Send: [<SendScreen key="s" />, 'Review'],
  Markets: [<MarketsScreen key="m" />, 'New deal'],
  Proposals: [<ProposalsScreen key="p" />, 'New proposal'],
} as const;

describe.each(Object.entries(SCREENS))('%s', (_name, [element, action]) => {
  it.each(CASES)('keeps its main action and full text at %d wide and %dx text', async (width, fontScale) => {
    const size = { width, height: 844, scale: 2, fontScale };
    Dimensions.set({ window: size, screen: size });
    const l = new TestLedger(HOME);
    server.use(...serve(l));
    await setUp(l.founder, { id: l.id, server: HOME });
    const view = await renderApp(element);
    expect((await screen.findAllByRole('button', { name: action })).length).toBeGreaterThan(0);
    // Text wraps; only the display amount may shrink to fit, and tab labels are capped.
    for (const t of view.container.queryAll((n) => n.type === 'Text')) {
      const { numberOfLines, adjustsFontSizeToFit, allowFontScaling } = t.props as Record<string, unknown>;
      if (numberOfLines) expect(adjustsFontSizeToFit).toBe(true);
      expect(allowFontScaling).not.toBe(false);
    }
  });
});
