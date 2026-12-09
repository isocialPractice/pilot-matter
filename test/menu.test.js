import test from 'node:test';
import assert from 'node:assert/strict';
import {
    MenuList,
    PAUSE_MENU_ENTRIES,
    START_MENU_ENTRIES,
    startMenuEntries,
    pauseMenuEntries,
    MENU_SELECT_KEYS,
    MENU_LEFT_KEYS,
    MENU_RIGHT_KEYS,
    createMenuState,
    selectedEntry,
    selectedId,
    moveSelection,
    resetSelection,
    setMenuEntries,
    MENU_UP_KEYS,
    MENU_DOWN_KEYS,
    isMenuKey,
    isMenuAdjustKey,
    isMenuControlKey,
    menuAdjustStep,
    menuPointerStep,
    applyMenuKey,
    applyMenuPointer,
    followPointers,
    menuPointerPoint,
    menuPointerMoved
} from '../js/menu.js';
import { createInputState, applyKeyToInput, DEFAULT_KEYMAP } from '../js/input-map.js';
import { BUILDER_ENTRY_ID, BUILDER_LABEL } from '../js/build-mode.js';

test('the pause menu offers a way out, a way back to the start, and the four panels', () => {
    const ids = PAUSE_MENU_ENTRIES.map(entry => entry.id);
    assert.deepEqual(ids, ['resume', 'reset', 'modes', 'controls', 'settings', BUILDER_ENTRY_ID]);
    assert.equal(new Set(ids).size, ids.length, 'two entries answering to one id is one entry too many');
    for (const entry of PAUSE_MENU_ENTRIES) {
        assert.ok(entry.label.length > 0, `${entry.id} needs a label to be read by`);
    }
});

test('the start menu begins the flight, and reaches the four panels', () => {
    const ids = START_MENU_ENTRIES.map(entry => entry.id);
    assert.deepEqual(ids, ['start', 'modes', 'controls', 'settings', BUILDER_ENTRY_ID]);
    assert.equal(selectedId(createMenuState(START_MENU_ENTRIES)), 'start',
        'the cursor should open on the entry that starts flying');
});

// Both screens open the same four panels, so the entries that do it answer to
// the same ids rather than to two names for one thing.
test('the entries the two menus share are the same entries', () => {
    for (const id of ['modes', 'controls', 'settings', BUILDER_ENTRY_ID]) {
        assert.ok(START_MENU_ENTRIES.some(entry => entry.id === id), `the start menu should offer ${id}`);
        assert.ok(PAUSE_MENU_ENTRIES.some(entry => entry.id === id), `the pause menu should offer ${id}`);
    }
});

// The builder is last on both, which is where the walkthrough puts it, and one
// name on both, so a pilot who chooses it on one screen is choosing the same
// thing they would on the other.
test('the builder is the last entry of both menus, under one name', () => {
    for (const entries of [START_MENU_ENTRIES, PAUSE_MENU_ENTRIES]) {
        const last = entries[entries.length - 1];
        assert.equal(last.id, BUILDER_ENTRY_ID);
        assert.equal(last.label, BUILDER_LABEL);
    }
});

/**
 * The entry and the key read one predicate, so the menu and the keyboard cannot
 * come to disagree about when the builder is reachable.
 *
 * A game mode brings its own ground with it, which is why `L` has always been
 * ignored while one is running. The entry comes off the card then rather than
 * being shown doing nothing - and `js/main.js` hands the same `builderReady()`
 * to both, which is what this is holding the menu half of.
 */
test('the pause menu built for a running game mode has no builder entry', () => {
    const ready = pauseMenuEntries(true).map(entry => entry.id);
    const held  = pauseMenuEntries(false).map(entry => entry.id);

    assert.deepEqual(ready, PAUSE_MENU_ENTRIES.map(entry => entry.id),
        'with nothing running the menu is the whole list');
    assert.ok(!held.includes(BUILDER_ENTRY_ID), 'and with a mode running the entry is gone');
    assert.deepEqual(held, ready.filter(id => id !== BUILDER_ENTRY_ID),
        'with nothing else taken off it');
});

/**
 * And the title screen's entry answers to the same predicate, because the mode
 * can be chosen before anything has flown.
 *
 * The start menu's own `GAME MODES` panel starts the run from the title screen,
 * so the builder is as unreachable there as it is over a flight - which the
 * pause menu has always answered for and this screen had not.
 */
