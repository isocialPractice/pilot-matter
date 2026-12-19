/**
 * Starter worlds - the worlds the simulator ships under `worlds/`, the list
 * the folder carries, and the two screens that offer them.
 *
 * The test that matters most is the plainest one: every environment file in
 * the folder is read through `readEnvironmentDocument`, the same door a file
 * the pilot chose goes through, and none of them is refused. A world the
 * repository ships that this version would refuse is a world a pilot meets as
 * a refusal on their first day, and the only place to catch it is here - the
 * files are built by hand in the builder and committed, so nothing else ever
 * reads them until somebody presses the card.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import {
    readStarterWorlds, starterWorld, starterWorldPath, starterWorldPicture,
    starterRowId, starterRowWorld, starterWorldEntry,
    STARTER_WORLDS_FOLDER, STARTER_WORLDS_INDEX, STARTER_WORLDS_FORMAT, STARTER_WORLDS_VERSION,
    STARTER_WORLD_LIMIT, STARTER_NOTE_LIMIT, STARTER_PICTURE_SUFFIXES, STARTER_ROW_PREFIX
} from '../js/starter-worlds.js';
import { readEnvironmentDocument, ENVIRONMENT_FILE_SUFFIX, baseIds } from '../js/environment-file.js';
import {
    createBuildState, openBuildMode, beginCanvas, chooseBuildTool, dropDraft, acceptDraft,
    setStarterWorlds, starterWorlds, chooseStarterWorld, chosenStarterWorld,
    requestLoad, answerConfirm, loadCanvas, committedPlacements, buildModeEnvironment,
    confirmOpen, CONFIRM_YES, BUILD_FROM_TITLE
} from '../js/build-mode.js';
import { FILES_TOOL } from '../js/build-tools.js';
import {
    dockContent, STARTERS_SECTION, DOCK_LOAD_STARTER, FILES_SECTION, DOCK_FILES
} from '../js/build-panel.js';
import {
    createSettingsState, setSettingsWorlds, chooseSetting, settingsEntries,
    STARTER_ENTRY, ENVIRONMENT_ENTRY, FILE_ENTRY
} from '../js/settings.js';

const ROOT = fileURLToPath(new URL('../', import.meta.url));
const read = path => readFileSync(join(ROOT, path), 'utf8');
const folder = join(ROOT, STARTER_WORLDS_FOLDER);

const LIST = readStarterWorlds(existsSync(join(ROOT, STARTER_WORLDS_INDEX)) ? read(STARTER_WORLDS_INDEX) : null);

const SAMPLE = Object.freeze({
    id: 'sample-valley',
    name: 'Sample Valley',
    note: 'A grass strip under wooded hills',
    file: `sample-valley${ENVIRONMENT_FILE_SUFFIX}`,
    picture: 'sample-valley.png'
});

const listOf = (...worlds) => JSON.stringify({
    format: STARTER_WORLDS_FORMAT, version: STARTER_WORLDS_VERSION, worlds
});

// Written out rather than escaped: a backslash in a test's own source is the
// character most likely to be halved by whatever rewrites the file next, and
// a file-name guard that stopped refusing one would then pass in silence.
const BACKSLASH = String.fromCharCode(92);

// --- The folder the repository ships --------------------------------------------------

test('the folder carries a list, and the list reads', () => {
    assert.ok(existsSync(folder), `${STARTER_WORLDS_FOLDER}/ should be in the repository`);
    assert.ok(existsSync(join(ROOT, STARTER_WORLDS_INDEX)), `${STARTER_WORLDS_INDEX} should be in it`);
    assert.deepEqual(LIST.problems, [], 'the list the repository ships should not be refused');
    assert.ok(LIST.worlds.length > 0, 'and should name at least one world, or the two lists ship empty');
});

/**
 * The one that matters: every world the repository ships, read through the
 * door a pilot's own file goes through.
 *
 * The files are walked rather than taken from the list, so a world committed
 * to the folder and left out of the list is read here too - the rule the next
 * test holds is that the two agree, and this one should not quietly depend on
 * it.
 */
