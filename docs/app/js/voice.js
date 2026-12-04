// The microphone chain. Noise suppression has three modes:
//   off       echo cancellation and automatic gain only
//   standard  plus the browser's own noise suppression
//   strong    plus our own suppressor (core/dsp.js) in an AudioWorklet: hum and hiss filters,
//             spectral suppression and a voice gate. It is the default.
// The mic test plays your processed voice back to you with a level meter.

import { micConstraints, usesDenoise } from '../core/call.js?v=ab6bcb87d9';

export const NOISE_MODES = ['off', 'standard', 'strong'];

export class VoiceChain {
  constructor(getSettings) {
    this.getSettings = getSettings; // () => ({ noiseMode, sensitivity 0..1 })
    this.ctx = null;
    this.workletReady = null;
    this.pipes = new Set();
    this.onLevel = null;
  }

  ensureContext() {
    if (!this.ctx) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (Ctx) this.ctx = new Ctx();
    }
    if (this.ctx?.state === 'suspended') this.ctx.resume().catch(() => {});
    return this.ctx;
  }

  constraints() {
    const { noiseMode, micId = '' } = this.getSettings();
    const supported = navigator.mediaDevices?.getSupportedConstraints?.() || {};
    return micConstraints({ noiseMode, supported, inputId: micId });
  }

  /**
   * Opens the microphone and, in Strong mode, runs it through the worklet.
   * Returns { raw, out, track, chain, level }: track is what the other people get.
   */
  async open() {
    const { noiseMode, sensitivity } = this.getSettings();
    let raw;
    try {
      raw = await navigator.mediaDevices.getUserMedia({ audio: this.constraints(), video: false });
    } catch (err) {
      // The picked microphone was unplugged: use the default one.
      if (!this.getSettings().micId || (err?.name !== 'OverconstrainedError' && err?.name !== 'NotFoundError')) throw err;
      const { deviceId: _picked, ...audio } = this.constraints();
      raw = await navigator.mediaDevices.getUserMedia({ audio, video: false });
    }
    for (const t of raw.getAudioTracks()) if ('contentHint' in t) t.contentHint = 'speech';
    const pipe = { raw, out: raw, track: raw.getAudioTracks()[0], chain: null, level: null, mode: noiseMode === 'strong' ? 'standard' : noiseMode };
    const ctx = this.ensureContext();
    if (usesDenoise({ noiseMode }) && ctx?.audioWorklet && typeof AudioWorkletNode !== 'undefined') {
      try {
        this.workletReady ??= ctx.audioWorklet.addModule(new URL('./denoise-worklet.js?v=ab6bcb87d9', import.meta.url));
        await this.workletReady;
        const src = ctx.createMediaStreamSource(raw);
        const node = new AudioWorkletNode(ctx, 'tabtango-denoise', { processorOptions: { sensitivity } });
        const dest = ctx.createMediaStreamDestination();
        src.connect(node);
        node.connect(dest);
        node.port.onmessage = (e) => {
          pipe.level = e.data;
          this.onLevel?.(e.data);
        };
        pipe.out = dest.stream;
        pipe.track = dest.stream.getAudioTracks()[0];
        pipe.chain = { src, node, dest };
        pipe.mode = 'strong';
      } catch (err) {
        console.warn('tabtango: noise suppression is not available here', err);
        this.workletReady = null;
      }
    }
    this.pipes.add(pipe);
    return pipe;
  }

  close(pipe) {
    if (!pipe) return;
    this.pipes.delete(pipe);
    try {
      pipe.chain?.src.disconnect();
      pipe.chain?.node.disconnect();
    } catch {}
    for (const s of [pipe.raw, pipe.out]) s?.getTracks().forEach((t) => t.stop());
  }

  setSensitivity(value) {
    for (const p of this.pipes) p.chain?.node.port.postMessage({ sensitivity: value });
  }

  /** Hear yourself through the chain, with a level meter (0..1) reported to onMeter. */
  async startTest(onMeter) {
    this.stopTest();
    const pipe = await this.open();
    const ctx = this.ensureContext();
    const el = document.createElement('audio');
    el.autoplay = true;
    el.srcObject = pipe.out;
    el.hidden = true;
    document.body.append(el);
    el.play().catch(() => {});
    let timer = 0;
    if (ctx) {
      const source = ctx.createMediaStreamSource(pipe.out);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 512;
      source.connect(analyser);
      const buf = new Uint8Array(analyser.fftSize);
      timer = setInterval(() => {
        analyser.getByteTimeDomainData(buf);
        let sum = 0;
        for (const v of buf) sum += ((v - 128) / 128) ** 2;
        onMeter?.(Math.min(1, Math.sqrt(sum / buf.length) * 4), pipe);
      }, 80);
      pipe.meter = { source };
    }
    this.test = { pipe, el, timer };
    return pipe;
  }

  stopTest() {
    const t = this.test;
    if (!t) return;
    this.test = null;
    clearInterval(t.timer);
    try {
      t.pipe.meter?.source.disconnect();
    } catch {}
    t.el.remove();
    this.close(t.pipe);
  }
}
