import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import { PanelView, statusLines, statusToShow, statusSaid, rowKey, dockRows, fieldFigure } from '../js/panel-view.js';

const source = name => readFileSync(fileURLToPath(new URL(`../js/${name}`, import.meta.url)), 'utf8');

/** Dock content with one status line to a section, in the order they are drawn. */
const content = (...sections) => ({
    kind: 'files',
    heading: 'SAVE / LOAD',
    rows: [],
    sections: sections.map(([id, text, refused]) => ({
        id,
        heading: id.toUpperCase(),
        rows: [],
        ...(text === undefined ? {} : { status: text === null ? null : { text, refused: refused === true } })
    }))
});

// The two ids SAVE / LOAD's sections carry, as `js/build-panel.js` writes them.
const ENVIRONMENT = 'environment';
const ASSETS = 'assets';
const REFUSAL = 'could not load scene.glb: the model points at another file, scene.bin; everything it uses has to be inside it';
const NO_ASSETS = 'no assets loaded - LOAD ASSET reads a GLB, glTF, OBJ, STL or SVG';

test('every section\'s status line is read off the content, drawn or empty', () => {
    assert.deepEqual(statusLines(content([ENVIRONMENT, ''], [ASSETS, NO_ASSETS])), [
        { id: ENVIRONMENT, text: '', refused: false },
        { id: ASSETS, text: NO_ASSETS, refused: false }
    ]);
    assert.deepEqual(statusLines(content([ENVIRONMENT, REFUSAL, true])), [{ id: ENVIRONMENT, text: REFUSAL, refused: true }]);

    // A section with no status at all is not a section with an empty one: the
    // first never draws a line, and only sections that draw one are listed.
    assert.deepEqual(statusLines(content([ENVIRONMENT, undefined], [ASSETS, NO_ASSETS])), [{ id: ASSETS, text: NO_ASSETS, refused: false }]);
    // A section whose status is null draws its line and says nothing in it,
    // which is how SAVE / LOAD opens before the first save or load.
    assert.deepEqual(statusLines(content([ENVIRONMENT, null])), [{ id: ENVIRONMENT, text: '', refused: false }]);
    assert.deepEqual(statusLines({ sections: [] }), []);
    assert.deepEqual(statusLines(null), []);
});

test('the status line a draw scrolls to is the one whose words just changed, a refused one first', () => {
    const said = new Map();

    // A section's first line is the panel's resting state, not an answer. The
    // ASSETS section always says something, so a first draw that scrolled to
    // it would start the pilot below the NAME row it sits under.
    const opening = content([ENVIRONMENT, ''], [ASSETS, NO_ASSETS]);
    assert.equal(statusToShow(opening, said), null, 'nothing is news on a first draw');
    for (const line of statusLines(opening)) said.set(line.id, line.text);

    // The line the pilot is waiting for: a refusal written where an empty slot
    // was.
    const refused = content([ENVIRONMENT, REFUSAL, true], [ASSETS, NO_ASSETS]);
    assert.deepEqual(statusToShow(refused, said), { id: ENVIRONMENT, text: REFUSAL, refused: true });

    // The dock redraws every frame, so the same words again are not news - a
    // scroll on each would take back a view the pilot set by hand.
    for (const line of statusLines(refused)) said.set(line.id, line.text);
    assert.equal(statusToShow(refused, said), null, 'and not again while it stands');

    // A line gone empty has nothing in it to read.
    assert.equal(statusToShow(content([ENVIRONMENT, ''], [ASSETS, NO_ASSETS]), said), null);

    // Two changed at once: the refused one, wherever it sits among them.
    const both = new Map([[ENVIRONMENT, ''], [ASSETS, NO_ASSETS]]);
    assert.deepEqual(statusToShow(content([ENVIRONMENT, REFUSAL, true], [ASSETS, 'choose an asset to see what it is used as']), both),
        { id: ENVIRONMENT, text: REFUSAL, refused: true });
    assert.deepEqual(statusToShow(content([ENVIRONMENT, 'saved sample-valley.pilot-matter.json'], [ASSETS, REFUSAL, true]), both),
        { id: ASSETS, text: REFUSAL, refused: true }, 'the refused one even when it is drawn second');

    // Neither refused: the first that changed, in the order they are drawn.
    assert.deepEqual(statusToShow(content([ENVIRONMENT, 'saved sample-valley.pilot-matter.json'], [ASSETS, 'choose an asset to see what it is used as']), both),
        { id: ENVIRONMENT, text: 'saved sample-valley.pilot-matter.json', refused: false });
    assert.deepEqual(statusToShow(content([ENVIRONMENT, ''], [ASSETS, 'choose an asset to see what it is used as']), both),
        { id: ASSETS, text: 'choose an asset to see what it is used as', refused: false });

    assert.equal(statusToShow(null, said), null);
});