test('every environment file under worlds/ reads back without a refusal', () => {
    const files = readdirSync(folder).filter(name => name.endsWith(ENVIRONMENT_FILE_SUFFIX));
    assert.ok(files.length > 0, `${STARTER_WORLDS_FOLDER}/ should hold at least one environment file`);

    for (const file of files) {
        const world = readEnvironmentDocument(read(`${STARTER_WORLDS_FOLDER}/${file}`));
        assert.deepEqual(world.problems, [], `${file} is refused: ${world.problems[0] ?? ''}`);
        assert.equal(world.ok, true, `${file} reads`);
        assert.ok(baseIds().includes(world.world.environment), `${file} is built on an environment the builder offers`);
        assert.ok(Array.isArray(world.world.placements), `${file} carries its placements`);
        assert.ok(world.name.trim() !== '', `${file} carries the name it was saved under`);
    }
});

test('the list and the folder name the same worlds, and every picture is there', () => {
    const files = new Set(readdirSync(folder).filter(name => name.endsWith(ENVIRONMENT_FILE_SUFFIX)));
    const named = new Set(LIST.worlds.map(world => world.file));
    assert.deepEqual([...named].sort(), [...files].sort(),
        'a world in the folder and not in the list ships unreachable; one in the list and not in the folder is a card that refuses');

    for (const world of LIST.worlds) {
        assert.ok(world.note.length > 0, `${world.id} says what it is`);
        assert.ok(world.picture, `${world.id} ships a picture, which is what its card is drawn as`);
        assert.ok(existsSync(join(ROOT, starterWorldPicture(world))), `${world.id}: ${world.picture} is in the folder`);
        assert.equal(starterWorldPath(world), `${STARTER_WORLDS_FOLDER}/${world.file}`);
    }
});

// --- Reading the list -----------------------------------------------------------------

test('a list nobody could fetch is no worlds and no problem', () => {
    assert.deepEqual(readStarterWorlds(null), { ok: true, worlds: [], problems: [] },
        'a copy with no worlds folder is a copy with two lists one row shorter, not an error');
    assert.deepEqual(readStarterWorlds(listOf()), { ok: true, worlds: [], problems: [] });
});

test('a list is refused whole, with the first problem named', () => {
    const refusals = [
        [42, 'the list is not text'],
        ['not json', 'the list is not JSON'],
        ['[]', 'the list is not a list of worlds: it holds no object'],
        [JSON.stringify({ format: 'something else', version: 1, worlds: [] }),
            `the list is not a list of worlds: its format is not "${STARTER_WORLDS_FORMAT}"`],
        [JSON.stringify({ format: STARTER_WORLDS_FORMAT, version: 0, worlds: [] }),
            'version: not a version this format has had'],
        [JSON.stringify({ format: STARTER_WORLDS_FORMAT, version: STARTER_WORLDS_VERSION + 1, worlds: [] }),
            `version: the list was written by a newer Pilot Matter (version ${STARTER_WORLDS_VERSION + 1}; this reads ${STARTER_WORLDS_VERSION})`],
        [JSON.stringify({ format: STARTER_WORLDS_FORMAT, version: 1, worlds: {} }), 'worlds: not a list'],
        [listOf('not a world'), 'worlds[0]: not a world'],
        [listOf({ ...SAMPLE, id: 'Sample Valley' }), 'worlds[0].id: not a name in lower case letters, digits and hyphens'],
        [listOf(SAMPLE, SAMPLE), 'worlds[1].id: sample-valley is named twice'],
        [listOf({ ...SAMPLE, name: '  ' }), 'worlds[0].name: not text'],
        [listOf({ ...SAMPLE, note: 'x'.repeat(STARTER_NOTE_LIMIT + 1) }), `worlds[0].note: longer than ${STARTER_NOTE_LIMIT} characters`],
        // Each clause of the file-name guard on its own, because together they
        // read as one rule and a guard cut down to its first clause passes a
        // test that only ever hands it a path with a slash in it.
        [listOf({ ...SAMPLE, file: `../somewhere/else${ENVIRONMENT_FILE_SUFFIX}` }), 'worlds[0].file: not a file name in this folder'],
        [listOf({ ...SAMPLE, file: `..${ENVIRONMENT_FILE_SUFFIX}` }), 'worlds[0].file: not a file name in this folder'],
        [listOf({ ...SAMPLE, file: `sample..valley${ENVIRONMENT_FILE_SUFFIX}` }), 'worlds[0].file: not a file name in this folder'],
        [listOf({ ...SAMPLE, file: `.sample-valley${ENVIRONMENT_FILE_SUFFIX}` }), 'worlds[0].file: not a file name in this folder'],
        [listOf({ ...SAMPLE, file: `up${BACKSLASH}sample-valley${ENVIRONMENT_FILE_SUFFIX}` }), 'worlds[0].file: not a file name in this folder'],
        [listOf({ ...SAMPLE, file: `${'name'.repeat(40)}${ENVIRONMENT_FILE_SUFFIX}` }), 'worlds[0].file: not a file name in this folder'],
        [listOf({ ...SAMPLE, file: '' }), 'worlds[0].file: not a file name in this folder'],
        [listOf({ ...SAMPLE, picture: `..${BACKSLASH}sample-valley.png` }), 'worlds[0].picture: not a file name in this folder'],
        [listOf({ ...SAMPLE, file: 'sample-valley.json' }),
            `worlds[0].file: not an environment file - it does not end ${ENVIRONMENT_FILE_SUFFIX}`],
        [listOf({ ...SAMPLE, picture: 'sample-valley.svgz' }),
            `worlds[0].picture: not a picture - it ends in none of ${STARTER_PICTURE_SUFFIXES.join(', ')}`],
        [listOf({ ...SAMPLE, colour: 'green' }), 'worlds[0].colour: not a field a world has'],
        [listOf({ name: 'Sample Valley', note: 'n', file: SAMPLE.file }), 'worlds[0].id: missing'],
        [JSON.stringify({
            format: STARTER_WORLDS_FORMAT, version: 1,
            worlds: Array.from({ length: STARTER_WORLD_LIMIT + 1 }, (_, at) => ({ ...SAMPLE, id: `world-${at}` }))
        }), `worlds: more than the ${STARTER_WORLD_LIMIT} worlds a list may name`]
    ];

    for (const [text, problem] of refusals) {
        const list = readStarterWorlds(text);
        assert.equal(list.ok, false, `${JSON.stringify(text).slice(0, 60)} should be refused`);
        assert.deepEqual(list.worlds, [], 'and refused whole - a list half read is a list of worlds nobody shipped');
        assert.equal(list.problems[0], problem);
    }
});