test('the start menu built for a running game mode has no builder entry', () => {
    const ready = startMenuEntries(true).map(entry => entry.id);
    const held  = startMenuEntries(false).map(entry => entry.id);

    assert.deepEqual(ready, START_MENU_ENTRIES.map(entry => entry.id),
        'with nothing running the menu is the whole list');
    assert.ok(!held.includes(BUILDER_ENTRY_ID), 'and with a mode chosen the entry is gone');
    assert.deepEqual(held, ready.filter(id => id !== BUILDER_ENTRY_ID),
        'with nothing else taken off it');
    assert.deepEqual(held, ['start', 'modes', 'controls', 'settings'],
        'so the flight can still be started, and the three panels still reached');
});

// Both menus drop the row for one reason, so they drop it the same way: the
// entry, and nothing standing in for it.
test('neither menu leaves a dead builder row behind when the builder is unreachable', () => {
    for (const entries of [startMenuEntries(false), pauseMenuEntries(false)]) {
        assert.ok(!entries.some(entry => entry.id === BUILDER_ENTRY_ID));
        assert.ok(!entries.some(entry => entry.label === BUILDER_LABEL),
            'a row carrying the label under another id would be the same dead row');
    }

    assert.equal(startMenuEntries(true), START_MENU_ENTRIES,
        'and a reachable builder is the list itself rather than a copy of it');
    assert.equal(pauseMenuEntries(true), PAUSE_MENU_ENTRIES);
});

test('the menu the entry comes off is still a menu the cursor can walk', () => {
    const state = createMenuState(pauseMenuEntries(false));
    moveSelection(state, -1);
    assert.equal(selectedId(state), 'settings', 'up from the top lands on the last row there is');
});

// A cursor left on the builder row when the row goes is a cursor pointing past
// the end of the list, which walks as though the list were still its old length.
test('a cursor on the builder row is clamped onto the list the entry came off', () => {
    const state = createMenuState(START_MENU_ENTRIES);
    moveSelection(state, -1);
    assert.equal(selectedId(state), BUILDER_ENTRY_ID, 'the row the cursor is on when it goes');

    setMenuEntries(state, startMenuEntries(false));
    assert.equal(selectedId(state), 'settings', 'and it lands on the last row there is now');
    assert.equal(moveSelection(state, 1).id, 'start', 'with the walk round the ends still closing');
});

test('the menu opens on its first entry, so resuming is one key press away', () => {
    const state = createMenuState();
    assert.equal(state.index, 0);
    assert.equal(selectedId(state), 'resume');
});

test('the cursor walks the list in both directions', () => {
    const state = createMenuState();
    assert.equal(moveSelection(state, 1).id, 'reset');
    assert.equal(moveSelection(state, 1).id, 'modes');
    assert.equal(moveSelection(state, -1).id, 'reset');
});

test('the cursor wraps rather than stopping dead at either end', () => {
    const state = createMenuState();
    assert.equal(moveSelection(state, -1).id, BUILDER_ENTRY_ID, 'up from the top lands on the bottom');
    assert.equal(moveSelection(state, 1).id, 'resume', 'down from the bottom lands on the top');
});

test('the pitch keys move the cursor, so a hand on the controls stays there', () => {
    const state = createMenuState();
    for (const code of ['KeyS', 'ArrowDown']) {
        resetSelection(state);
        assert.equal(applyMenuKey(state, code, true), null, `${code} moves rather than chooses`);
        assert.equal(selectedId(state), 'reset');
    }
    for (const code of ['KeyW', 'ArrowUp']) {
        resetSelection(state);
        assert.equal(applyMenuKey(state, code, true), null);
        assert.equal(selectedId(state), BUILDER_ENTRY_ID);
    }
});

test('every select key chooses the entry under the cursor', () => {
    for (const code of MENU_SELECT_KEYS) {
        const state = createMenuState();
        assert.equal(applyMenuKey(state, code, true), 'resume');
        moveSelection(state, 1);
        assert.equal(applyMenuKey(state, code, true), 'reset');
    }
});

test('a key release chooses nothing, so one press is one choice', () => {
    const state = createMenuState();
    assert.equal(applyMenuKey(state, 'Enter', false), null);
    assert.equal(applyMenuKey(state, 'ArrowDown', false), null);
    assert.equal(state.index, 0, 'a release should not move the cursor either');
});

test('holding a key neither runs the cursor down the list nor chooses twice', () => {
    const state = createMenuState();
    assert.equal(applyMenuKey(state, 'ArrowDown', true, true), null);
    assert.equal(state.index, 0);
    assert.equal(applyMenuKey(state, 'Enter', true, true), null);
});

