import assert from 'node:assert/strict';
import { afterEach, beforeEach, test } from 'node:test';
import { subthemeWatcher } from '../_javascript/modules/components/subtheme.js';

class Element {
  constructor(dataset = {}) {
    this.dataset = { ...dataset };
    this.hidden = true;
    this.disabled = false;
    this.classList = {
      values: new Set(),
      toggle(name, force) {
        if (force) this.values.add(name);
        else this.values.delete(name);
      },
      contains(name) {
        return this.values.has(name);
      }
    };
    this.attributes = {};
    this.listeners = new Map();
  }

  addEventListener(type, listener) {
    if (!this.listeners.has(type)) this.listeners.set(type, []);
    this.listeners.get(type).push(listener);
  }

  dispatch(type, properties = {}) {
    const event = {
      key: '',
      target: this,
      defaultPrevented: false,
      stopped: false,
      preventDefault() {
        this.defaultPrevented = true;
      },
      stopPropagation() {
        this.stopped = true;
      },
      ...properties
    };
    for (const listener of this.listeners.get(type) || []) listener(event);
    return event;
  }

  setAttribute(name, value) {
    this.attributes[name] = value;
  }

  focus() {
    document.activeElement = this;
  }
}

const savedDocument = globalThis.document;
const savedStorage = globalThis.localStorage;
let elements;
let storage;
let storageWrites;

function setup(storageValues = {}) {
  elements = {
    '#subtheme-toggle': new Element(),
    '#subtheme-menu': new Element()
  };
  const items = ['default', 'MaterialDesign3', 'EndField'].map((name) => {
    const item = new Element({ subthemeValue: name });
    item.disabled = name === 'EndField';
    item.closest = () => item;
    return item;
  });
  elements['#subtheme-toggle'].setAttribute('aria-expanded', 'false');
  elements['#subtheme-menu'].items = items;
  elements['#subtheme-menu'].querySelectorAll = () => items;
  storageWrites = [];
  storage = {
    getItem(key) {
      return storageValues[key] ?? null;
    },
    setItem(key, value) {
      storageWrites.push([key, value]);
    }
  };
  globalThis.document = {
    documentElement: new Element(),
    activeElement: null,
    querySelector: (selector) => elements[selector] ?? null,
    listeners: new Map(),
    addEventListener(type, listener) {
      if (!this.listeners.has(type)) this.listeners.set(type, []);
      this.listeners.get(type).push(listener);
    }
  };
  globalThis.localStorage = storage;
}

function click(item) {
  return elements['#subtheme-menu'].dispatch('click', { target: item });
}

beforeEach(() => setup());
afterEach(() => {
  globalThis.document = savedDocument;
  if (savedStorage === undefined) delete globalThis.localStorage;
  else globalThis.localStorage = savedStorage;
});

test('applies the default theme without an attribute when no value is saved', () => {
  subthemeWatcher();
  assert.equal(document.documentElement.dataset.subtheme, undefined);
  assert.equal(elements['#subtheme-toggle'].attributes['aria-expanded'], 'false');
});

test('migrates md3-default and writes a supported legacy value back', () => {
  setup({ subtheme: 'md3-default' });
  subthemeWatcher();
  assert.equal(document.documentElement.dataset.subtheme, 'MaterialDesign3');
  click(elements['#subtheme-menu'].items[1]);
  assert.deepEqual(storageWrites, [['subtheme', 'MaterialDesign3']]);
  assert.equal(document.documentElement.dataset.subtheme, 'MaterialDesign3');
});

test('falls back to default for unknown or unsupported stored values', () => {
  setup({ subtheme: 'EndField' });
  subthemeWatcher();
  assert.equal(document.documentElement.dataset.subtheme, undefined);
  assert.equal(elements['#subtheme-menu'].items[0].attributes['aria-checked'], 'true');
});

test('handles unavailable storage during initialization and selection', () => {
  setup();
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    get() {
      throw new Error('storage unavailable');
    }
  });
  subthemeWatcher();
  const event = elements['#subtheme-toggle'].dispatch('click');
  assert.equal(event.stopped, true);
  assert.equal(elements['#subtheme-menu'].hidden, false);
  click(elements['#subtheme-menu'].items[1]);
  assert.equal(document.documentElement.dataset.subtheme, 'MaterialDesign3');
});

test('initializes once and handles menu open, close, and document clicks', () => {
  subthemeWatcher();
  subthemeWatcher();
  const toggle = elements['#subtheme-toggle'];
  const menu = elements['#subtheme-menu'];
  const items = menu.items;
  assert.equal(toggle.listeners.get('click').length, 1);
  assert.equal(document.listeners.get('click').length, 1);
  toggle.dispatch('click');
  assert.equal(menu.hidden, false);
  assert.equal(document.activeElement, items[0]);
  toggle.dispatch('click');
  assert.equal(menu.hidden, true);
  toggle.dispatch('click');
  menu.items[0].focus();
  document.listeners.get('click')[0]();
  assert.equal(menu.hidden, true);
  assert.equal(toggle.attributes['aria-expanded'], 'false');
});

test('supports selection, Default reset, and ignores disabled items', () => {
  subthemeWatcher();
  const items = elements['#subtheme-menu'].items;
  click(items[1]);
  assert.equal(document.documentElement.dataset.subtheme, 'MaterialDesign3');
  assert.equal(items[1].attributes['aria-checked'], 'true');
  assert.equal(document.activeElement, elements['#subtheme-toggle']);
  click(items[0]);
  assert.equal(document.documentElement.dataset.subtheme, undefined);
  click(items[2]);
  assert.equal(storageWrites.length, 2);
});