test('a world with no picture is a world, and reads with none', () => {
    const list = readStarterWorlds(listOf({ id: SAMPLE.id, name: SAMPLE.name, note: SAMPLE.note, file: SAMPLE.file }));
    assert.equal(list.ok, true);
    assert.equal(list.worlds[0].picture, null);
    assert.equal(starterWorldPicture(list.worlds[0]), null, 'and its card is drawn as words');
    assert.equal(starterWorldPath(list.worlds[0]), `${STARTER_WORLDS_FOLDER}/${SAMPLE.file}`);
});

test('a world is named in the settings under a prefix of its own, so no preset answers to it', () => {
    assert.equal(starterRowId('highlands'), `${STARTER_ROW_PREFIX}highlands`);
    assert.equal(starterRowWorld(starterRowId('highlands')), 'highlands',
        'a shipped world called after a preset is still its own row');
    assert.equal(starterRowWorld('highlands'), null, 'and a preset is not read as one');
    assert.equal(starterRowWorld(STARTER_ROW_PREFIX), null, 'nor the prefix on its own');
    assert.equal(starterRowWorld(null), null);
    assert.deepEqual(starterWorldEntry(SAMPLE),
        { id: `${STARTER_ROW_PREFIX}sample-valley`, label: 'SAMPLE VALLEY', note: SAMPLE.note });
});

// --- The session -----------------------------------------------------------------------

function onCanvas(worlds = [SAMPLE]) {
    const state = createBuildState();
    openBuildMode(state, BUILD_FROM_TITLE);
    beginCanvas(state, 'highlands');
    setStarterWorlds(state, worlds);
    chooseBuildTool(state, FILES_TOOL);
    return state;
}

test('the shipped worlds are handed to the session, and a card chosen is let go of by a second press', () => {
    const state = onCanvas();
    assert.deepEqual(starterWorlds(state), [SAMPLE]);
    assert.equal(chosenStarterWorld(state), null, 'nothing chosen until a card is pressed');

    assert.equal(chooseStarterWorld(state, 'sample-valley'), true);
    assert.equal(chosenStarterWorld(state).id, 'sample-valley');
    assert.equal(chooseStarterWorld(state, 'sample-valley'), true, 'the card pressed again lets go of it');
    assert.equal(chosenStarterWorld(state), null);

    assert.equal(chooseStarterWorld(state, 'nowhere'), false, 'a world the list does not name');
    assert.equal(chooseStarterWorld(createBuildState(), 'sample-valley'), false, 'off a canvas');
    assert.equal(chosenStarterWorld(createBuildState()), null);

    // A list handed in again that no longer holds the chosen world lets go of
    // it, rather than leaving a card chosen that nothing draws.
    chooseStarterWorld(state, 'sample-valley');
    setStarterWorlds(state, []);
    assert.equal(chosenStarterWorld(state), null);
    assert.deepEqual(starterWorlds(state), []);
});