test('keys the menu knows nothing about are left alone', () => {
    const state = createMenuState();
    for (const code of ['KeyA', 'KeyD', 'KeyC', 'ShiftLeft']) {
        assert.equal(applyMenuKey(state, code, true), null);
        assert.equal(isMenuKey(code), false, `${code} is not a menu key`);
    }
    assert.equal(state.index, 0);
});

test('isMenuKey names every key the menu acts on', () => {
    for (const code of ['ArrowUp', 'ArrowDown', 'KeyW', 'KeyS', ...MENU_SELECT_KEYS]) {
        assert.equal(isMenuKey(code), true, `${code} should be kept for the menu`);
    }
});

// An entry holding a value is stepped where an entry holding an action is
// chosen, and the two sets of keys are kept apart so a menu of actions is
// never quietly adjusted by the roll keys.
test('the roll keys step a value, in the direction they are pressed', () => {
    for (const code of MENU_LEFT_KEYS)  assert.equal(menuAdjustStep(code), -1);
    for (const code of MENU_RIGHT_KEYS) assert.equal(menuAdjustStep(code), 1);
    for (const code of [...MENU_LEFT_KEYS, ...MENU_RIGHT_KEYS]) {
        assert.equal(isMenuAdjustKey(code), true);
        assert.equal(isMenuKey(code), false, `${code} steps an entry rather than moving the cursor`);
    }
});

test('a key that steps nothing steps nowhere', () => {
    for (const code of ['ArrowUp', 'KeyW', 'Enter', 'KeyQ']) {
        assert.equal(isMenuAdjustKey(code), false);
        assert.equal(menuAdjustStep(code), 0);
    }
});

test('stepping an entry is not choosing it, so a step never runs a menu entry', () => {
    const state = createMenuState();
    for (const code of [...MENU_LEFT_KEYS, ...MENU_RIGHT_KEYS]) {
        assert.equal(applyMenuKey(state, code, true), null, `${code} should not choose an entry`);
    }
    assert.equal(state.index, 0, 'nor move the cursor');
});

// Every key a menu works with is also a key that flies the aircraft, which is
// why a menu on screen has to take its keys before the flight behind it reads
// them: walking a list would otherwise pitch and roll the aircraft under it.
test('isMenuControlKey names every key a menu works with, cursor and value alike', () => {
    for (const code of ['ArrowUp', 'ArrowDown', 'KeyW', 'KeyS', ...MENU_SELECT_KEYS,
                        ...MENU_LEFT_KEYS, ...MENU_RIGHT_KEYS]) {
        assert.equal(isMenuControlKey(code), true, `${code} should be taken by an open menu`);
    }
});

test('a key no menu works with is left to the flight it belongs to', () => {
    for (const code of ['KeyQ', 'KeyE', 'KeyC', 'KeyH', 'KeyM', 'KeyP', 'KeyR',
                        'Tab', 'Escape', 'F2', 'ShiftLeft', 'ControlLeft']) {
        assert.equal(isMenuControlKey(code), false, `${code} is not a menu's to take`);
    }
});

test('every key that moves a menu also flies the aircraft, which is why it is taken', () => {
    const flown = new Set(Object.values(DEFAULT_KEYMAP).flat());
    for (const code of [...MENU_UP_KEYS, ...MENU_DOWN_KEYS, ...MENU_LEFT_KEYS, ...MENU_RIGHT_KEYS]) {
        assert.ok(flown.has(code), `${code} works a menu, so it is a control surface it must not also move`);
    }
});

// --- The pointer over the menu ---

test('the pointer moves the cursor onto the entry it is over', () => {
    const state = createMenuState();
    assert.equal(applyMenuPointer(state, 3), null, 'crossing an entry chooses nothing');
    assert.equal(selectedId(state), 'controls');
    assert.equal(applyMenuPointer(state, 1), null);
    assert.equal(selectedId(state), 'reset');
});

// The keys leave the cursor on the entry they last walked to, and the pointer is
// somewhere else entirely by then. A click means the entry under the pointer.
test('a click chooses the entry under the pointer, not the one the keys left', () => {
    const state = createMenuState();
    assert.equal(selectedId(state), 'resume', 'the keyboard cursor opens on the first entry');
    assert.equal(applyMenuPointer(state, 4, true), 'settings');
    assert.equal(state.index, 4, 'and the cursor is left where the click landed');
});

test('the mouse and the keys move one cursor rather than two', () => {
    const state = createMenuState();
    applyMenuPointer(state, 3);
    assert.equal(applyMenuKey(state, 'ArrowDown', true), null);
    assert.equal(selectedId(state), 'settings', 'the keys carry on from where the pointer left off');
    assert.equal(applyMenuKey(state, 'Enter', true), 'settings');
});

