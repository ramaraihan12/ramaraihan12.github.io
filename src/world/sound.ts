/** Silent until the visitor asks. Everything is synthesised: rain, the hum of the tubes, the till, a passing motorbike. */
export class Sound {
  on = false;
  private c?: AudioContext;
  private out!: GainNode;
  private hum!: GainNode;
  private eng!: GainNode;
  private eo!: OscillatorNode;
  private noise!: AudioBuffer;
  set(on: boolean) {
    if (on === this.on) return;
    if (on && !this.c) this.make();
    this.on = on;
    if (!this.c) return;
    if (on) this.c.resume();
    this.out.gain.setTargetAtTime(on ? 1 : 0, this.c.currentTime, 0.15);
  }
  private make() {
    const c = (this.c = new AudioContext()),
      n = (this.noise = c.createBuffer(1, c.sampleRate * 3, c.sampleRate)),
      d = n.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    this.out = c.createGain();
    this.out.gain.value = 0;
    this.out.connect(c.destination);
    const loop = (type: BiquadFilterType, f: number, q: number, g: number) => {
      const s = c.createBufferSource(),
        b = c.createBiquadFilter(),
        a = c.createGain();
      s.buffer = n;
      s.loop = true;
      b.type = type;
      b.frequency.value = f;
      b.Q.value = q;
      a.gain.value = g;
      s.connect(b).connect(a).connect(this.out);
      s.start(0, Math.random() * 3);
    };
    loop("bandpass", 2600, 0.35, 0.035);
    loop("lowpass", 420, 0.3, 0.05);
    loop("bandpass", 6200, 1.2, 0.012);
    this.hum = c.createGain();
    this.hum.gain.value = 0;
    for (const [f, g] of [
      [100, 0.5],
      [200, 0.3],
      [300, 0.12],
    ]) {
      const o = c.createOscillator(),
        q = c.createGain();
      o.frequency.value = f;
      q.gain.value = g;
      o.connect(q).connect(this.hum);
      o.start();
    }
    this.hum.connect(this.out);
    this.eng = c.createGain();
    this.eng.gain.value = 0;
    this.eo = c.createOscillator();
    this.eo.type = "sawtooth";
    this.eo.frequency.value = 78;
    const lp = c.createBiquadFilter();
    lp.frequency.value = 380;
    this.eo.connect(lp).connect(this.eng).connect(this.out);
    this.eo.start();
  }
  private hit(f: number, q: number, g: number, t: number) {
    if (!this.on || !this.c) return;
    const c = this.c,
      s = c.createBufferSource(),
      b = c.createBiquadFilter(),
      a = c.createGain();
    s.buffer = this.noise;
    b.type = "bandpass";
    b.frequency.value = f;
    b.Q.value = q;
    a.gain.setValueAtTime(g, c.currentTime);
    a.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + t);
    s.connect(b).connect(a).connect(this.out);
    s.start(0, Math.random() * 2, t);
  }
  private tone(f: number, t: number, g: number, wait = 0) {
    if (!this.on || !this.c) return;
    const c = this.c,
      o = c.createOscillator(),
      a = c.createGain(),
      w = c.currentTime + wait;
    o.type = "square";
    o.frequency.value = f;
    a.gain.setValueAtTime(g, w);
    a.gain.setTargetAtTime(0, w + t * 0.6, t * 0.2);
    o.connect(a).connect(this.out);
    o.start(w);
    o.stop(w + t * 2);
  }
  play(what: "breaker" | "cut" | "plug" | "till" | "arrive" | "known" | "tube") {
    ({
      breaker: () => {
        this.hit(950, 2, 0.9, 0.07);
        this.hit(180, 1.5, 1, 0.16);
      },
      cut: () => {
        this.hit(3200, 1.2, 0.5, 0.05);
        this.hit(500, 1, 0.4, 0.12);
      },
      plug: () => this.hit(1500, 3, 0.5, 0.06),
      till: () => {
        this.tone(1760, 0.05, 0.025);
        this.hit(2400, 5, 0.2, 0.05);
      },
      arrive: () => this.tone(1174, 0.06, 0.02),
      known: () => {
        this.tone(587, 0.06, 0.02);
        this.tone(587, 0.06, 0.02, 0.11);
      },
      tube: () => this.hit(4200, 9, 0.05, 0.025),
    })[what]();
  }
  mix(name: number, bike: number, speed: number) {
    if (!this.on || !this.c) return;
    const t = this.c.currentTime;
    this.hum.gain.setTargetAtTime(0.016 * name, t, 0.05);
    this.eng.gain.setTargetAtTime(0.16 * bike, t, 0.08);
    this.eo.frequency.setTargetAtTime(78 + speed * 9, t, 0.1);
  }
  dispose() {
    this.c?.close();
    this.c = undefined;
    this.on = false;
  }
}