test('the worlds outlive a canvas, and the card chosen on it does not', () => {
    const state = onCanvas();
    chooseStarterWorld(state, 'sample-valley');
    beginCanvas(Object.assign(state, { screen: 'picker' }), 'lakeside');
    assert.deepEqual(starterWorlds(state), [SAMPLE], 'the list is the page\'s, not the canvas\'s');
    assert.equal(chosenStarterWorld(state), null, 'the choice was the canvas\'s');
});

test('a world is opened through the same question a file is, carrying which world it is', () => {
    const state = onCanvas();
    chooseStarterWorld(state, 'sample-valley');

    // Nothing built: straight through, naming the world to fetch.
    assert.deepEqual(requestLoad(state, 'sample-valley'), { load: true, starter: 'sample-valley' });

    // Something built: the same REPLACE THE BUILT WORLD, with the world held
    // until the answer.
    chooseBuildTool(state, 'mountain');
    dropDraft(state, { x: 0, z: 0 }, { size: 16000 });
    acceptDraft(state);
    chooseBuildTool(state, FILES_TOOL);
    assert.equal(committedPlacements(state).length, 1);

    const asked = requestLoad(state, 'sample-valley');
    assert.ok(asked.confirm, 'asked first');
    assert.equal(confirmOpen(state), true);
    assert.deepEqual(answerConfirm(state, CONFIRM_YES), { load: true, starter: 'sample-valley' });

    // And the world a fetch brings back is opened by the call a file's is.
    assert.equal(loadCanvas(state, { environment: 'lakeside', placements: [], world: [] }, 'Sample Valley'), true);
    assert.equal(buildModeEnvironment(state), 'lakeside');
    assert.equal(committedPlacements(state).length, 0);
});

// --- SAVE / LOAD's section ---------------------------------------------------------------

test('STARTER WORLDS is a section of SAVE / LOAD, its cards the worlds and its line the chosen one', () => {
    const state = onCanvas();
    const content = dockContent(state);
    assert.equal(content.kind, DOCK_FILES);
    assert.deepEqual(content.sections.map(section => section.id).slice(0, 2), [FILES_SECTION, STARTERS_SECTION],
        'under the name a save writes the world under');

    const section = content.sections.find(each => each.id === STARTERS_SECTION);
    assert.equal(section.heading, 'STARTER WORLDS');
    assert.equal(section.folds, false);
    assert.deepEqual(section.shapes[0].tools.map(card => [card.id, card.label, card.art]),
        [['sample-valley', 'SAMPLE VALLEY', `${STARTER_WORLDS_FOLDER}/sample-valley.png`]],
        'a card for each world: its name, and its picture as the card\'s own art');
    assert.equal(section.shapes[0].tools[0].name, `${SAMPLE.name} - ${SAMPLE.note}`,
        'and the line that says what it is where a pointer resting on it finds it');
    assert.equal(section.shapes[0].tools[0].live, false);
    assert.match(section.status.text, /choose a world/);

    chooseStarterWorld(state, 'sample-valley');
    const chosen = dockContent(state).sections.find(each => each.id === STARTERS_SECTION);
    assert.equal(chosen.shapes[0].tools[0].live, true, 'the card chosen is lit');
    assert.equal(chosen.status.text, `${SAMPLE.name}: ${SAMPLE.note}`);
});