test('a pointer over nothing moves nothing and chooses nothing', () => {
    const state = createMenuState();
    moveSelection(state, 1);
    for (const index of [-1, state.entries.length, 99, undefined, null]) {
        assert.equal(applyMenuPointer(state, index, true), null, `${index} names no entry`);
        assert.equal(state.index, 1, `so the cursor stays where it was for ${index}`);
    }
});

test('an empty menu has nothing under the pointer either', () => {
    const state = createMenuState([]);
    assert.equal(applyMenuPointer(state, 0, true), null);
    assert.equal(state.index, 0);
});

test('reopening the menu puts the cursor back on the first entry', () => {
    const state = createMenuState();
    moveSelection(state, 2);
    assert.equal(resetSelection(state).id, 'resume');
    assert.equal(state.index, 0);
});

test('choosing an entry is not a flight control, so a choice never moves a surface', () => {
    const input = createInputState();
    for (const code of MENU_SELECT_KEYS) {
        assert.equal(applyKeyToInput(input, code, true), null, `${code} should not fly the aircraft`);
    }
    assert.deepEqual(input, createInputState());
});

// --- The list the menu is drawn into ---

// Enough of a document for the menu to draw itself into, with no browser to
// draw it in: elements that remember what was set on them, and a mouse that is
// the page reporting itself rather than a hand on a desk.
function fakeList() {
    const element = () => ({
        children: [],
        dataset: {},
        textContent: '',
        classes: new Set(),
        listeners: {},
        classList: {
            toggle(name, on) { on ? this.owner.classes.add(name) : this.owner.classes.delete(name); }
        },
        parent: null,
        appendChild(child) { child.parent = this; this.children.push(child); return child; },
        remove() {
            const at = this.parent?.children.indexOf(this) ?? -1;
            if (at >= 0) this.parent.children.splice(at, 1);
            this.parent = null;
        },
        addEventListener(type, handler) { (this.listeners[type] ??= []).push(handler); },
        fire(type, event) { for (const handler of this.listeners[type] ?? []) handler(event); },
        // A row laid out, for the one thing a click needs off the page: which
        // half of it was pressed. A row nothing has laid out has no halves, and
        // says so by having no box.
        box: null,
        getBoundingClientRect() { return this.box ?? undefined; }
    });

    globalThis.document = {
        createElement: () => {
            const item = element();
            item.classList.owner = item;
            return item;
        }
    };
    return element();
}

test('the menu is drawn as the entries it holds, in the order it holds them', () => {
    const list = fakeList();
    const state = createMenuState();
    new MenuList(list, state);

    assert.deepEqual(list.children.map(item => item.textContent),
        PAUSE_MENU_ENTRIES.map(entry => entry.label));
    assert.deepEqual(list.children.map(item => item.dataset.entry),
        PAUSE_MENU_ENTRIES.map(entry => entry.id));
});

test('the cursor is drawn on one entry, and it is the selected one', () => {
    const list = fakeList();
    const state = createMenuState();
    const menu = new MenuList(list, state);

    for (let index = 0; index < state.entries.length; index++) {
        state.index = index;
        menu.render(state);
        const selected = list.children.filter(item => item.classes.has('selected'));
        assert.equal(selected.length, 1, 'a cursor on two entries is a cursor on neither');
        assert.equal(selected[0].dataset.entry, selectedId(state));
    }
});

// What is chosen and what is under the cursor are two different things, so an
// entry can be marked as the one in force without the cursor being on it.
test('the entry in force is drawn apart from the cursor', () => {
    const list = fakeList();
    const state = createMenuState([
        { id: 'first',  label: 'FIRST' },
        { id: 'second', label: 'SECOND', current: true }
    ]);
    const menu = new MenuList(list, state);
    menu.render(state);

    assert.deepEqual(list.children.map(item => item.classes.has('current')), [false, true]);
    assert.deepEqual(list.children.map(item => item.classes.has('selected')), [true, false]);
});

// The settings panel splits one set of entries across two headings, so a list
// has to be able to draw part of a menu while the cursor still walks all of it.
test('a filtered list draws its own entries and answers to the whole cursor', () => {
    const state = createMenuState([
        { id: 'first',  label: 'FIRST',  kind: 'a' },
        { id: 'second', label: 'SECOND', kind: 'b' },
        { id: 'third',  label: 'THIRD',  kind: 'b' }
    ]);

    const list = fakeList();
    const menu = new MenuList(list, state, entry => entry.kind === 'b');

    assert.deepEqual(list.children.map(item => item.dataset.entry), ['second', 'third']);

    state.index = 0;
    menu.render(state);
    assert.deepEqual(list.children.map(item => item.classes.has('selected')), [false, false],
        'a cursor on an entry this list does not draw is drawn on none of them');

    state.index = 2;
    menu.render(state);
    assert.deepEqual(list.children.map(item => item.classes.has('selected')), [false, true]);
});

