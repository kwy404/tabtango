// One context menu for the whole app: right click, a long press on touch screens, or the Menu
// key and Shift+F10 on the focused element. It follows the menu pattern: role menu and menuitem
// (menuitemradio and menuitemcheckbox for choices), arrow keys, Home and End, the first letter,
// Enter and Space, Right to open a submenu and Left to close it, Escape and Tab to leave. Menus
// and submenus stay inside the window, flipping sides when there is no room.
//
// An item: { label, icon, action, disabled, checked, radio, items, separator, danger }.

const LONG_PRESS = 550;
// Where the mouse last was. A menu opened from the keyboard can appear under a mouse that is not
// moving; that item must not take the focus until the mouse really moves.
const lastPointer = { x: -1, y: -1 };
if (typeof document !== 'undefined') {
  document.addEventListener(
    'pointermove',
    (e) => {
      lastPointer.x = e.clientX;
      lastPointer.y = e.clientY;
    },
    { capture: true, passive: true },
  );
}
const GAP = 8;
const SELECTOR = '[role="menuitem"],[role="menuitemradio"],[role="menuitemcheckbox"]';

export class ContextMenu {
  constructor(doc = document) {
    this.doc = doc;
    this.levels = []; // open menus, the root first
    this.returnFocus = null;
    this.openedAt = 0;
    this.onClose = null;
    this.outside = (e) => {
      if (!this.levels.some((l) => l.el.contains(e.target))) this.close();
    };
    this.away = () => this.close(false);
  }

  get isOpen() {
    return this.levels.length > 0;
  }

  /** Opens the menu at a point in the window. */
  open(items, { x, y, label = '', returnFocus = null } = {}) {
    this.close(false);
    this.returnFocus = returnFocus || this.doc.activeElement;
    this.openedAt = performance.now();
    this.still = { ...lastPointer };
    this.render(items, { x, y, label, parent: null });
    this.focusItem(0, 0);
    this.doc.addEventListener('pointerdown', this.outside, true);
    addEventListener('resize', this.away);
    addEventListener('blur', this.away);
    this.doc.addEventListener('scroll', this.away, true);
  }

  close(restore = true) {
    if (!this.levels.length) return;
    for (const l of this.levels) l.el.remove();
    this.levels = [];
    this.doc.removeEventListener('pointerdown', this.outside, true);
    removeEventListener('resize', this.away);
    removeEventListener('blur', this.away);
    this.doc.removeEventListener('scroll', this.away, true);
    if (restore && this.returnFocus?.isConnected) this.returnFocus.focus({ preventScroll: true });
    this.returnFocus = null;
    this.onClose?.();
  }

