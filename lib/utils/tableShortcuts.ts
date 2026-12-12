import { createContext, useContext, useEffect, useId, useMemo, useRef, useSyncExternalStore } from 'react';
import { formatHotkey } from '../components/Kbd/Kbd';
import { DRAGGING_TARGET } from './focusNavigation';

// Keyboard shortcuts for tables. One table answers a key: the one used last, else the one taking most of the screen;
// while a dialog, popover, menu or list is open only a table inside it; never while a field has the keyboard or a
// barcode scanner is listening. Each table holds its own shortcuts, added by the parts that act on them (the search,
// the View menu, a row's actions, a toolbar Button with `shortcut`)

export type TableShortcutGroup = 'Rows' | 'Selection' | 'Table' | 'Views';

export interface TableShortcut {
  // the keys that run it: 'f', '/', '?', '[', 'shift+x', 'mod+a' (Cmd on Mac, Ctrl elsewhere), 'alt+1', 'arrowdown',
  // 'enter', 'space', 'escape'
  combos: string[];
  label: string;
  group: TableShortcutGroup;
  run: () => void;
  // off for now (no row highlighted, no page before this one): the shortcut sheet shows it faded
  enabled?: boolean;
  // not something this table does (it has no filters, no selection): left off the shortcut sheet
  hidden?: boolean;
}

// The shortcuts one table holds, and who's listening for changes to them (the shortcut sheet)
export class TableShortcutSet {
  private readonly entries = new Map<string, TableShortcut>();
  private readonly listeners = new Set<() => void>();
  private version = 0;

  set(id: string, shortcut: TableShortcut) {
    this.entries.set(id, shortcut);
    this.changed();
  }

  delete(id: string) {
    this.entries.delete(id);
    this.changed();
  }

  // The shortcut a key press runs, if any is on
  match(event: KeyboardEvent): TableShortcut | undefined {
    for (const shortcut of this.entries.values()) {
      if (shortcut.enabled === false || shortcut.hidden) continue;
      if (shortcut.combos.some((combo) => matchesCombo(event, combo))) return shortcut;
    }
    return undefined;
  }