// An entry holding a value shows the value, and the value changes under it.
test('an entry carrying its own text is drawn as that text, and redrawn as it changes', () => {
    const entry = { id: 'fog', label: 'FOG DENSITY', text: 'FOG DENSITY  NORMAL' };
    const state = createMenuState([entry]);

    const list = fakeList();
    const menu = new MenuList(list, state);
    assert.equal(list.children[0].textContent, 'FOG DENSITY  NORMAL');

    entry.text = 'FOG DENSITY  THICK';
    menu.render(state);
    assert.equal(list.children[0].textContent, 'FOG DENSITY  THICK');
});

// --- The list under the mouse ---

test('a drawn list reports the entry the pointer crosses and the entry it clicks', () => {
    const list = fakeList();
    const menu = new MenuList(list, createMenuState());

    const seen = [];
    menu.followPointer((index, choose) => seen.push([index, choose]));

    list.children[2].fire('mouseenter');
    list.children[2].fire('click');
    assert.deepEqual(seen, [[2, false], [2, true]]);
});

// A menu nobody hands to the mouse is a menu the mouse does nothing to, and a
// list says which of the two it is, so a panel can be checked for having been
// wired rather than assumed to have been.
test('a list not handed to the mouse listens for nothing and says so', () => {
    const list = fakeList();
    const menu = new MenuList(list, createMenuState());

    assert.equal(menu.pointed, false);
    for (const item of list.children) {
        assert.deepEqual(Object.keys(item.listeners), []);
    }

    menu.followPointer(() => {});
    assert.equal(menu.pointed, true);
});

// The settings panel draws one menu across three lists under three headings.
// All three answer to one cursor, so all three answer to one pointer.
test('every list of a panel is handed to the pointer at once', () => {
    const state = createMenuState([
        { id: 'world',  label: 'WORLD',  kind: 'a' },
        { id: 'start',  label: 'START',  kind: 'b' },
        { id: 'option', label: 'OPTION', kind: 'c' }
    ]);

    const lists = ['a', 'b', 'c'].map(kind => new MenuList(fakeList(), state, entry => entry.kind === kind));

    const chosen = [];
    assert.equal(followPointers(lists, (index, choose) => chosen.push([index, choose])), lists);

    for (const menu of lists) assert.equal(menu.pointed, true);

    lists[2].items[0].item.fire('click');
    assert.deepEqual(chosen, [[2, true]],
        'a click on the third list should report the third entry of the whole menu');
});

test('handing nothing to the pointer is not an error', () => {
    assert.deepEqual(followPointers([], () => {}), []);
    assert.deepEqual(followPointers([null], () => {}), [null]);
});

// A filtered list draws some of a menu, so a row's place on screen and its place
// in the menu are two different numbers. Reporting the wrong one would choose a
// different entry from the one that was clicked.
test('a filtered list points at the entry it drew rather than the row it drew it in', () => {
    const state = createMenuState([
        { id: 'first',  label: 'FIRST',  kind: 'a' },
        { id: 'second', label: 'SECOND', kind: 'b' },
        { id: 'third',  label: 'THIRD',  kind: 'b' }
    ]);

    const list = fakeList();
    const menu = new MenuList(list, state, entry => entry.kind === 'b');

    let chosen = null;
    menu.followPointer((index, choose) => { chosen = applyMenuPointer(state, index, choose); });

    list.children[0].fire('click');
    assert.equal(chosen, 'second', 'the first row drawn is the second entry of the menu');
    assert.equal(state.index, 1);
});

// The cursor is drawn where the state says it is, whichever moved it there, so
// a menu worked with the mouse is a menu that looks worked.
test('the cursor is redrawn on the entry the pointer moved it to', () => {
    const list = fakeList();
    const state = createMenuState();
    const menu = new MenuList(list, state);

    menu.followPointer((index, choose) => {
        applyMenuPointer(state, index, choose);
        menu.render(state);
    });

    list.children[3].fire('mouseenter');
    assert.deepEqual(list.children.map(item => item.classes.has('selected')),
        [false, false, false, true, false, false]);
});

// --- The pointer against the keys ---