test('a section that leaves the screen is on its first line again when it comes back', () => {
    // A line can change while its section is off the screen, and a panel
    // opening on one it has never drawn is still opening on its resting
    // state. LOAD ASSET is the route: the step is a panel of its own, and the
    // SAVE / LOAD it hands back has an ASSETS line that has changed.
    const step = { kind: 'asset', heading: 'LOADED ASSET', rows: [], sections: [{ id: 'model', heading: 'MODEL', rows: [] }] };
    const CHOOSE = 'choose an asset to see what it is used as';

    let said = new Map();
    const draw = (drawn) => {
        const show = statusToShow(drawn, said);
        said = statusSaid(drawn);
        return show;
    };

    assert.equal(draw(content([ENVIRONMENT, ''], [ASSETS, NO_ASSETS])), null, 'the panel opens');
    assert.equal(draw(content([ENVIRONMENT, ''], [ASSETS, NO_ASSETS])), null, 'and redraws');
    assert.equal(draw(step), null, 'LOAD ASSET, and the step has no line of its own');
    assert.equal(draw(content([ENVIRONMENT, ''], [ASSETS, CHOOSE])), null,
        'back on SAVE / LOAD with one asset: the ASSETS line is where the panel now opens, not an answer');
    assert.deepEqual(draw(content([ENVIRONMENT, ''], [ASSETS, 'a-1234: used as CITY - 12 x 8 x 10 m'])),
        { id: ASSETS, text: 'a-1234: used as CITY - 12 x 8 x 10 m', refused: false },
        'and a card pressed on the panel that is open is news');

    // What a draw records: this draw's lines, and only those.
    assert.deepEqual(statusSaid(content([ENVIRONMENT, REFUSAL, true], [ASSETS, NO_ASSETS])),
        new Map([[ENVIRONMENT, REFUSAL], [ASSETS, NO_ASSETS]]));
    assert.deepEqual(statusSaid(content([ENVIRONMENT, undefined], [ASSETS, NO_ASSETS])), new Map([[ASSETS, NO_ASSETS]]),
        'a section drawing no line at all says nothing');
    assert.deepEqual(statusSaid(step), new Map());
    assert.deepEqual(statusSaid(null), new Map());
});

