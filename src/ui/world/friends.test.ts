import { FRIENDS } from '../../core/world';
import { friendIcon, friendSvg, prefersReducedMotion } from './friends';

describe('friendSvg', () => {
  it.each(FRIENDS)('%s standing is tagged and still', (name) => {
    const s = friendSvg(name, 100, 200, 1, 'stand', 0);
    expect(s).toContain(`data-friend="${name}"`);
    expect(s).not.toContain('animation');
  });

  it.each(FRIENDS)('%s waving animates, and the delay shows', (name) => {
    const a = friendSvg(name, 100, 200, 1, 'wave', 0);
    expect(a).toContain(`data-friend="${name}"`);
    expect(a).toContain('animation');
    expect(friendSvg(name, 100, 200, 1, 'wave', 0.4)).not.toBe(a);
  });

  it('the three friends are three different pieces of art', () => {
    const art = FRIENDS.map((n) => friendSvg(n, 100, 200, 1, 'stand', 0).replace(/beep|boom|room/g, ''));
    expect(new Set(art).size).toBe(3);
  });

  it('sits feet at (x, feetY), ROBO_WORLD_H * scale tall, centred on x', () => {
    for (const n of FRIENDS) {
      const m = friendSvg(n, 100, 200, 0.5, 'stand', 0).match(/<svg x="([\d.-]+)" y="([\d.-]+)" width="([\d.-]+)" height="([\d.-]+)"/);
      expect(m).not.toBeNull();
      const [x, y, w, h] = m!.slice(1).map(Number);
      expect(h).toBeCloseTo(12);
      expect(y + h).toBeCloseTo(200);
      expect(x + w / 2).toBeCloseTo(100);
      expect(w / 2).toBeLessThanOrEqual(9 * 0.5);
    }
  });

  it('does not carry the source sheet: no white background rect, no ground line, no markers', () => {
    for (const n of FRIENDS) {
      const s = friendSvg(n, 100, 200, 1, 'wave', 0);
      expect(s).not.toMatch(/<rect (y="80" )?width="400"/);
      expect(s).not.toContain('ROBOT-');
      expect(s).not.toContain('ground');
    }
  });
});

describe('friendIcon', () => {
  it.each(FRIENDS)('%s is a standalone svg with a viewBox and no animation', (name) => {
    const s = friendIcon(name);
    expect(s.startsWith('<svg')).toBe(true);
    expect(s).toContain('viewBox=');
    expect(s).not.toContain('animation');
  });
});

describe('prefersReducedMotion', () => {
  afterEach(() => vi.unstubAllGlobals());
  it('is false where matchMedia is missing', () => {
    vi.stubGlobal('matchMedia', undefined);
    expect(prefersReducedMotion()).toBe(false);
  });
  it('follows the media query', () => {
    vi.stubGlobal('matchMedia', (q: string) => ({ matches: q.includes('reduce'), media: q }));
    expect(prefersReducedMotion()).toBe(true);
  });
});