test('a point is read off an event, and an event that says nothing has none', () => {
    assert.deepEqual(menuPointerPoint({ clientX: 12, clientY: 30 }), { x: 12, y: 30 });
    assert.deepEqual(menuPointerPoint({ clientX: 0, clientY: 0 }), { x: 0, y: 0 },
        'the top left corner is a point like any other');
    assert.equal(menuPointerPoint(undefined), null);
    assert.equal(menuPointerPoint({}), null);
    assert.equal(menuPointerPoint({ clientX: 4 }), null, 'half a point is none');
    assert.equal(menuPointerPoint({ clientX: NaN, clientY: 2 }), null);
});

test('the pointer is taken to have moved unless both points are known and the same', () => {
    assert.equal(menuPointerMoved({ x: 1, y: 2 }, { x: 1, y: 2 }), false);
    assert.equal(menuPointerMoved({ x: 1, y: 3 }, { x: 1, y: 2 }), true);
    assert.equal(menuPointerMoved({ x: 2, y: 2 }, { x: 1, y: 2 }), true);
    // Both ways of not knowing lean the same way: towards the mouse keeping
    // the menu it has always worked.
    assert.equal(menuPointerMoved(null, { x: 1, y: 2 }), true, 'an event carrying no point');
    assert.equal(menuPointerMoved({ x: 1, y: 2 }, null), true, 'a pointer nothing has read yet');
});

/**
 * The fault these answer: a keyboard walk down a card taller than the window
 * asks each row it reaches to be seen, the card scrolls, a different row slides
 * under the resting mouse, and the boundary events the browser raises for it
 * carry no movement behind them. Read as the mouse choosing that row, they
 * threw the cursor back to the pointer every two or three presses, and the walk
 * never reached the rows at the foot of the card.
 *
 * Both tests move the pointer to a point of their own first. The record is the
 * one the whole module keeps - there is one pointer - so a test that began from
 * wherever the last one left it would be a test of the last one.
 */
test('a row slid under a resting pointer is not a row the pointer chose', () => {
    const list = fakeList();
    const menu = new MenuList(list, createMenuState());

    const seen = [];
    menu.followPointer((index, choose) => seen.push([index, choose]));

    // The mouse crosses onto the second row, which is the hand's own doing.
    list.children[1].fire('mouseenter', { clientX: 310, clientY: 420 });
    assert.deepEqual(seen, [[1, false]]);

    // Then the keys walk the list, the card scrolls under them, and two more
    // rows slide under a mouse that has not moved at all.
    list.children[3].fire('mouseenter', { clientX: 310, clientY: 420 });
    list.children[4].fire('mouseenter', { clientX: 310, clientY: 420 });
    assert.deepEqual(seen, [[1, false]], 'however many presses the walk takes');

    // The hand moves again, over the row it is already inside, and that row is
    // the pointer's choice this time - the one row a crossing could never
    // report, because the pointer is in it and crosses onto nothing.
    list.children[4].fire('mousemove', { clientX: 311, clientY: 420 });
    assert.deepEqual(seen, [[1, false], [4, false]]);

    // Awake again, moving within the row it has already chosen reports
    // nothing: the cursor is where the pointer put it.
    list.children[4].fire('mousemove', { clientX: 312, clientY: 421 });
    assert.deepEqual(seen, [[1, false], [4, false]]);
});

test('a press is the hand\'s own doing wherever it lands, and wakes the pointer', () => {
    const list = fakeList();
    const menu = new MenuList(list, createMenuState());

    const seen = [];
    menu.followPointer((index, choose) => seen.push([index, choose]));

    list.children[2].fire('mouseenter', { clientX: 150, clientY: 88 });
    list.children[0].fire('mouseenter', { clientX: 150, clientY: 88 });
    assert.deepEqual(seen, [[2, false]], 'the scroll under the resting pointer reports nothing');

    // A press is never a scroll, so it is answered where it lands.
    list.children[0].fire('click', { clientX: 150, clientY: 88 });
    assert.deepEqual(seen, [[2, false], [0, true]]);

    // And the pointer is awake after it, with no move needed to wake it: the
    // move that follows asks for nothing the press has not already chosen.
    list.children[0].fire('mousemove', { clientX: 150, clientY: 89 });
    assert.deepEqual(seen, [[2, false], [0, true]]);

    list.children[1].fire('mouseenter', { clientX: 150, clientY: 90 });
    assert.deepEqual(seen, [[2, false], [0, true], [1, false]],
        'while a row the pointer crosses onto is reported as it always was');
});