test('LOAD STARTER is unpressable until a world is chosen, and absent where none is shipped', () => {
    const state = onCanvas();
    // Its section's own answer, under the cards it opens one of, rather than on
    // the panel's pinned bar: it is offered with nothing in hand, so it scrolls
    // with the cards and costs the rows nothing.
    const starters = (which = state) => dockContent(which).sections.find(each => each.id === STARTERS_SECTION);
    const answer = () => starters().actions.find(action => action.id === DOCK_LOAD_STARTER.id);
    assert.equal(answer().disabled, true, 'a card that loaded a world on its first press would replace what is there');
    chooseStarterWorld(state, 'sample-valley');
    assert.equal(answer().disabled, false);

    // The two answers that read a file come first, as the art orders them -
    // under ENVIRONMENT, which is the section above this one.
    const ids = dockContent(state).sections.flatMap(each => (each.actions ?? []).map(action => action.id));
    assert.deepEqual(ids.slice(0, 3), ['load-environment', 'save-environment', DOCK_LOAD_STARTER.id]);
    assert.deepEqual(dockContent(state).actions, [], 'and none of the three is pinned below the rows');

    const empty = onCanvas([]);
    assert.equal(starters(empty).actions.some(action => action.id === DOCK_LOAD_STARTER.id), false,
        'nothing to load, so nothing to press');
    const section = dockContent(empty).sections.find(each => each.id === STARTERS_SECTION);
    assert.deepEqual(section.shapes, [], 'and no cards');
    assert.match(section.status.text, /no worlds shipped with this copy/,
        'the section still says where they would be, rather than going missing');
});

/**
 * A world's card is the one card whose picture is the point of it. At the
 * 90 px every other card is held to, a 16:9 picture of a place is a smudge
 * with the name written over it, so the row of worlds is one card to a line.
 *
 * Held here because the row is named by its data attribute rather than by a
 * class: a rule keyed on `starters` would go quietly dead the day the row is
 * renamed, and the card would be back at 90 px with nothing to say so.
 */
test('a world\'s card is drawn a line to itself, its picture across it', () => {
    const page = read('index.html');
    const row = page.match(/\.dock-shapes\[data-shape-row="starters"\] \.dock-shape \{[^}]*\}/)?.[0] ?? '';
    assert.match(row, /flex: 1 0 100%;/, 'one card to a line, the full width of the panel');
    assert.match(row, /max-width: none;/, 'clear of the 90 px every other card is held to');

    const picture = page.match(/\.dock-shapes\[data-shape-row="starters"\] \.dock-shape img \{[^}]*\}/)?.[0] ?? '';
    assert.match(picture, /height: 90px;/, 'tall enough for a place to be read in');
    assert.match(picture, /object-fit: cover;/, 'cropped rather than letterboxed');

    // And the row the rules are keyed on is the row the panel writes.
    const state = onCanvas();
    const section = dockContent(state).sections.find(each => each.id === STARTERS_SECTION);
    assert.equal(section.shapes[0].row, 'starters', 'which is what the stylesheet names');
});

// --- The settings' own rows ---------------------------------------------------------------

test('a shipped world is a row among the worlds that can be flown, after the presets', () => {
    const rows = settingsEntries(undefined, undefined, { starters: [SAMPLE] });
    const kinds = rows.map(row => row.kind);
    const at = rows.findIndex(row => row.kind === STARTER_ENTRY);
    assert.ok(at > 0, 'a row of its own');
    assert.equal(kinds[at - 1], ENVIRONMENT_ENTRY, 'after the presets it was built on');
    assert.deepEqual([rows[at].id, rows[at].label, rows[at].note],
        [starterRowId('sample-valley'), 'SAMPLE VALLEY', SAMPLE.note]);
    assert.ok(rows.findIndex(row => row.kind === FILE_ENTRY) > at, 'and before the two file rows');

    assert.equal(settingsEntries().some(row => row.kind === STARTER_ENTRY), false, 'none where none is shipped');
});

test('a shipped world pressed answers as itself, the way a file row does', () => {
    const state = createSettingsState(null);
    setSettingsWorlds(state, { starters: [SAMPLE] });
    const row = starterRowId('sample-valley');
    assert.equal(chooseSetting(state, row), row, 'the fetching is the caller\'s, outside the panel');
    assert.equal(state.values.environment, 'highlands', 'and nothing about the chosen world has changed yet');

    assert.equal(chooseSetting(state, starterRowId('nowhere')), null, 'a world no row is drawn for');

    // Handed none, the rows go, and so does any row that named one.
    setSettingsWorlds(state, { starters: [] });
    assert.equal(state.entries.some(entry => entry.kind === STARTER_ENTRY), false);
    assert.equal(chooseSetting(state, row), null);
});

test('the one world the list offers is found by its id, and a name it does not know is not', () => {
    assert.equal(starterWorld([SAMPLE], 'sample-valley'), SAMPLE);
    assert.equal(starterWorld([SAMPLE], 'nowhere'), null);
    assert.equal(starterWorld(null, 'sample-valley'), null);
});