  render(items, { x, y, label, parent }) {
    const el = this.doc.createElement('div');
    el.className = 'ctx-menu';
    el.setAttribute('role', 'menu');
    el.tabIndex = -1;
    if (label) el.setAttribute('aria-label', label);
    if (parent) el.setAttribute('aria-labelledby', parent.btn.id);
    const level = { el, items, buttons: [], parent };
    items.forEach((item) => {
      if (item.separator) {
        const hr = this.doc.createElement('div');
        hr.className = 'ctx-sep';
        hr.setAttribute('role', 'separator');
        el.append(hr);
        return;
      }
      const btn = this.doc.createElement('button');
      btn.type = 'button';
      btn.tabIndex = -1;
      btn.id = `ctx-${Math.random().toString(36).slice(2, 9)}`;
      const role = item.radio ? 'menuitemradio' : 'checked' in item ? 'menuitemcheckbox' : 'menuitem';
      btn.setAttribute('role', role);
      if (role !== 'menuitem') btn.setAttribute('aria-checked', item.checked ? 'true' : 'false');
      if (item.disabled) btn.setAttribute('aria-disabled', 'true');
      if (item.danger) btn.classList.add('is-danger');
      if (item.items) {
        btn.setAttribute('aria-haspopup', 'menu');
        btn.setAttribute('aria-expanded', 'false');
      }
      const mark = this.doc.createElement('span');
      mark.className = 'ctx-mark';
      mark.setAttribute('aria-hidden', 'true');
      if (item.icon) mark.innerHTML = `<svg class="ic"><use href="#${item.icon}"/></svg>`;
      else if (item.checked) mark.innerHTML = '<svg class="ic"><use href="#i-check"/></svg>';
      const text = this.doc.createElement('span');
      text.className = 'ctx-label';
      text.textContent = item.label;
      btn.append(mark, text);
      if (item.icon && item.checked) btn.classList.add('is-checked');
      if (item.items) {
        const arrow = this.doc.createElement('span');
        arrow.className = 'ctx-more';
        arrow.setAttribute('aria-hidden', 'true');
        btn.append(arrow);
      }
      const index = level.buttons.length;
      level.buttons.push({ btn, item });
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        this.activate(level, index);
      });
      btn.addEventListener('pointermove', (e) => {
        if (e.pointerType !== 'mouse') return;
        if (this.still && Math.hypot(e.clientX - this.still.x, e.clientY - this.still.y) < 3) return;
        this.still = null;
        const depth = this.levels.indexOf(level);
        if (level.active === index && this.levels.length === depth + 1 + (item.items ? 1 : 0)) return;
        this.focusItem(depth, index);
        clearTimeout(this.hoverTimer);
        if (item.items && !item.disabled) this.hoverTimer = setTimeout(() => this.openSub(level, index, false), 160);
        else this.closeFrom(depth + 1);
      });
      el.append(btn);
    });
    el.addEventListener('keydown', (e) => this.key(e, level));
    el.addEventListener('contextmenu', (e) => e.preventDefault());
    this.doc.body.append(el);
    this.levels.push(level);
    this.place(el, x, y, parent);
    return level;
  }

  /** Keeps a menu inside the window. A submenu opens beside its item, or on the other side. */
  place(el, x, y, parent) {
    el.style.left = '0px';
    el.style.top = '0px';
    const w = el.offsetWidth;
    const h = el.offsetHeight;
    const vw = this.doc.documentElement.clientWidth;
    const vh = this.doc.documentElement.clientHeight;
    let left = x;
    let top = y;
    if (parent) {
      const r = parent.btn.getBoundingClientRect();
      const menu = parent.btn.closest('.ctx-menu').getBoundingClientRect();
      left = menu.right - 4;
      if (left + w > vw - GAP) left = menu.left - w + 4;
      top = r.top - 6;
    } else if (left + w > vw - GAP) left = x - w;
    if (!parent && top + h > vh - GAP) top = y - h;
    left = Math.max(GAP, Math.min(left, vw - w - GAP));
    top = Math.max(GAP, Math.min(top, vh - h - GAP));
    el.style.left = `${Math.round(left)}px`;
    el.style.top = `${Math.round(top)}px`;
    el.dataset.side = parent && left < parent.btn.getBoundingClientRect().left ? 'left' : 'right';
  }

  focusItem(depth, index) {
    const level = this.levels[depth];
    if (!level || !level.buttons.length) return;
    const n = level.buttons.length;
    const i = ((index % n) + n) % n;
    level.buttons.forEach((b, k) => (b.btn.tabIndex = k === i ? 0 : -1));
    level.active = i;
    level.buttons[i].btn.focus({ preventScroll: true });
  }

  move(level, step) {
    const depth = this.levels.indexOf(level);
    this.focusItem(depth, (level.active ?? 0) + step);
  }

  openSub(level, index, focus = true) {
    const depth = this.levels.indexOf(level);
    const { btn, item } = level.buttons[index];
    if (!item.items || item.disabled) return;
    const open = this.levels[depth + 1];
    if (open?.parent?.btn === btn) {
      if (focus) this.focusItem(depth + 1, 0);
      return;
    }
    this.closeFrom(depth + 1);
    btn.setAttribute('aria-expanded', 'true');
    this.render(item.items, { parent: { btn } });
    if (focus) this.focusItem(depth + 1, 0);
  }

  closeFrom(depth) {
    while (this.levels.length > depth) {
      const l = this.levels.pop();
      l.parent?.btn.setAttribute('aria-expanded', 'false');
      l.el.remove();
    }
  }

  activate(level, index) {
    const { item } = level.buttons[index];
    if (item.disabled) return;
    if (item.items) return this.openSub(level, index, true);
    this.close();
    try {
      item.action?.();
    } catch (err) {
      console.warn('tabtango menu action failed', err);
    }
  }

  key(e, level) {
    const depth = this.levels.indexOf(level);
    const i = level.active ?? 0;
    switch (e.key) {
      case 'ArrowDown':
        this.move(level, 1);
        break;
      case 'ArrowUp':
        this.move(level, -1);
        break;
      case 'Home':
        this.focusItem(depth, 0);
        break;
      case 'End':
        this.focusItem(depth, level.buttons.length - 1);
        break;
      case 'ArrowRight':
        if (level.buttons[i]?.item.items) this.openSub(level, i, true);
        break;
      case 'ArrowLeft':
        if (depth > 0) {
          const btn = level.parent.btn;
          this.closeFrom(depth);
          btn.focus({ preventScroll: true });
        }
        break;
      case 'Enter':
      case ' ':
        this.activate(level, i);
        break;
      case 'Escape':
        if (depth > 0) {
          const btn = level.parent.btn;
          this.closeFrom(depth);
          btn.focus({ preventScroll: true });
        } else this.close();
        break;
      case 'Tab':
        this.close();
        return; // let the focus move on
      default: {
        if (e.key.length !== 1 || e.ctrlKey || e.metaKey || e.altKey) return;
        const ch = e.key.toLowerCase();
        const n = level.buttons.length;
        for (let k = 1; k <= n; k++) {
          const j = (i + k) % n;
          if (level.buttons[j].item.label.toLowerCase().startsWith(ch)) {
            this.focusItem(depth, j);
            break;
          }
        }
      }
    }
    e.preventDefault();
    e.stopPropagation();
  }
}