  list(): TableShortcut[] {
    // a control shown twice (an Add button in the toolbar and in the empty state) is one shortcut on the sheet
    const seen = new Set<string>();
    return Array.from(this.entries.values()).filter((shortcut) => {
      const key = `${shortcut.combos.join(',')}|${shortcut.label}`;
      if (shortcut.hidden || seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  }

  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  getVersion = () => this.version;

  private changed() {
    this.version += 1;
    for (const listener of this.listeners) listener();
  }
}

const isMac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad|iPod/i.test(navigator.userAgent);

// Whether a key press is the combo: its modifiers exactly, a letter only without Shift unless the combo names it, and
// Alt + digit by the key's place (Alt changes the character a Mac types). A symbol alone matches however the layout
// types it — through Shift, AltGr (Ctrl + Alt outside a Mac) or Option ("[" on a German keyboard) — but not with Mod
export function matchesCombo(event: KeyboardEvent, combo: string): boolean {
  const parts = combo.toLowerCase().split('+');
  const key = parts[parts.length - 1];
  const wants = new Set(parts.slice(0, -1));
  const mod = isMac ? event.metaKey : event.ctrlKey;
  const otherMod = isMac ? event.ctrlKey : event.metaKey;
  if (wants.size === 0 && key.length === 1 && !/[a-z0-9]/.test(key)) {
    const altGr = !isMac && event.ctrlKey && event.altKey;
    return event.key === key && (!mod || altGr) && !otherMod;
  }
  if (mod !== wants.has('mod') || otherMod || event.altKey !== wants.has('alt')) return false;
  if (wants.has('alt') && /^[0-9]$/.test(key)) return event.code === `Digit${key}` && !event.shiftKey;
  const pressed = event.key === ' ' ? 'space' : event.key.toLowerCase();
  if (pressed !== key) return false;
  if (/^[a-z]$/.test(key) || key === 'space' || key.length > 1) return event.shiftKey === wants.has('shift');
  return true;
}

interface TableTarget {
  root: HTMLElement;
  shortcuts: TableShortcutSet;
  usedAt: number;
  visibleArea: number;
}

const targets = new Map<string, TableTarget>();
const subscribers = new Set<() => void>();
let activeId: string | null = null;
let holds = 0;

const TYPING_TARGET = 'input, textarea, select, [contenteditable=""], [contenteditable="true"]';
// a key on these is the control's own (Enter / Space press a button, tick a box)
const CONTROL_TARGET = 'button, a[href], summary, [role="button"], [role="checkbox"], [role="switch"], [role="tab"]';

const OPEN_OVERLAY = [
  '[role="dialog"][data-state="open"]',
  '[role="alertdialog"][data-state="open"]',
  '[role="menu"][data-state="open"]',
  '[role="listbox"][data-state="open"]',
].join(', ');
// what a modal overlay puts the page behind it under
const HIDDEN_BEHIND = '[aria-hidden="true"], [inert]';

// The table keys go to now, by the rules above
function pickActive(): string | null {
  // only overlays on screen count: a closed one can linger in the page while it animates out
  const overlays = Array.from(document.querySelectorAll<HTMLElement>(OPEN_OVERLAY)).filter(
    (overlay) => overlay.getClientRects().length > 0,
  );
  const top = overlays[overlays.length - 1];
  let best: [string, TableTarget] | null = null;
  for (const entry of targets) {
    const [, target] = entry;
    if (!target.root.isConnected || target.visibleArea === 0) continue;
    if (top && !top.contains(target.root)) continue;
    if (target.root.closest(HIDDEN_BEHIND)) continue;
    if (!best) best = entry;
    else if (target.usedAt !== best[1].usedAt) best = target.usedAt > best[1].usedAt ? entry : best;
    else if (target.visibleArea > best[1].visibleArea) best = entry;
  }
  return best?.[0] ?? null;
}

// Re-picks the table and tells the tables when it changed
function refresh() {
  const next = pickActive();
  if (next === activeId) return;
  activeId = next;
  for (const notify of subscribers) notify();
}

function onKeyDown(event: KeyboardEvent) {
  if (event.defaultPrevented || event.isComposing || event.repeat || holds > 0) return;
  const origin = event.target instanceof Element ? event.target : null;
  if (origin?.closest(TYPING_TARGET) || origin?.closest(DRAGGING_TARGET)) return;
  if ((event.key === 'Enter' || event.key === ' ') && origin?.closest(CONTROL_TARGET)) return;
  const id = pickActive();
  const shortcut = id ? targets.get(id)?.shortcuts.match(event) : undefined;
  if (!shortcut) return;
  event.preventDefault();
  shortcut.run();
}

// Registers a table, watching how much of it is on screen and when it's used
function register(id: string, root: HTMLElement, shortcuts: TableShortcutSet): () => void {
  const target: TableTarget = { root, shortcuts, usedAt: 0, visibleArea: 0 };
  targets.set(id, target);
  if (targets.size === 1) document.addEventListener('keydown', onKeyDown);

  const markUsed = () => {
    target.usedAt = Date.now();
    refresh();
  };
  root.addEventListener('pointerdown', markUsed);
  root.addEventListener('focusin', markUsed);
  const observer = new IntersectionObserver(
    ([entry]) => {
      target.visibleArea = entry.isIntersecting ? entry.intersectionRect.width * entry.intersectionRect.height : 0;
      refresh();
    },
    { threshold: [0, 0.1, 0.25, 0.5, 0.75, 1] },
  );
  observer.observe(root);

  return () => {
    observer.disconnect();
    root.removeEventListener('pointerdown', markUsed);
    root.removeEventListener('focusin', markUsed);
    targets.delete(id);
    if (targets.size === 0) document.removeEventListener('keydown', onKeyDown);
    refresh();
  };
}

function subscribe(notify: () => void) {
  subscribers.add(notify);
  return () => subscribers.delete(notify);
}

// Turns table shortcuts off while a barcode scanner listens, so scanned characters stay in the scan; returns the release
export function holdTableShortcuts(): () => void {
  holds += 1;
  let released = false;
  return () => {
    if (released) return;
    released = true;
    holds -= 1;
  };
}

export interface TableShortcutsContextValue {
  shortcuts: TableShortcutSet;
  // this table is the one keys go to now
  isActive: boolean;
  // another table is the one keys go to now (its key hints fade); false when none is
  isElsewhere: boolean;
}

export const TableShortcutsContext = createContext<TableShortcutsContextValue | null>(null);

// Makes a table answer keys: the root is the table, used to tell which table is in use or in view
export function useTableKeyboard(root: HTMLElement | null): TableShortcutsContextValue {
  const id = useId();
  const shortcutsRef = useRef<TableShortcutSet | null>(null);
  if (!shortcutsRef.current) shortcutsRef.current = new TableShortcutSet();
  const shortcuts = shortcutsRef.current;
  useEffect(() => {
    if (!root) return;
    return register(id, root, shortcuts);
  }, [id, root, shortcuts]);
  const isActive = useSyncExternalStore(
    subscribe,
    () => activeId === id,
    () => false,
  );
  const isElsewhere = useSyncExternalStore(
    subscribe,
    () => activeId !== null && activeId !== id,
    () => false,
  );
  return useMemo(() => ({ shortcuts, isActive, isElsewhere }), [shortcuts, isActive, isElsewhere]);
}

// What a shortcut is, apart from what it runs: it's added again only when this changes
function shortcutKey(shortcut: TableShortcut): string {
  return [shortcut.combos.join(','), shortcut.label, shortcut.group, shortcut.enabled, shortcut.hidden].join('|');
}

// Adds shortcuts to the table this sits in (none outside a table). Their `run` may change every render
export function useTableShortcuts(list: TableShortcut[]): void {
  const shortcuts = useContext(TableShortcutsContext)?.shortcuts;
  const id = useId();
  const listRef = useRef(list);
  listRef.current = list;
  const key = list.map(shortcutKey).join('||');
  // the list is read again only when what its shortcuts are changes (key), not on every render
  // biome-ignore lint/correctness/useExhaustiveDependencies: key stands for the list
  useEffect(() => {
    if (!shortcuts) return;
    const added = listRef.current.map((shortcut, index) => {
      const entryId = `${id}-${index}`;
      shortcuts.set(entryId, { ...shortcut, run: () => listRef.current[index]?.run() });
      return entryId;
    });
    return () => {
      for (const entryId of added) shortcuts.delete(entryId);
    };
  }, [shortcuts, id, key]);
}

// Adds one shortcut to the table this sits in; null adds nothing
export function useTableShortcut(shortcut: TableShortcut | null): void {
  useTableShortcuts(shortcut ? [shortcut] : []);
}

const KEY_NAMES: Record<string, string> = {
  arrowdown: '↓',
  arrowup: '↑',
  arrowleft: '←',
  arrowright: '→',
};

// A combo as the keys to show: 'mod+a' → ['⌘', 'A'] on a Mac, ['Ctrl', 'A'] elsewhere; 'arrowdown' → ['↓']
export function comboKeys(combo: string): string[] {
  const parts = combo.toLowerCase().split('+');
  const key = parts[parts.length - 1];
  if (KEY_NAMES[key]) return [...formatHotkey(parts.slice(0, -1).join('+')).keys.filter(Boolean), KEY_NAMES[key]];
  return formatHotkey(combo).keys;
}

// Whether the table this sits in is the one keys go to now
export function useIsActiveTable(): boolean {
  return useContext(TableShortcutsContext)?.isActive ?? false;
}

// The shortcuts the table this sits in has, for the shortcut sheet
export function useTableShortcutList(): TableShortcut[] {
  const shortcuts = useContext(TableShortcutsContext)?.shortcuts;
  useSyncExternalStore(shortcuts?.subscribe ?? subscribe, shortcuts?.getVersion ?? (() => 0), () => 0);
  return shortcuts?.list() ?? [];
}