test('the view scrolls a changed status into its fields\' window, its first line at the top', () => {
    const view = source('panel-view.js');

    // Read before the lines are written, since writing one is what takes it
    // out of `said` and so out of being news.
    assert.match(view, /const show = statusToShow\(content, this\.said\);/);
    assert.match(view, /this\.said = statusSaid\(content\);/, 'and what it said recorded off the same content');
    assert.ok(view.indexOf('const show = statusToShow(content, this.said);') < view.indexOf('this.said = statusSaid(content);'),
        'the reading comes before the writing');
    assert.match(view, /if \(show\) this\.showStatus\(show\.id\);/);
    assert.doesNotMatch(view, /this\.said\.set\(/, 'a line is never recorded on its own, which would keep a section that has gone');
    assert.doesNotMatch(view, /build\(content\) \{[\s\S]*?this\.said = new Map\(\)/,
        'and a rebuild of the same panel does not forget what it says, so the same words redrawn are not news again');

    // The panel taken off the screen says nothing, so the one that comes back
    // is on its first line however long it was gone.
    assert.match(view, /this\.content = null;\n\s*\/\/[\s\S]*?\n\s*this\.said = new Map\(\);/);

    // The dock leaves its fields where the pilot left them, so a line below
    // the fold is one they never see change. Its first line goes to the top of
    // the window rather than to the nearest edge: a refusal is four lines of
    // which one fits, and its foot reads as a sentence with its start missing.
    assert.match(view, /showStatus\(id\) \{\n\s*const line = this\.drawn\.get\(`status:\$\{id\}`\)\?\.status;/);
    assert.match(view, /if \(box\.top >= view\.top - 1 && box\.bottom <= view\.bottom \+ 1\) return;/,
        'a line already read is left alone');
    assert.match(view, /this\.fields\.scrollTop \+= box\.top - view\.top;/);
    assert.doesNotMatch(view, /scrollIntoView/, 'and not by the browser\'s own, which puts a long line\'s foot on the fold');
});

test('what the scroll does with a line, run against the boxes the page measured', () => {
    // The pins above hold the lines; this runs them. `showStatus` reads
    // `this.drawn` and `this.fields` and touches no global, so the method
    // itself goes against a stub with no DOM behind it - which is what holds
    // its two early returns, neither of them a line any pin can name.
    const boxOf = ({ top, bottom }) => ({ top, bottom, height: bottom - top });
    const stub = (line, fields, scrollTop = 0) => ({
        drawn: new Map(line === null ? [] : [[`status:${ENVIRONMENT}`, { status: { getBoundingClientRect: () => boxOf(line) } }]]),
        fields: fields === null ? null : { getBoundingClientRect: () => boxOf(fields), scrollTop }
    });
    const scrolled = (view) => {
        PanelView.prototype.showStatus.call(view, ENVIRONMENT);
        return view.fields?.scrollTop;
    };

    // The window a four line refusal is read in on a short phone: 62 px of
    // 210, with the fields left where the pilot left them.
    const WINDOW = { top: 470, bottom: 532 };

    assert.equal(scrolled(stub({ top: 480, bottom: 500 }, WINDOW, 40)), 40, 'a line already in the window is left where it is');

    // The measured case: the refusal drawn below the fold comes up by exactly
    // the step that puts its own top at the window's.
    assert.equal(scrolled(stub({ top: 541, bottom: 598 }, WINDOW)), 71, 'a line below the fold comes to the top of the window');
    assert.equal(scrolled(stub({ top: 541, bottom: 640 }, WINDOW)), 71,
        'a line taller than the window lands first line first, not foot on the fold');
    assert.equal(scrolled(stub({ top: 400, bottom: 457 }, WINDOW, 120)), 50, 'and one above it comes down, by a negative step');

    // A line drawn with nothing in it measures zero high and sits wherever
    // the last row left it, so it is outside the window as often as not.
    // Scrolling to it takes the pilot off what they were reading to read
    // nothing.
    assert.equal(scrolled(stub({ top: 600, bottom: 600 }, WINDOW, 30)), 30, 'a line with no height is left alone');

    // Both of the method's early returns, which are what a redraw hits rather
    // than a scroll: `update` runs on every frame the dock is open, and a
    // section whose line was never drawn would reach a box on `undefined`.
    assert.equal(scrolled(stub(null, WINDOW, 30)), 30, 'a section with no line drawn is left alone rather than throwing');
    assert.equal(scrolled(stub({ top: 541, bottom: 598 }, null)), undefined, 'and a view with no fields has nothing to scroll');
});

test('a row is found by its range, its part and the section it is in', () => {
    assert.equal(rowKey({ name: 'height', row: { part: 'min' } }), 'height:min');
    assert.equal(rowKey({ name: 'height', row: { part: 'min' }, section: 'world' }), 'world/height:min');
    assert.deepEqual(dockRows({ rows: [{ name: 'a', row: { part: 'value' } }], sections: [{ rows: [{ name: 'b', row: { part: 'value' } }] }] })
        .map(entry => entry.name), ['a', 'b'], 'the first part\'s rows, then each section\'s');
    assert.deepEqual(dockRows(null), []);
    assert.equal(fieldFigure({ range: { step: 1 } }, 12.4), 12);
});

// --- The bar and the outliner, run against a stub ---------------------------------------

/**
 * A tiny element, enough for the methods below and no more. The real ones are
 * drawn by the browser; what is held here is which parts a row is made of,
 * what each is told, and that `update` writes the same row `build` drew -
 * none of which a pin on the source can prove.
 */
function element(tag) {
    const classes = new Set();
    return {
        tag,
        dataset: {},
        children: [],
        attributes: new Map(),
        style: {},
        classes,
        get className() { return [...classes].join(' '); },
        set className(value) {
            classes.clear();
            for (const name of String(value).split(/\s+/).filter(Boolean)) classes.add(name);
        },
        classList: { toggle: (name, on) => { if (on) classes.add(name); else classes.delete(name); } },
        setAttribute(name, value) { this.attributes.set(name, String(value)); },
        getAttribute(name) { return this.attributes.get(name) ?? null; },
        removeAttribute(name) { this.attributes.delete(name); },
        append(...kids) { this.children.push(...kids); },
        replaceChildren(...kids) { this.children = [...kids]; },
        querySelectorAll() { return []; },
        // Enough of a selector for the two this view asks for, each an
        // attribute test on a child: `[data-outliner-box="hidden"]` and
        // `.dock-bar-answer[data-bar="undo"]`.
        querySelector(selector) {
            const found = selector.match(/\[data-([\w-]+)="([^"]*)"\]/);
            if (!found) return null;
            const name = found[1].replace(/-([a-z])/g, (whole, letter) => letter.toUpperCase());
            return this.children.find(kid => kid.dataset?.[name] === found[2]) ?? null;
        }
    };
}

/** `document` while a body runs, put back afterwards however the body ends. */
function withDocument(shim, body) {
    const had = Object.prototype.hasOwnProperty.call(globalThis, 'document');
    const before = globalThis.document;
    globalThis.document = shim;
    try { return body(); }
    finally {
        if (had) globalThis.document = before;
        else delete globalThis.document;
    }
}

const ENTRY = Object.freeze({
    index: 1, label: 'MOUNTAIN 2', name: '', hidden: false, locked: true, live: false, selectable: false, limit: 40
});

/**
 * A view with the four places the panel draws into and nothing behind them.
 * Built on the prototype rather than as a plain object, because `build` calls
 * the view's own `drawShapes` and `drawRow` - so this runs the real methods
 * against stub elements rather than standing in for them.
 */
function stubView() {
    return Object.assign(Object.create(PanelView.prototype), {
        root: element('aside'),
        heading: element('h3'), fields: element('div'), answers: element('div'), bar: element('div'),
        drawn: new Map(), said: new Map()
    });
}

test('an outliner row is drawn as the four parts the stylesheet lays out, filed under its index', () => {
    const view = stubView();
    withDocument({ createElement: element, activeElement: null }, () =>
        PanelView.prototype.drawOutlinerRow.call(view, ENTRY));

    assert.equal(view.fields.children.length, 1, 'one row appended');
    const [line] = view.fields.children;
    assert.equal(line.className, 'dock-outliner-row');
    assert.equal(line.dataset.outliner, '1');

    const [pick, name, hidden, locked] = line.children;
    assert.deepEqual(line.children.map(kid => kid.className), [
        'dock-outliner-pick',
        'dock-outliner-name',
        'dock-outliner-box dock-outliner-hidden',
        'dock-outliner-box dock-outliner-locked'
    ], 'the press, the field, then the two boxes, in the order the grid lays out');

    assert.equal(pick.dataset.outlinerPick, '1');
    assert.equal(pick.title, 'Select MOUNTAIN 2');
    assert.equal(pick.getAttribute('aria-label'), 'Select MOUNTAIN 2', 'named by what the row reads as');

    assert.equal(name.dataset.outlinerName, '1');
    assert.equal(name.maxLength, 40);
    assert.equal(name.getAttribute('aria-label'), 'MOUNTAIN 2 name');
    assert.equal(name.title, 'MOUNTAIN 2', 'what the field reads as, for a name too long to fit in it');

    assert.equal(hidden.dataset.outlinerBox, 'hidden');
    assert.equal(hidden.getAttribute('aria-pressed'), 'false');
    assert.equal(locked.dataset.outlinerBox, 'locked');
    assert.equal(locked.getAttribute('aria-pressed'), 'true', 'which is what the stylesheet lights it by');
    assert.equal(locked.title, 'Lock MOUNTAIN 2');

    // The key `update` finds the row by again. Spelt differently in the two
    // methods, every row would go stale the moment anything changed.
    assert.deepEqual([...view.drawn.keys()], ['outliner:1']);
    assert.deepEqual(view.drawn.get('outliner:1'), { line, pick, name });
});

test('the bar is drawn with a switch marked as one, and each answer saying what it is for', () => {
    const view = stubView();
    const bar = [
        { id: 'undo', label: 'UNDO', title: 'Nothing to undo', disabled: true, pressed: null },
        { id: 'snap-grid', label: 'GRID', title: 'Snap what is moved to the grid', disabled: false, pressed: false }
    ];
    withDocument({ createElement: element, activeElement: null }, () =>
        PanelView.prototype.build.call(view, { heading: 'SELECT', rows: [], bar }));

    const [step, snap] = view.bar.children;
    assert.equal(step.className, 'dock-bar-answer', 'a step is not marked as a switch');
    assert.equal(snap.className, 'dock-bar-answer dock-bar-switch', 'and a switch is, whether or not it is on');
    assert.equal(step.title, 'Nothing to undo');
    assert.equal(step.getAttribute('aria-label'), 'UNDO: Nothing to undo', 'so a reader hears the reason as well');
    assert.equal(snap.getAttribute('aria-pressed'), 'false');
    assert.equal(step.getAttribute('aria-pressed'), null, 'a step has no state to read');
});

test('a draw writes the bar and the rows it drew, leaving the field being typed into alone', () => {
    const view = stubView();
    const content = (step, entry) => ({
        heading: 'SELECT',
        rows: [],
        bar: [{ id: 'undo', label: 'UNDO', ...step }],
        sections: [{ id: 'outliner', heading: 'OUTLINER (2)', rows: [], entries: [entry] }]
    });

    const opened = content({ title: 'Nothing to undo', disabled: true, pressed: null }, ENTRY);
    withDocument({ createElement: element, activeElement: null }, () => PanelView.prototype.build.call(view, opened));

    const row = view.drawn.get('outliner:1');
    const answer = view.bar.children[0];

    // The step goes live and its reason changes, with nothing about the panel
    // changing shape - which is the case the titles are written on every draw
    // for.
    const live = content(
        { title: 'Undo the last change to the world', disabled: false, pressed: null },
        { ...ENTRY, name: 'The long north ridge above the valley', live: true, selectable: true, hidden: true }
    );
    withDocument({ createElement: element, activeElement: null }, () => PanelView.prototype.update.call(view, live));

    assert.equal(answer.disabled, false);
    assert.equal(answer.title, 'Undo the last change to the world');
    assert.equal(answer.getAttribute('aria-label'), 'UNDO: Undo the last change to the world');

    assert.equal(row.name.value, 'The long north ridge above the valley');
    assert.equal(row.name.placeholder, 'MOUNTAIN 2');
    assert.equal(row.name.title, 'The long north ridge above the valley', 'the whole name, for a field 203 pixels wide');
    assert.equal(row.pick.getAttribute('aria-pressed'), 'true');
    assert.equal(row.pick.disabled, false);
    assert.ok(row.line.classes.has('hidden-placement'), 'a hidden placement reads as one');
    assert.equal(row.line.querySelector('[data-outliner-box="locked"]').getAttribute('aria-pressed'), 'true');

    // The field being typed into is left exactly as the pilot has it, title
    // and all, which is the rule every other field in the dock is written by.
    const typing = content(
        { title: 'Nothing to undo', disabled: true, pressed: null },
        { ...ENTRY, name: 'Something else entirely' }
    );
    withDocument({ createElement: element, activeElement: row.name }, () => PanelView.prototype.update.call(view, typing));
    assert.equal(row.name.value, 'The long north ridge above the valley');
    assert.equal(row.name.title, 'The long north ridge above the valley');
    assert.equal(answer.title, 'Nothing to undo', 'while the bar is written as it always is');
});

/**
 * A section's own answers, which are what an answer offered with nothing in
 * hand has to be.
 *
 * `#build-dock-actions` is pinned below the fields, so every answer on it is
 * paid for out of the rows: it costs the dock 55 px the moment it holds
 * anything, and the narrow rule leaves the dock 136 px at 320 x 560, the
 * shortest window the palette column stands whole on. Flatten's `PICK LEVEL`
 * is offered with nothing in hand, and carried there it left the scrolling
 * fields 18 px against the 73 px its neighbours keep - less than one row, so
 * nothing of the panel could be reached and the tool could not be configured
 * at all on a short phone (`.claude/probe-71-0-dock-room.log`).
 *
 * So the bar holds what settles a draft, and an answer offered with nothing in
 * hand is its section's, drawn among the rows it fills and scrolling with
 * them.
 */
test('a section\'s own answer is drawn among its rows, and the pinned bar is left empty', () => {
    const view = stubView();
    const content = (label) => ({
        kind: 'sculpt',
        heading: 'SCULPT TERRAIN',
        rows: [],
        actions: [],
        sections: [{
            id: 'sculpt-tool', heading: 'FLATTEN', rows: [],
            actions: [{ id: 'sculpt-level-pick', label }]
        }]
    });

    const draw = (drawn) => withDocument({ createElement: element, activeElement: null }, () => {
        PanelView.prototype.build.call(view, drawn);
        PanelView.prototype.update.call(view, drawn);
    });

    draw(content('PICK LEVEL'));

    assert.deepEqual(view.answers.children, [], 'nothing on the bar with nothing in hand');
    assert.equal(view.answers.style.display, 'none', 'so the bar costs the rows above it nothing');

    // Inside the part that scrolls, under the section's heading and its rows.
    const line = view.fields.children.at(-1);
    assert.equal(line.className, 'dock-section-answers');
    const [answer] = line.children;
    assert.equal(answer.className, 'dock-action', 'the bar\'s own class, so it reads and presses the same');
    assert.equal(answer.dataset.action, 'sculpt-level-pick', 'and the attribute the one press handler routes by');
    assert.equal(answer.textContent, 'PICK LEVEL');

    // Filed the way every other part a section draws is, so `update` finds it
    // without searching the fields for it.
    assert.deepEqual(view.drawn.get('action:sculpt-tool/sculpt-level-pick'), { answer });

    // Its label says which of its two states it is in, written on a draw that
    // changes nothing about the panel's shape - as the bar's answers are.
    withDocument({ createElement: element, activeElement: null }, () =>
        PanelView.prototype.update.call(view, content('PICKING…')));
    assert.equal(answer.textContent, 'PICKING…');

    // And the shape says which section an answer is in, so the same id in two
    // sections is two answers rather than one.
    const shape = source('panel-view.js');
    assert.match(shape, /\.\.\.\(section\.actions \?\? \[\]\)\.map\(action => `action:\$\{section\.id\}\/\$\{action\.id\}`\)/);
});

test('a section with no answers of its own draws no line for them', () => {
    const view = stubView();
    withDocument({ createElement: element, activeElement: null }, () => PanelView.prototype.build.call(view, {
        heading: 'SCULPT TERRAIN', rows: [], actions: [],
        sections: [{ id: 'sculpt-brush', heading: 'BRUSH', rows: [] }]
    }));
    assert.deepEqual(view.fields.children.map(kid => kid.className), ['dock-section'],
        'the heading alone, with no empty answers line under it');
    assert.deepEqual([...view.drawn.keys()], []);
});

/**
 * Where a section has both, its answers are drawn under its field and over its
 * line: SAVE / LOAD writes the world under the name typed into `ENVIRONMENT`'s
 * field, and the line under the answers is what the save came to. Answers above
 * the field would ask a pilot to press `SAVE ENVIRONMENT…` before reaching the
 * name it writes under.
 */
test('a section draws its own answers under its field and over its line', () => {
    const view = stubView();
    withDocument({ createElement: element, activeElement: null }, () => PanelView.prototype.build.call(view, {
        kind: 'files', heading: 'SAVE / LOAD', rows: [], actions: [],
        sections: [{
            id: 'environment', kind: 'files', heading: 'ENVIRONMENT', rows: [],
            actions: [{ id: 'load-environment', label: 'LOAD ENVIRONMENT…' }],
            text: { id: 'name', label: 'NAME', value: '', placeholder: 'River Basin', max: 60 },
            status: { text: 'saved sample-valley.pilot-matter.json' }
        }]
    }));
    assert.deepEqual(view.fields.children.map(kid => kid.className),
        ['dock-section', 'dock-row dock-text-row', 'dock-section-answers', 'dock-status'],
        'the heading, the name, the answers, then what the last one came to');
});

/**
 * The dock says on itself whether its answers bar is drawn, because the
 * stylesheet cannot read the children of a flex column to find out.
 *
 * `#build-dock-actions` is pinned, so its 55 px comes out of the scrolling
 * fields: with a draft in hand on the stacked dock the rows fall from 73 px to
 * 18, and from 63 to 8 under a finger. The narrow rule folds the dock's heading
 * away to give 31 px of that back - the one part above the fields that is read
 * rather than pressed - and `dock-answering` is what it keys off. The bound is
 * the stylesheet's, not this module's: a window tall enough keeps its heading
 * with the class on it (`.claude/probe-71-2-dock-heading.log`).
 */
test('the dock says it is answering while its pinned bar holds anything, and stops when it empties', () => {
    const view = stubView();
    const panel = (...actions) => ({ heading: 'SCULPT TERRAIN', rows: [], actions, sections: [] });
    const draw = (content) => withDocument({ createElement: element, activeElement: null },
        () => PanelView.prototype.build.call(view, content));

    draw(panel());
    assert.equal(view.root.className, '', 'nothing in hand, so nothing is taken from the rows');
    assert.equal(view.answers.style.display, 'none');

    draw(panel({ id: 'accept', label: 'ACCEPT' }, { id: 'cancel', label: 'CANCEL' }));
    assert.equal(view.root.className, 'dock-answering', 'a draft in hand, and the bar is paid for out of the rows');
    assert.equal(view.answers.style.display, 'flex');

    // Every panel that pins a bar, not only a draft: the lasso's DESELECT
    // costs the rows the same 55px. It is the last answer pinned by anything
    // but a draft - SAVE / LOAD's five and the plane's CLEAR are their
    // sections' own, having been moved there for this cost - and it is drawn
    // only while there is a selection to drop, so it is never a bar paid for
    // by an answer that cannot be pressed.
    draw(panel({ id: 'deselect', label: 'DESELECT' }));
    assert.equal(view.root.className, 'dock-answering');

    draw(panel());
    assert.equal(view.root.className, '', 'and the heading comes back when the bar empties');

    // Including when the dock goes off the screen entirely, so the panel that
    // comes back next is not folded for an edit that is long gone.
    draw(panel({ id: 'accept', label: 'ACCEPT' }));
    withDocument({ createElement: element, activeElement: null },
        () => PanelView.prototype.render.call(view, null));
    assert.equal(view.root.className, '', 'the dock taken off the screen is answering nothing');
});

/**
 * A press on a section's own answer reaches `onAction`, as a press on the
 * bar's does.
 *
 * The two are drawn into different parts of the dock - the bar's into
 * `#build-dock-actions`, a section's into `#build-dock-fields` - and only one
 * thing makes the second work: the press listener is bound to the view's root,
 * which holds both. Narrowed to the answers bar, as a reader who thinks of
 * answers as the bar's would narrow it, Flatten's `PICK LEVEL` would go dead
 * with nothing else changing and every other test here still passing. This is
 * the test that fails instead.
 */
test('a press on a section\'s own answer routes by its id, as the bar\'s answers do', () => {
    const view = stubView();
    const taken = [];
    view.handlers = { onAction: (id) => taken.push(id) };

    const content = {
        kind: 'sculpt',
        heading: 'SCULPT TERRAIN',
        rows: [],
        actions: [{ id: 'accept', label: 'ACCEPT' }],
        sections: [{
            id: 'sculpt-tool', heading: 'FLATTEN', rows: [],
            actions: [{ id: 'sculpt-level-pick', label: 'PICK LEVEL' }]
        }]
    };
    withDocument({ createElement: element, activeElement: null }, () =>
        PanelView.prototype.build.call(view, content));
    view.content = content;

    // The root holds both parts, which is the whole of what the press relies
    // on - the answer the fields were given is not inside the answers bar.
    const inSection = view.drawn.get('action:sculpt-tool/sculpt-level-pick').answer;
    const onBar = view.answers.children[0];
    view.root = { contains: (el) => view.fields.children.some(kid => kid.children?.includes(el)) || view.answers.children.includes(el) };
    assert.ok(view.root.contains(inSection), 'the section\'s answer is in the fields');
    assert.ok(!view.answers.children.includes(inSection), 'and not on the bar');

    const press = (button) => PanelView.prototype.onClick.call(view, {
        target: { closest: (selector) => (selector === 'button' ? button : null) },
        detail: 0
    });

    press(inSection);
    assert.deepEqual(taken, ['sculpt-level-pick'], 'the section\'s answer is routed by its own id');

    press(onBar);
    assert.deepEqual(taken, ['sculpt-level-pick', 'accept'], 'and the bar\'s by its, through the same branch');

    // And the press that reaches `onClick` at all is the root's, which is the
    // half the lines above stand on rather than prove: they are handed a root
    // that holds both parts, and the dock only has one because the listener is
    // bound to the whole of it. Bound to `this.answers` instead - the reading a
    // narrowing refactor makes, answers belonging to the answers bar - the
    // section's answer takes no press, and so does every row, card, fold and
    // outliner box the fields hold, with nothing else changing.
    const wiring = source('panel-view.js');
    assert.match(wiring, /root\.addEventListener\('click', \(event\) => this\.onClick\(event\)\);/,
        'the press listener is the root\'s, so a press anywhere in the dock is read');
});
