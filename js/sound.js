/**
 * PocketChess — Procedural Web Audio API Sound Effects
 * Zero external audio files; gracefully silent if AudioContext is unavailable.
 */
(function (root) {
  'use strict';

  class SoundFX {
    constructor() {
      this.ctx = null;
      this.muted = false;
      try {
        const saved = window.localStorage && window.localStorage.getItem('pocketchess_muted');
        if (saved === '1') this.muted = true;
      } catch (e) { /* storage disabled in embedded browser */ }
    }

    _ensureCtx() {
      if (this.muted) return null;
      if (!this.ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return null;
        try { this.ctx = new AC(); } catch (e) { return null; }
      }
      if (this.ctx && this.ctx.state === 'suspended') {
        try { this.ctx.resume(); } catch (e) { /* ignore */ }
      }
      return this.ctx;
    }

    toggleMute() {
      this.muted = !this.muted;
      try {
        if (window.localStorage) window.localStorage.setItem('pocketchess_muted', this.muted ? '1' : '0');
      } catch (e) { /* ignore */ }
      return this.muted;
    }

    _tone(freq, dur, type, gainVal, delay) {
      const ctx = this._ensureCtx();
      if (!ctx) return;
      try {
        const now = ctx.currentTime + (delay || 0);
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = type || 'sine';
        osc.frequency.setValueAtTime(freq, now);
        osc.frequency.exponentialRampToValueAtTime(Math.max(40, freq * 0.72), now + dur);

        gain.gain.setValueAtTime(0.001, now);
        gain.gain.linearRampToValueAtTime(gainVal || 0.14, now + 0.008);
        gain.gain.exponentialRampToValueAtTime(0.001, now + dur);

        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + dur + 0.01);
      } catch (e) { /* ignore audio errors */ }
    }

    move() {
      this._tone(210, 0.075, 'triangle', 0.18, 0);
    }

    capture() {
      this._tone(160, 0.09, 'sawtooth', 0.14, 0);
      this._tone(310, 0.06, 'triangle', 0.12, 0.015);
    }

    castle() {
      this._tone(200, 0.065, 'triangle', 0.15, 0);
      this._tone(240, 0.07, 'triangle', 0.15, 0.075);
    }

    check() {
      this._tone(520, 0.09, 'sine', 0.14, 0);
      this._tone(680, 0.12, 'sine', 0.14, 0.06);
    }

    correct() {
      this._tone(523.25, 0.11, 'sine', 0.14, 0);
      this._tone(659.25, 0.14, 'sine', 0.14, 0.07);
    }

    solved() {
      this._tone(523.25, 0.12, 'sine', 0.14, 0);
      this._tone(659.25, 0.12, 'sine', 0.14, 0.09);
      this._tone(783.99, 0.14, 'sine', 0.15, 0.18);
      this._tone(1046.5, 0.24, 'sine', 0.14, 0.27);
    }

    wrong() {
      this._tone(210, 0.12, 'sawtooth', 0.11, 0);
      this._tone(155, 0.18, 'sawtooth', 0.11, 0.09);
    }

    gameEnd() {
      this._tone(440, 0.14, 'triangle', 0.14, 0);
      this._tone(554.37, 0.14, 'triangle', 0.14, 0.1);
      this._tone(659.25, 0.26, 'triangle', 0.15, 0.2);
    }
  }

  root.PocketChess = root.PocketChess || {};
  root.PocketChess.SoundFX = SoundFX;
})(typeof window !== 'undefined' ? window : globalThis);
