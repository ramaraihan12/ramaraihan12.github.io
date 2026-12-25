/** How long the graphics card is busy with one frame, measured now and then. */
export class Gauge {
  private x: { TIME_ELAPSED_EXT: number; GPU_DISJOINT_EXT: number } | null;
  private q: WebGLQuery | null = null;
  /** a measurement is under way */
  private out = false;
  private mine = false;
  constructor(
    private gl: WebGL2RenderingContext,
    private got: (ms: number) => void,
  ) {
    this.x = gl.getExtension("EXT_disjoint_timer_query_webgl2");
  }
  begin() {
    const { gl, x, q } = this;
    if (x && q && this.out && gl.getQueryParameter(q, gl.QUERY_RESULT_AVAILABLE)) {
      this.out = false;
      const ms = gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6;
      if (!gl.getParameter(x.GPU_DISJOINT_EXT) && ms > 0) this.got(ms);
    }
    this.mine = !this.out;
    if (this.mine && x) gl.beginQuery(x.TIME_ELAPSED_EXT, (this.q ??= gl.createQuery())!);
  }
  end() {
    const { gl, x } = this;
    if (!this.mine) return;
    this.mine = false;
    this.out = true;
    if (x) return gl.endQuery(x.TIME_ELAPSED_EXT);
    // Safari has no such clock: how long until the card says it's done. That includes any waiting, so it errs on the slow side.
    const f = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0),
      since = performance.now(),
      { port1, port2 } = new MessageChannel();
    gl.flush();
    port1.onmessage = () => {
      const ms = performance.now() - since;
      if (f && !gl.isContextLost() && ms < 60 && gl.getSyncParameter(f, gl.SYNC_STATUS) !== gl.SIGNALED) return port2.postMessage(0);
      gl.deleteSync(f);
      port1.close();
      // not every frame: asking keeps the processor busy
      setTimeout(() => (this.out = false), 60);
      if (f) this.got(ms);
    };
    port2.postMessage(0);
  }
}

/** how much of the time between two frames the card may need after a step up */
export const SHARE = 0.55;

/**
 * How far above its first size this device can draw while the camera stands still, one step at a time.
 * The time between frames can't tell: at 60 Hz it's 16.7 ms whether the card is idle or nearly full. So a step up needs
 * the card's own time to leave plenty of room, for a good while. A step that turned out too much isn't tried again.
 */
export class Sharp {
  step = 0;
  /** the last step it may try */
  top = 0;
  /** the screen's own rhythm, in milliseconds between frames */
  beat = 1e3;
  private pace: number[] = [];
  private work: number[] = [];
  private late = 0;
  private n = 0;
  private ms = 0;
  took(ms: number) {
    this.work.push(ms);
  }
  /** the card's time for a frame, once it has been measured often enough */
  usual(n: number) {
    return this.work.length < n ? 0 : this.work.sort((a, b) => a - b)[this.work.length >> 1];
  }
  /** what it has seen so far says nothing about what comes next */
  forget() {
    this.work = [];
    this.late = this.n = this.ms = 0;
  }
  /** once per frame. still: drawn at this step's size, and nothing else going on. more: how many times the pixels the next step has. */
  frame(raw: number, still: boolean, more: number): -1 | 0 | 1 {
    this.pace.push(raw);
    if (this.pace.length === 60) {
      // no screen is taken for faster than 144 Hz
      this.beat = Math.max(6.9, Math.min(this.beat, this.pace.sort((a, b) => a - b)[30]));
      this.pace = [];
    }
    if (!still || this.beat === 1e3) {
      this.forget();
      return 0;
    }
    this.n++;
    this.ms += raw;
    if (raw > this.beat * 1.5) this.late++;
    const busy = () => this.work.sort((a, b) => a - b)[Math.floor(this.work.length * 0.9)] ?? 0;
    if (this.step && this.n >= 60 && (this.late > this.n * 0.1 || busy() > this.beat * 0.85)) return this.fall();
    if (this.ms < 2500) return 0;
    const up = this.step < this.top && this.work.length > 20 && this.late <= this.n * 0.02 && busy() * more < this.beat * SHARE;
    this.forget();
    if (!up) return 0;
    this.step++;
    return 1;
  }
  /** and never up here again */
  fall(): -1 {
    this.top = this.step = Math.max(0, this.step - 1);
    this.forget();
    return -1;
  }
}
