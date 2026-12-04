// The slider is the one control Voodoo.js has no ready-made component for, so it is defined here
// as tt-slider: role="slider", arrow keys, Page Up and Down, Home and End, and pointer dragging.
// The rest (select, switch) are the ready-made v-select and v-switch components, used in
// index.html, so the app shows no browser default select, checkbox or range.
//
//   <tt-slider :min="0" :max="100" :step="5" :value="n" :label="text" @slide="fn($detail)">
//
// "slide" fires on every change with the new number.

export function defineControls(V) {
  V.component('tt-slider', {
    props: {
      min: { type: 'number', default: 0 },
      max: { type: 'number', default: 100 },
      step: { type: 'number', default: 1 },
      value: { type: 'number', default: 0 },
      label: { type: 'string', default: '' },
    },
    state(props) {
      return { now: Number(props.value) || 0, dragging: false };
    },
    computed: {
      pct() {
        const span = Number(this.max) - Number(this.min) || 1;
        return Math.max(0, Math.min(100, ((this.now - Number(this.min)) / span) * 100));
      },
      fillStyle() {
        return `width:${this.pct}%`;
      },
      thumbStyle() {
        return `left:${this.pct}%`;
      },
    },
    methods: {
      put(next) {
        const min = Number(this.min);
        const max = Number(this.max);
        const step = Number(this.step) || 1;
        let n = Math.round((Number(next) - min) / step) * step + min;
        n = Math.max(min, Math.min(max, Number(n.toFixed(4))));
        if (n === this.now) return;
        this.now = n;
        this.emit('slide', n);
      },
      onKey(e) {
        const step = Number(this.step) || 1;
        const big = Math.max(step, (Number(this.max) - Number(this.min)) / 10);
        const moves = { ArrowRight: step, ArrowUp: step, ArrowLeft: -step, ArrowDown: -step, PageUp: big, PageDown: -big };
        if (e.key in moves) this.put(this.now + moves[e.key]);
        else if (e.key === 'Home') this.put(Number(this.min));
        else if (e.key === 'End') this.put(Number(this.max));
        else return;
        e.preventDefault();
      },
      fromPointer(e) {
        const box = e.currentTarget.getBoundingClientRect();
        const t = box.width ? (e.clientX - box.left) / box.width : 0;
        this.put(Number(this.min) + t * (Number(this.max) - Number(this.min)));
      },
      onDown(e) {
        if (e.button > 0) return;
        e.currentTarget.setPointerCapture?.(e.pointerId);
        e.currentTarget.focus();
        this.dragging = true;
        this.fromPointer(e);
      },
      onMove(e) {
        if (this.dragging) this.fromPointer(e);
      },
      onUp() {
        this.dragging = false;
      },
    },
    template: `<div class="tt-slider" role="slider" tabindex="0" :aria-label="label || null" :aria-valuemin="min" :aria-valuemax="max" :aria-valuenow="now" :data-dragging="dragging" @keydown="onKey" @pointerdown="onDown" @pointermove="onMove" @pointerup="onUp" @pointercancel="onUp"><span class="tt-slider-track"><span class="tt-slider-fill" :style="fillStyle"></span></span><span class="tt-slider-thumb" :style="thumbStyle"></span></div>`,
  });
}

/**
 * v-select puts its aria-label on the host element, while the focusable trigger is a button inside
 * it. Copy the name to the button, and keep it in step when the language changes.
 */
export function nameSelectTriggers(root = document) {
  const sync = () => {
    for (const host of root.querySelectorAll('v-select[aria-label]')) {
      const button = host.querySelector('.v-select-trigger, button');
      const name = host.getAttribute('aria-label');
      if (button && name && button.getAttribute('aria-label') !== name) button.setAttribute('aria-label', name);
    }
  };
  sync();
  new MutationObserver(sync).observe(root.body || root, { childList: true, subtree: true, attributes: true, attributeFilter: ['aria-label'] });
}