test('an empty menu has nothing to select and does not fall over being asked', () => {
    const state = createMenuState([]);
    assert.equal(selectedEntry(state), null);
    assert.equal(selectedId(state), null);
    assert.equal(moveSelection(state, 1), null);
    assert.equal(applyMenuKey(state, 'Enter', true), null);
});

// --- A menu whose rows come and go ----------------------------------------

const GROWING = [
    { id: 'first',  kind: 'element', label: 'FIRST' },
    { id: 'second', kind: 'element', label: 'SECOND' }
];

const GROWN = [
    { id: 'first',      kind: 'element', label: 'FIRST' },
    { id: 'first.a',    kind: 'range',   label: 'A', text: 'A  < 1 >' },
    { id: 'first.b',    kind: 'range',   label: 'B', text: 'B  < 2 >' },
    { id: 'second',     kind: 'element', label: 'SECOND' }
];

test('a menu put on new entries keeps its cursor on the list', () => {
    const state = createMenuState(GROWN);
    state.index = 3;

    setMenuEntries(state, GROWING);
    assert.equal(state.index, 1, 'the cursor comes back to the last row rather than off the end');
    assert.equal(selectedId(state), 'second');

    setMenuEntries(state, GROWN);
    assert.equal(state.index, 1, 'and a longer list leaves it where it was');
});

test('a menu put on nothing has nowhere for the cursor to be but the front', () => {
    const state = createMenuState(GROWN);
    state.index = 3;

    setMenuEntries(state, []);
    assert.equal(state.index, 0);
    assert.equal(selectedEntry(state), null);
});

// A row carries its place in the whole menu, so a menu that has grown under a
// list drawn once is a list of rows pointing at somebody else's entry.
test('a list drawn again is drawn from the entries the menu now holds', () => {
    const list = fakeList();
    const state = createMenuState(GROWING);
    const menu = new MenuList(list, state);

    assert.deepEqual(list.children.map(item => item.dataset.entry), ['first', 'second']);

    setMenuEntries(state, GROWN);
    menu.rebuild(state);

    assert.deepEqual(list.children.map(item => item.dataset.entry),
        ['first', 'first.a', 'first.b', 'second']);
    assert.deepEqual(list.children.map(item => item.textContent),
        ['FIRST', 'A  < 1 >', 'B  < 2 >', 'SECOND']);
});

test('a list drawn again keeps the filter it was built with', () => {
    const list = fakeList();
    const state = createMenuState(GROWN);
    const menu = new MenuList(list, state, entry => entry.kind === 'range');

    assert.deepEqual(list.children.map(item => item.dataset.entry), ['first.a', 'first.b']);

    setMenuEntries(state, GROWING);
    menu.rebuild(state);
    assert.deepEqual(list.children.map(item => item.dataset.entry), []);
});

test('a list drawn again puts the cursor back on the row it belongs on', () => {
    const list = fakeList();
    const state = createMenuState(GROWING);
    const menu = new MenuList(list, state);

    setMenuEntries(state, GROWN);
    state.index = 2;
    menu.rebuild(state);
    menu.render(state);

    const selected = list.children.filter(item => item.classes.has('selected'));
    assert.equal(selected.length, 1);
    assert.equal(selected[0].dataset.entry, 'first.b');
});

// The rows the pointer was listening on have gone, so a list handed to the
// mouse has to be handed to it again or the panel goes dead under the cursor.
test('a list drawn again is still a list the pointer works', () => {
    const list = fakeList();
    const state = createMenuState(GROWING);
    const menu = new MenuList(list, state);

    const chosen = [];
    menu.followPointer((index, choose) => chosen.push([index, choose]));

    setMenuEntries(state, GROWN);
    menu.rebuild(state);

    assert.ok(menu.pointed);
    list.children[2].fire('click');
    assert.deepEqual(chosen, [[2, true]]);
});

test('a list that was never handed to the mouse is not handed to it by a redraw', () => {
    const list = fakeList();
    const state = createMenuState(GROWING);
    const menu = new MenuList(list, state);

    menu.rebuild(state);
    assert.equal(menu.pointed, false);
    assert.deepEqual(list.children.map(item => Object.keys(item.listeners)), [[], []]);
});

/**
 * And a list that lost its last row, which is the shape the start menu takes
 * while a game mode is running.
 *
 * The entries dropping the builder is one thing and the card drawn from them
 * is another: a rebuild that left the old row in the page would be exactly the
 * dead row the entry was taken off to avoid, and the entries would still read
 * as four. So the rows are counted off the list rather than off the menu, with
 * the cursor on the row that goes - the one case where a stale row and a
 * cursor pointing past the end would both be in play at once.
 */
