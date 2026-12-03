import { TestBed } from '@angular/core/testing';
import { ScreenWake } from '../model/cooking.model';
import { ScreenWakeLock } from './screen-wake';

/** A simulated `WakeLockSentinel`: `drop()` is the browser releasing it (page hidden). */
class Sentinel extends EventTarget {
  released = false;
  async release(): Promise<void> {
    this.released = true;
  }
  drop(): void {
    this.released = true;
    this.dispatchEvent(new Event('release'));
  }
}

/** A simulated `navigator.wakeLock`: grants a sentinel, or refuses when `refuse` is set. */
class WakeLockApi {
  refuse = false;
  readonly granted: Sentinel[] = [];
  readonly request = vi.fn(async (type: string) => {
    if (type !== 'screen' || this.refuse) throw new DOMException('Refused', 'NotAllowedError');
    const sentinel = new Sentinel();
    this.granted.push(sentinel);
    return sentinel;
  });
}

describe('ScreenWakeLock (Screen Wake Lock API simulated)', () => {
  let visibility: DocumentVisibilityState;
  let states: ScreenWake[];
  const report = (state: ScreenWake) => states.push(state);

  function install(api: WakeLockApi | undefined): ScreenWakeLock {
    Object.defineProperty(document.defaultView!.navigator, 'wakeLock', {
      value: api,
      configurable: true,
    });
    return TestBed.configureTestingModule({ providers: [ScreenWakeLock] }).inject(ScreenWakeLock);
  }

  function show(state: DocumentVisibilityState): void {
    visibility = state;
    document.dispatchEvent(new Event('visibilitychange'));
  }

  /** Lets the simulated browser answer. */
  const settle = () => new Promise((resolve) => setTimeout(resolve));

  beforeEach(() => {
    visibility = 'visible';
    states = [];
    Object.defineProperty(document, 'visibilityState', {
      get: () => visibility,
      configurable: true,
    });
  });

  afterEach(() => {
    delete (document as unknown as Record<string, unknown>)['visibilityState'];
    delete (document.defaultView!.navigator as unknown as Record<string, unknown>)['wakeLock'];
  });

  it('present: keeps the screen on, and asking twice asks the browser once', async () => {
    const api = new WakeLockApi();
    const lock = install(api);
    lock.hold(report);
    lock.hold(report);
    await settle();
    expect(api.request).toHaveBeenCalledTimes(1);
    expect(api.request).toHaveBeenCalledWith('screen');
    expect(states).toEqual([ScreenWake.Held]);
  });

  it('absent: reports unavailable, and nothing throws', () => {
    const lock = install(undefined);
    expect(() => lock.hold(report)).not.toThrow();
    expect(states).toEqual([ScreenWake.Unavailable]);
    expect(() => lock.release()).not.toThrow();
  });

  it('refused: reports unavailable; granted when the page comes back into view', async () => {
    const api = new WakeLockApi();
    api.refuse = true;
    const lock = install(api);
    lock.hold(report);
    await settle();
    expect(states).toEqual([ScreenWake.Unavailable]);
    api.refuse = false;
    show('hidden');
    show('visible');
    await settle();
    expect(states).toEqual([ScreenWake.Unavailable, ScreenWake.Held]);
  });

  it('visibilitychange: the lock dropped while hidden is asked again on return', async () => {
    const api = new WakeLockApi();
    const lock = install(api);
    lock.hold(report);
    await settle();
    show('hidden');
    api.granted[0].drop();
    await settle();
    expect(api.request).toHaveBeenCalledTimes(1); // a hidden page does not ask
    show('visible');
    await settle();
    expect(api.request).toHaveBeenCalledTimes(2);
    expect(states).toEqual([ScreenWake.Held, ScreenWake.Held]);
    show('visible'); // still held: not asked again
    await settle();
    expect(api.request).toHaveBeenCalledTimes(2);
  });

  it('a page opened hidden asks only once it is in view', async () => {
    const api = new WakeLockApi();
    const lock = install(api);
    visibility = 'hidden';
    lock.hold(report);
    await settle();
    expect(api.request).not.toHaveBeenCalled();
    show('visible');
    await settle();
    expect(states).toEqual([ScreenWake.Held]);
  });

  it('release: lets the screen sleep, reports off, and stops asking on return', async () => {
    const api = new WakeLockApi();
    const lock = install(api);
    lock.hold(report);
    await settle();
    lock.release();
    expect(api.granted[0].released).toBe(true);
    expect(states).toEqual([ScreenWake.Held, ScreenWake.Off]);
    show('hidden');
    show('visible');
    await settle();
    expect(api.request).toHaveBeenCalledTimes(1);
  });

  it('left while the browser answers: the lock granted late is released at once', async () => {
    const api = new WakeLockApi();
    const lock = install(api);
    lock.hold(report);
    lock.release();
    await settle();
    expect(api.granted[0].released).toBe(true);
    expect(states).toEqual([ScreenWake.Off]);
  });

  it('taken back by the system while in view: asked again at once; a refusal says unavailable', async () => {
    const api = new WakeLockApi();
    const lock = install(api);
    lock.hold(report);
    await settle();
    api.granted[0].drop(); // battery saver, page still visible
    await settle();
    expect(api.request).toHaveBeenCalledTimes(2);
    expect(states).toEqual([ScreenWake.Held, ScreenWake.Held]);
    api.refuse = true;
    api.granted[1].drop();
    await settle();
    expect(states).toEqual([ScreenWake.Held, ScreenWake.Held, ScreenWake.Unavailable]);
  });
});