/**
 * Opens menus for elements under root. resolve(target, at) returns { items, label, focus } for an
 * element the menu belongs to, or null to leave the browser's own menu alone. at is the point in
 * the window, or null when the keyboard opened the menu.
 */
export function attachContextMenus(root, menu, resolve) {
  let press = null;
  let suppressClick = false;

  const show = (target, at, opener) => {
    const found = resolve(target, at);
    if (!found || !found.items?.length) return false;
    const box = (found.anchor || target).getBoundingClientRect();
    const point = at || { x: box.left + Math.min(box.width / 2, 40), y: box.top + Math.min(box.height / 2, 24) };
    menu.open(found.items, { x: point.x, y: point.y, label: found.label, returnFocus: found.focus || opener });
    return true;
  };

  root.addEventListener('contextmenu', (e) => {
    // The keyboard or a long press may have opened it a moment ago.
    if (menu.isOpen && performance.now() - menu.openedAt < 400) {
      e.preventDefault();
      return;
    }
    const keyboard = e.button !== 2 && e.clientX === 0 && e.clientY === 0;
    if (show(e.target, keyboard ? null : { x: e.clientX, y: e.clientY }, e.target)) e.preventDefault();
  });

  root.addEventListener('keydown', (e) => {
    if (e.key !== 'ContextMenu' && !(e.key === 'F10' && e.shiftKey)) return;
    if (show(e.target, null, e.target)) e.preventDefault();
  });

  // Long press: a finger held still for a moment.
  root.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse') return;
    const target = e.target;
    const start = { x: e.clientX, y: e.clientY };
    clearTimeout(press?.timer);
    press = {
      start,
      timer: setTimeout(() => {
        press = null;
        if (show(target, start, target)) {
          // The finger lifting may still click what is under it: swallow that one click.
          suppressClick = true;
          setTimeout(() => (suppressClick = false), 900);
          navigator.vibrate?.(10);
        }
      }, LONG_PRESS),
    };
  });
  const cancel = (e) => {
    if (!press) return;
    if (e.type === 'pointermove' && Math.hypot(e.clientX - press.start.x, e.clientY - press.start.y) < 10) return;
    clearTimeout(press.timer);
    press = null;
  };
  root.addEventListener('pointermove', cancel, true);
  root.addEventListener('pointerup', cancel, true);
  root.addEventListener('pointercancel', cancel, true);
  root.addEventListener(
    'click',
    (e) => {
      if (!suppressClick) return;
      suppressClick = false;
      e.preventDefault();
      e.stopPropagation();
    },
    true,
  );
}

export const MENU_ITEM_SELECTOR = SELECTOR;