test('a list that lost its last row draws the rows it has now, with nothing left over', () => {
    const list = fakeList();
    const state = createMenuState(START_MENU_ENTRIES);
    const menu = new MenuList(list, state);

    moveSelection(state, -1);
    assert.equal(selectedId(state), BUILDER_ENTRY_ID, 'the cursor is on the row that goes');

    setMenuEntries(state, startMenuEntries(false));
    menu.rebuild(state);
    menu.render(state);

    assert.deepEqual(list.children.map(item => item.dataset.entry),
        ['start', 'modes', 'controls', 'settings'],
        'the card is the four rows and no fifth row drawn dead behind them');
    assert.ok(!list.children.some(item => item.textContent === BUILDER_LABEL),
        'nor the label left on a row under another id');

    const selected = list.children.filter(item => item.classes.has('selected'));
    assert.equal(selected.length, 1, 'with the cursor drawn on a row that is there');
    assert.equal(selected[0].dataset.entry, 'settings');
});

// A panel that draws one kind of row differently from another needs to know
// which is which, and a class would collide with the three the cursor uses.
test('a row says what kind it is, for a panel that draws kinds differently', () => {
    const list = fakeList();
    new MenuList(list, createMenuState(GROWN));

    assert.deepEqual(list.children.map(item => item.dataset.kind),
        ['element', 'range', 'range', 'element']);
});

// --- Which way a click steps a value ---------------------------------------

/**
 * A row holding a value is drawn `LABEL  <left mark> VALUE <right mark>`, so it
 * reads as a control with a down at one end and an up at the other - and every
 * control of that shape reads left as down. A click stepped the value up
 * wherever it landed, which did the opposite of what the row looked like on
 * half of every press, in the settings panel and the element editor at once.
 */
test('the left of a row steps a value down and the right steps it up', () => {
    assert.equal(menuPointerStep(0, 200), -1, 'the left edge');
    assert.equal(menuPointerStep(99, 200), -1, 'and anywhere short of the middle');
    assert.equal(menuPointerStep(100, 200), 1, 'the middle reads as the up half');
    assert.equal(menuPointerStep(199, 200), 1, 'and so does the right edge');
});

test('a row nothing has laid out has no halves to be clicked in', () => {
    assert.equal(menuPointerStep(0, 0), 1, 'so it steps up, the way choosing a row always has');
    assert.equal(menuPointerStep(10, 0), 1);
});

test('a click reports which way it steps the row it landed on', () => {
    const list = fakeList();
    const menu = new MenuList(list, createMenuState(GROWN));

    const steps = [];
    menu.followPointer((index, choose, step) => steps.push([index, choose, step]));

    const row = list.children[1];
    row.box = { left: 40, width: 200 };

    row.fire('click', { clientX: 60 });
    row.fire('click', { clientX: 220 });

    assert.deepEqual(steps, [[1, true, -1], [1, true, 1]],
        'the same row, clicked either side of its middle, steps either way');
});

test('crossing onto a row moves the cursor and steps nothing', () => {
    const list = fakeList();
    const menu = new MenuList(list, createMenuState(GROWN));

    const crossed = [];
    menu.followPointer((index, choose, step) => crossed.push([index, choose, step]));
    list.children[2].fire('mouseenter');

    assert.deepEqual(crossed, [[2, false, undefined]],
        'a pointer passing over a row is not a press on either half of it');
});

// A file row says what it came to in place of what it does, under a row that
// stays, so the note is written again whenever the list is drawn - and a
// refusal is marked to be drawn as one.
test('a row\'s note is drawn again when it changes, and a refusal is marked', () => {
    const list = fakeList();
    const state = createMenuState([
        { id: 'load', label: 'LOAD', note: 'open a file' },
        { id: 'save', label: 'SAVE' }
    ]);
    const menu = new MenuList(list, state);
    assert.equal(list.children[0].dataset.note, 'open a file');

    state.entries[0].note = 'could not load: the file is not JSON';
    state.entries[0].refused = true;
    state.entries[1].note = 'saved';
    menu.render(state);
    assert.equal(list.children[0].dataset.note, 'could not load: the file is not JSON');
    assert.equal(list.children[0].classes.has('refused'), true);
    assert.equal(list.children[1].dataset.note, 'saved', 'a note a row had none of is added');

    delete state.entries[1].note;
    state.entries[0].refused = false;
    menu.render(state);
    assert.equal('note' in list.children[1].dataset, false, 'and one taken off is taken off');
    assert.equal(list.children[0].classes.has('refused'), false);
});