test('navigates from the menu container to the first or last enabled item', () => {
  subthemeWatcher();
  const menu = elements['#subtheme-menu'];
  const items = menu.items.filter((item) => !item.disabled);
  menu.focus();
  const down = menu.dispatch('keydown', { key: 'ArrowDown' });
  assert.equal(document.activeElement, items[0]);
  assert.equal(down.defaultPrevented, true);
  menu.focus();
  menu.dispatch('keydown', { key: 'ArrowUp' });
  assert.equal(document.activeElement, items[1]);
  menu.focus();
  menu.dispatch('keydown', { key: 'End' });
  assert.equal(document.activeElement, items[1]);
  menu.focus();
  menu.dispatch('keydown', { key: 'Home' });
  assert.equal(document.activeElement, items[0]);
});

test('skips disabled items and wraps directional navigation', () => {
  subthemeWatcher();
  const items = elements['#subtheme-menu'].items.filter((item) => !item.disabled);
  items[1].focus();
  elements['#subtheme-menu'].dispatch('keydown', { key: 'ArrowDown' });
  assert.equal(document.activeElement, items[0]);
  items[0].focus();
  elements['#subtheme-menu'].dispatch('keydown', { key: 'ArrowUp' });
  assert.equal(document.activeElement, items[1]);
  items[0].focus();
  elements['#subtheme-menu'].dispatch('keydown', { key: 'End' });
  assert.equal(document.activeElement, items[1]);
});

test('opens from the toggle with direction keys and closes with Escape', () => {
  subthemeWatcher();
  const toggle = elements['#subtheme-toggle'];
  const menu = elements['#subtheme-menu'];
  const items = menu.items.filter((item) => !item.disabled);
  const down = toggle.dispatch('keydown', { key: 'ArrowDown' });
  assert.equal(down.defaultPrevented, true);
  assert.equal(menu.hidden, false);
  assert.equal(document.activeElement, items[0]);
  const escape = menu.dispatch('keydown', { key: 'Escape' });
  assert.equal(escape.defaultPrevented, true);
  assert.equal(menu.hidden, true);
  assert.equal(document.activeElement, toggle);
  toggle.dispatch('keydown', { key: 'ArrowUp' });
  assert.equal(document.activeElement, items[items.length - 1]);
});

test('navigates from the toggle while the menu is already open', () => {
  subthemeWatcher();
  const toggle = elements['#subtheme-toggle'];
  const menu = elements['#subtheme-menu'];
  const items = menu.items.filter((item) => !item.disabled);
  toggle.dispatch('click');
  toggle.focus();
  const down = toggle.dispatch('keydown', { key: 'ArrowDown' });
  assert.equal(down.defaultPrevented, true);
  assert.equal(menu.hidden, false);
  assert.equal(document.activeElement, items[0]);
  toggle.focus();
  const up = toggle.dispatch('keydown', { key: 'ArrowUp' });
  assert.equal(up.defaultPrevented, true);
  assert.equal(menu.hidden, false);
  assert.equal(document.activeElement, items[items.length - 1]);
});

test('does not initialize without the sidebar controls', () => {
  elements['#subtheme-toggle'] = null;
  subthemeWatcher();
  assert.equal(document.listeners.has('click'), false);
});


test('leaves the theme unchanged when every menu item is disabled', () => {
  elements['#subtheme-menu'].items.forEach((item) => {
    item.disabled = true;
  });
  subthemeWatcher();
  assert.equal(document.documentElement.dataset.subtheme, undefined);
  elements['#subtheme-toggle'].dispatch('click');
  elements['#subtheme-menu'].dispatch('keydown', { key: 'ArrowDown' });
  assert.equal(document.activeElement, null);
});

test('head bootstrap restores the selected style before page scripts run', async () => {
  const { readFile } = await import('node:fs/promises');
  const { runInNewContext } = await import('node:vm');
  const head = await readFile(new URL('../_includes/head.html', import.meta.url), 'utf8');
  const scripts = [...head.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((match) => match[1]);
  assert.equal(scripts.length, 1);
  assert.ok(head.indexOf('<script>') < head.indexOf('<!-- Theme style -->'));

  const root = new Element();
  const context = {
    document: { documentElement: root },
    localStorage: { getItem: () => 'md3-default' }
  };
  runInNewContext(scripts[0], context);
  assert.equal(root.dataset.subtheme, 'MaterialDesign3');
});

test('head bootstrap keeps the default style for unset, default, or unsupported values', async () => {
  const { readFile } = await import('node:fs/promises');
  const { runInNewContext } = await import('node:vm');
  const head = await readFile(new URL('../_includes/head.html', import.meta.url), 'utf8');
  const script = head.match(/<script>([\s\S]*?)<\/script>/)[1];

  for (const saved of [null, 'default', 'EndField', 'unknown']) {
    const root = new Element();
    runInNewContext(script, {
      document: { documentElement: root },
      localStorage: { getItem: () => saved }
    });
    assert.equal(root.dataset.subtheme, undefined);
  }

  const root = new Element();
  runInNewContext(script, {
    document: { documentElement: root },
    localStorage: {
      getItem() {
        throw new Error('storage unavailable');
      }
    }
  });
  assert.equal(root.dataset.subtheme, undefined);
});
