/**
 * Select more than one, and Duplicate, copy and paste - several placements
 * selected together, moved, turned and scaled about their middle as one body,
 * edited through the rows they share, erased as one, copied and pasted.
 *
 * The single pick is in `build-mode.test.js` with the rest of the session;
 * this is what happens once there is more than one.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import {
    createBuildState, openBuildMode, beginCanvas, chooseBuildTool, startDraft, acceptDraft,
    cancelDraft, committedPlacements, buildDraft, draftPending, pickedIndex, editPending, reviseDraft,
    selectPlacement, selectPlacements, togglePlacementSelected, selectedIndices, manySelected, writePlacementField,
    selectedPlacements, clearSelected, writeSelectedPlacements, reviseSelected, eraseSelected,
    duplicateSelected, copySelected, buildClipboard, pasteClipboard,
    hidePlacement, lockPlacement, renamePlacement, undoBuild, redoBuild, canUndoBuild,
    answerConfirm, confirmOpen, endBuildEditRun,
    BUILD_FROM_TITLE, ACCEPT_EDITS, CONFIRM_YES, CONFIRM_NO, ACCEPTED
} from '../js/build-mode.js';
import {
    screenRect, rectsOverlap, placementScreenRect, marqueeIndices,
    ERASE_SELECTION_KEYS, isEraseSelectionKey, isCopyKey, isPasteKey
} from '../js/build-select.js';
import {
    selectionHandles, selectionCentre, dragSelection, gumballCentre, SELECTION_HANDLE_IDS, MIN_SCALE
} from '../js/gumball.js';
import { sharedRanges, selectionHolderFor, selectionHeading, dockContent, DOCK_SELECTION, SELECTION_SECTION, DOCK_DUPLICATE, DOCK_ERASE_SELECTION, OUTLINER_SECTION } from '../js/build-panel.js';
import { namePart, copiedName, copiedPlacement, copiedPlacements, takenNames } from '../js/build-clipboard.js';
import { SELECT_TOOL } from '../js/build-tools.js';
import { DEFAULT_SIZE } from '../js/environment/elements.js';
import { placementName } from '../js/outliner.js';

const PEAK = { type: 'mountain', config: { count: 1, height: [300, 300] }, footprint: { kind: 'disc', x: 100, z: -200, radius: 600 }, seed: 11 };
const MEADOW = { type: 'grass', config: { band: [0, 400] }, footprint: { kind: 'rect', x: -900, z: 400, width: 800, depth: 500 }, seed: 12 };
const SAND = { type: 'sand', config: { band: [0, 400] }, footprint: { kind: 'rect', x: 700, z: 700, width: 400, depth: 400 }, seed: 13 };

function onCanvas() {
    const state = createBuildState();
    openBuildMode(state, BUILD_FROM_TITLE);
    beginCanvas(state, 'blank-canvas');
    return state;
}

/** A canvas with three placements committed and Select live, which is the state every press below is made from. */
function withThree() {
    const state = onCanvas();
    for (const placement of [PEAK, MEADOW, SAND]) {
        startDraft(state, placement);
        acceptDraft(state);
    }
    chooseBuildTool(state, SELECT_TOOL);
    return state;
}

// --- One selection, read off two fields ----------------------------------------

test('a selection of one is the pick, and a selection of several is its own list', () => {
    const state = withThree();
    assert.deepEqual(selectedIndices(state), [], 'nothing is selected on a canvas just opened');
    assert.equal(manySelected(state), false);

    selectPlacement(state, 1);
    assert.deepEqual(selectedIndices(state), [1], 'the pick is the selection, read off the draft');
    assert.equal(manySelected(state), false, 'and one is never "several"');
    assert.deepEqual(state.selected, [], 'so the list stays empty while one is picked');

    assert.deepEqual(togglePlacementSelected(state, 2), { selected: [1, 2] });
    assert.equal(manySelected(state), true);
    assert.equal(draftPending(state), false, 'two selected means no draft: there is no one placement in hand');
    assert.deepEqual(state.selected, [1, 2]);
});

test('a shifted press on the only selected placement takes it out and leaves nothing selected', () => {
    const state = withThree();
    assert.deepEqual(togglePlacementSelected(state, 0), { selected: [0] }, 'the first shifted press is a pick');
    assert.equal(pickedIndex(state), 0, 'held as the pick, since a selection of one is the pick');

    assert.deepEqual(togglePlacementSelected(state, 0), { selected: [] });
    assert.deepEqual(selectedIndices(state), []);
    assert.equal(draftPending(state), false);
});

test('a selection falling back to one becomes the pick again, with its rows and its accept', () => {
    const state = withThree();
    selectPlacements(state, [0, 1, 2]);
    assert.deepEqual(selectedIndices(state), [0, 1, 2]);

    assert.deepEqual(togglePlacementSelected(state, 2), { selected: [0, 1] });
    assert.deepEqual(togglePlacementSelected(state, 1), { selected: [0] });
    assert.equal(manySelected(state), false);
    assert.equal(pickedIndex(state), 0, 'and the one left is picked, not merely listed');
    assert.deepEqual(buildDraft(state), PEAK);
});

test('a plain click lets go of a selection of several, and leaving Select lets go of it too', () => {
    const state = withThree();
    selectPlacements(state, [0, 2]);
    assert.deepEqual(selectPlacement(state, 1), { picked: 1 });
    assert.deepEqual(selectedIndices(state), [1], 'the plain click is one placement picked and nothing else');

    selectPlacements(state, [0, 2]);
    chooseBuildTool(state, 'mountain');
    assert.deepEqual(state.selected, [], 'the selection is Select\'s, so leaving Select lets go of it');
});

test('a hidden or a locked placement is not in the selection, however it got that way', () => {
    const state = withThree();
    selectPlacements(state, [0, 1, 2]);

    // The box acts on the whole selection, so this hides all three - and what
    // is not on the canvas is not selected.
    hidePlacement(state, 1, true);
    assert.deepEqual(selectedIndices(state), [], 'what is not on the canvas is not selected');

    // Shown again one at a time, since nothing is selected to carry the box.
    // The list was never pruned, so showing two of them brings the selection
    // back to those two - which is the reading the pilot would expect of a
    // row they have just put back on the canvas.
    hidePlacement(state, 0, false);
    hidePlacement(state, 2, false);
    assert.deepEqual(selectedIndices(state), [0, 2], 'the two shown again, and not the one still hidden');
    assert.equal(selectPlacements(state, [0, 1, 2]), null, 'which is already what is selected');
    assert.equal(togglePlacementSelected(state, 1), null, 'and the hidden one cannot be added');

    lockPlacement(state, 0, true);
    assert.deepEqual(selectedIndices(state), [], 'a lock is a refusal to be picked, and it reached both');
});

test('a member hidden behind the selection\'s back is not selected, and one left alone selects nothing', () => {
    const state = withThree();
    selectPlacements(state, [0, 1]);

    // `writePlacementField` is the write the outliner routes through for a row
    // outside the selection, so calling it on one inside is how a member can
    // be hidden without the box reaching its siblings. The reading is what
    // catches it, so nothing has to remember to prune the list.
    assert.equal(writePlacementField(state, 0, 'hidden', true), true);
    assert.deepEqual(state.selected, [0, 1], 'the list is left exactly as it was');
    assert.deepEqual(selectedIndices(state), [],
        'and the one still on the canvas selects nothing: it is neither several nor the pick');
    assert.equal(manySelected(state), false);

    assert.equal(writePlacementField(state, 0, 'hidden', false), true);
    assert.deepEqual(selectedIndices(state), [0, 1], 'shown again, it is selected again');
});

test('a selection is let go of by a step of the history, even one whose indices still stand', () => {
    const state = withThree();
    selectPlacements(state, [1, 2]);
    assert.equal(reviseSelected(state, { density: 0.5 }), true);
    endBuildEditRun(state);

    undoBuild(state);
    assert.deepEqual(committedPlacements(state), [PEAK, MEADOW, SAND]);
    assert.deepEqual(selectedIndices(state), [],
        'the list a step holds is not the list the selection was read against, so it is let go of');
});

test('an erase lets go of the selection rather than leaving it to hold the survivors', () => {
    const state = withThree();
    startDraft(state, { ...SAND, footprint: { ...SAND.footprint, x: -400 }, seed: 14 });
    acceptDraft(state);
    assert.equal(committedPlacements(state).length, 4);

    selectPlacements(state, [0, 1]);
    assert.equal(eraseSelected(state), 2);
    assert.equal(committedPlacements(state).length, 2, 'two are left, and both of their indices were selected');
    assert.deepEqual(selectedIndices(state), [],
        'a selection that quietly came to hold its neighbours would be the worst kind of wrong');
});

test('a selection is let go of by a step of the history, whose indices are not the ones it held', () => {
    const state = withThree();
    selectPlacements(state, [0, 1]);
    assert.equal(eraseSelected(state), 2);
    assert.deepEqual(committedPlacements(state), [SAND]);

    assert.equal(canUndoBuild(state), true);
    undoBuild(state);
    assert.deepEqual(committedPlacements(state), [PEAK, MEADOW, SAND], 'the erase is taken back whole, as one step');
    assert.deepEqual(selectedIndices(state), [], 'and nothing is selected, rather than two indices that have moved');

    redoBuild(state);
    assert.deepEqual(committedPlacements(state), [SAND]);
});

test('a changed pick asks ACCEPT EDITS before a selection takes its place, and the answer carries it', () => {
    const state = withThree();
    selectPlacement(state, 0);
    reviseDraft(state, { config: { height: [900, 900] } });
    assert.equal(editPending(state), true);

    assert.deepEqual(togglePlacementSelected(state, 1), { confirm: ACCEPT_EDITS });
    assert.equal(confirmOpen(state), true);
    assert.deepEqual(selectedIndices(state), [0], 'the changed pick is still in hand while it is asked about');

    assert.deepEqual(answerConfirm(state, CONFIRM_YES), { settled: ACCEPTED, tool: SELECT_TOOL, picked: null });
    assert.deepEqual(committedPlacements(state)[0].config.height, [900, 900], 'YES keeps the change');
    assert.deepEqual(selectedIndices(state), [0, 1], 'and the shifted press it interrupted is then made');

    const dropped = withThree();
    selectPlacement(dropped, 0);
    reviseDraft(dropped, { config: { height: [900, 900] } });
    selectPlacements(dropped, [1, 2]);
    answerConfirm(dropped, CONFIRM_NO);
    assert.deepEqual(committedPlacements(dropped)[0].config.height, [300, 300], 'NO drops it');
    assert.deepEqual(selectedIndices(dropped), [1, 2], 'and the marquee it interrupted still selects what it reached');
});

test('a selection is refused off Select, under a question, and for an index that is no placement', () => {
    const state = withThree();
    chooseBuildTool(state, 'mountain');
    assert.equal(selectPlacements(state, [0, 1]), null, 'only Select selects');

    const live = withThree();
    assert.equal(togglePlacementSelected(live, 9), null, 'past the end of the list');
    assert.equal(togglePlacementSelected(live, -1), null);
    assert.equal(togglePlacementSelected(live, null), null);
    assert.equal(selectPlacements(live, []), null, 'and nothing to nothing is no change');

    assert.deepEqual(selectPlacements(live, [2, 0, 0, 1]), { selected: [0, 1, 2] },
        'repeats are dropped and the order is the order they were committed');
    assert.equal(clearSelected(live), true);
    assert.equal(clearSelected(live), false, 'and there is nothing left to let go of');
});

// --- What a marquee reaches ----------------------------------------------------

test('a rectangle is read the same whichever way the drag went', () => {
    assert.deepEqual(screenRect({ x: 40, y: 90 }, { x: 10, y: 20 }), { left: 10, right: 40, top: 20, bottom: 90 });
    assert.deepEqual(screenRect({ x: 10, y: 20 }, { x: 40, y: 90 }), { left: 10, right: 40, top: 20, bottom: 90 });

    const box = { left: 0, right: 10, top: 0, bottom: 10 };
    assert.equal(rectsOverlap(box, { left: 5, right: 20, top: 5, bottom: 20 }), true);
    assert.equal(rectsOverlap(box, { left: 10, right: 20, top: 10, bottom: 20 }), true, 'edges included');
    assert.equal(rectsOverlap(box, { left: 11, right: 20, top: 0, bottom: 10 }), false);
    assert.equal(rectsOverlap(box, null), false);
});

/** A projection that reads the canvas as the screen, a pixel to ten units, with the origin in the middle. */
const flat = (x, z) => ({ x: 500 + x / 10, y: 400 + z / 10 });

test('a marquee takes every placement whose square of screen it overlaps, and nothing hidden or locked', () => {
    const placements = [PEAK, MEADOW, SAND];
    const over = placement => placementScreenRect(placement, DEFAULT_SIZE, flat);

    const meadow = over(MEADOW);
    assert.ok(meadow.left < meadow.right && meadow.top < meadow.bottom, 'a placement falls in a square of screen');

    // A rectangle inside the meadow and clear of the peak's own square takes
    // the meadow alone. Clear of it on purpose: a peak 1200 units across
    // covers a great deal of screen, and a marquee that touches it takes it.
    assert.deepEqual(marqueeIndices(placements, { left: 352, right: 420, top: 382, bottom: 420 }, flat, { size: DEFAULT_SIZE }), [1]);
    assert.deepEqual(marqueeIndices(placements, meadow, flat, { size: DEFAULT_SIZE }), [0, 1],
        'and one drawn round the whole meadow takes the peak with it, whose square it overlaps');

    // One drawn round the whole canvas takes all three, in the order committed.
    const everything = { left: 0, right: 1000, top: 0, bottom: 800 };
    assert.deepEqual(marqueeIndices(placements, everything, flat, { size: DEFAULT_SIZE }), [0, 1, 2]);

    // A small rectangle wholly inside the peak still takes it: a marquee that
    // had to contain a mountain could never select one.
    const peak = over(PEAK);
    const inside = {
        left: (peak.left + peak.right) / 2 - 1, right: (peak.left + peak.right) / 2 + 1,
        top: (peak.top + peak.bottom) / 2 - 1, bottom: (peak.top + peak.bottom) / 2 + 1
    };
    assert.deepEqual(marqueeIndices(placements, inside, flat, { size: DEFAULT_SIZE }), [0]);

    const held = [PEAK, { ...MEADOW, hidden: true }, { ...SAND, locked: true }];
    assert.deepEqual(marqueeIndices(held, everything, flat, { size: DEFAULT_SIZE }), [0],
        'a marquee makes the same refusal a click does');
});

test('a placement the camera cannot see falls in no square of screen, and a world element in none at all', () => {
    assert.equal(placementScreenRect(MEADOW, DEFAULT_SIZE, () => null), null, 'every corner behind the camera');
    assert.equal(placementScreenRect({ type: 'water', config: { level: 4 } }, DEFAULT_SIZE, flat), null,
        'a whole-world element covers nothing in particular');
    assert.deepEqual(marqueeIndices(null, { left: 0, right: 1, top: 0, bottom: 1 }, flat), []);
});

// --- The gumball on a selection ------------------------------------------------

test('a selection\'s gumball is the Flat one less its blue arrow and its two ground arcs', () => {
    assert.deepEqual(selectionHandles().map(handle => handle.id), [...SELECTION_HANDLE_IDS].sort(
        (a, b) => SELECTION_HANDLE_IDS.indexOf(a) - SELECTION_HANDLE_IDS.indexOf(b)
    ));
    assert.deepEqual(SELECTION_HANDLE_IDS, ['move-uniform', 'move-3', 'move-2', 'scale-x', 'scale-y', 'rotate-blue']);
    for (const id of ['move', 'rotate-red', 'rotate-green', 'scale-grassy', 'scale-mount', 'scale-z']) {
        assert.ok(!SELECTION_HANDLE_IDS.includes(id), `${id} asks a question a set of placements has no answer to`);
    }
});

test('a selection stands at the middle of its members\' own middles', () => {
    assert.deepEqual(selectionCentre([MEADOW, SAND]), { x: -100, z: 550 });
    assert.deepEqual(selectionCentre([MEADOW]), gumballCentre(MEADOW), 'one member stands where it does');
    assert.equal(selectionCentre([]), null);
    assert.equal(selectionCentre([{ type: 'water', config: { level: 4 } }]), null, 'nothing anywhere in particular');
});

test('the centre and the ground arrows carry every member by the same offset', () => {
    const set = [MEADOW, SAND];
    const moved = dragSelection(set, 'move-uniform', { ground: { dx: 200, dz: -50 } }, { size: DEFAULT_SIZE });
    assert.deepEqual(moved.map(placement => [placement.footprint.x, placement.footprint.z]),
        [[-700, 350], [900, 650]], 'both by the same, so the set keeps its shape');

    // The red arrow slides along the art's east axis, which is -X in the
    // simulator's frame, so the move is the part of the drag along it and the
    // depth of each member is left exactly as it was.
    const slid = dragSelection(set, 'move-3', { ground: { dx: 200, dz: -50 } }, { size: DEFAULT_SIZE });
    assert.deepEqual(slid.map(placement => [placement.footprint.x, placement.footprint.z]),
        [[-700, 400], [900, 700]]);

    assert.equal(dragSelection(set, 'scale-grassy', { along: 20 }, { size: DEFAULT_SIZE }), null,
        'a handle the selection\'s gumball does not carry writes nothing');
    assert.equal(dragSelection([], 'move-uniform', { ground: { dx: 10, dz: 0 } }), null, 'and nothing selected moves nothing');
});

test('the grid snaps the selection\'s own middle, so the members keep their places relative to each other', () => {
    const set = [MEADOW, SAND];
    const middle = selectionCentre(set);
    const moved = dragSelection(set, 'move-uniform', { ground: { dx: 7, dz: 3 } }, {
        size: DEFAULT_SIZE, snap: { grid: 100 }
    });
    const after = selectionCentre(moved);
    assert.deepEqual(after, { x: Math.round((middle.x + 7) / 100) * 100, z: Math.round((middle.z + 3) / 100) * 100 },
        'the middle lands on the grid');
    assert.deepEqual(
        [moved[1].footprint.x - moved[0].footprint.x, moved[1].footprint.z - moved[0].footprint.z],
        [SAND.footprint.x - MEADOW.footprint.x, SAND.footprint.z - MEADOW.footprint.z],
        'and the gap between the two is exactly what it was');
});

test('a turn turns every member where it stands and carries it round the middle', () => {
    const set = [MEADOW, SAND];
    const middle = selectionCentre(set);
    const quarter = Math.PI / 2;
    const turned = dragSelection(set, 'rotate-blue', { turn: quarter }, { size: DEFAULT_SIZE });

    for (const [at, placement] of turned.entries()) {
        assert.ok(Math.abs(placement.footprint.angle - quarter) < 1e-9, 'each is turned where it stands');
        const own = gumballCentre(set[at]);
        const ox = own.x - middle.x, oz = own.z - middle.z;
        // A quarter turn sends (ox, oz) to (-oz, ox).
        assert.ok(Math.abs(placement.footprint.x - (middle.x - oz)) < 1e-6, 'and carried round the middle with it');
        assert.ok(Math.abs(placement.footprint.z - (middle.z + ox)) < 1e-6);
    }

    assert.ok(Math.abs(selectionCentre(turned).x - middle.x) < 1e-6, 'the middle itself does not move');
    assert.ok(Math.abs(selectionCentre(turned).z - middle.z) < 1e-6);
});

test('a member with no angle of its own only travels, which is the whole of what turning it could mean', () => {
    const set = [PEAK, MEADOW];
    const turned = dragSelection(set, 'rotate-blue', { turn: Math.PI / 2 }, { size: DEFAULT_SIZE });
    assert.equal(turned[0].footprint.angle, undefined, 'a disc footprint carries no angle');
    assert.notDeepEqual(
        [turned[0].footprint.x, turned[0].footprint.z],
        [PEAK.footprint.x, PEAK.footprint.z], 'and is carried round all the same');
});

test('a scale stretches every member by the factor and moves its middle out from the selection\'s', () => {
    const set = [MEADOW, SAND];
    const middle = selectionCentre(set);
    const grown = dragSelection(set, 'scale-x', { along: 160 }, { size: DEFAULT_SIZE });
    const factor = Math.E;

    assert.ok(Math.abs(grown[0].footprint.width - MEADOW.footprint.width * factor) < 1e-6,
        'the member is stretched through its own scale handles, with uniform set');
    assert.ok(Math.abs(grown[0].footprint.depth - MEADOW.footprint.depth * factor) < 1e-6,
        'so both ground axes grow, not only the one pulled');

    const own = gumballCentre(MEADOW);
    assert.ok(Math.abs(grown[0].footprint.x - (middle.x + (own.x - middle.x) * factor)) < 1e-6,
        'and its middle moves out from the selection\'s by the same factor');

    assert.deepEqual(dragSelection(set, 'scale-y', { along: 0 }, { size: DEFAULT_SIZE }), [MEADOW, SAND],
        'a scale that has not travelled writes nothing');
});

test('a scale holds every member inside its own declared bounds, as the panel would', () => {
    const squeezed = dragSelection([MEADOW], 'scale-x', { along: -4000 }, { size: DEFAULT_SIZE });
    assert.ok(squeezed[0].footprint.width >= 20, 'a footprint has a floor in world units');

    const peak = dragSelection([PEAK], 'scale-x', { along: 4000 }, { size: DEFAULT_SIZE });
    assert.ok(peak[0].config.height[1] <= 2500, 'and a span is held to what its element declares');
    assert.ok(MIN_SCALE > 0, 'a frame has a floor of its own, which a stretch cannot go under');
});

test('a drag of the selection is written onto the committed placements as one step', () => {
    const state = withThree();
    selectPlacements(state, [1, 2]);
    const grab = selectedPlacements(state);

    for (const dz of [10, 20, 30]) {
        const moved = dragSelection(grab, 'move-uniform', { ground: { dx: 0, dz } }, { size: DEFAULT_SIZE, centre: selectionCentre(grab) });
        assert.equal(writeSelectedPlacements(state, moved, 'drag'), true);
    }
    endBuildEditRun(state);

    assert.equal(committedPlacements(state)[1].footprint.z, MEADOW.footprint.z + 30, 'the last move is what stands');
    assert.equal(committedPlacements(state)[0].footprint.z, PEAK.footprint.z, 'and nothing unselected moved');

    undoBuild(state);
    assert.deepEqual(committedPlacements(state), [PEAK, MEADOW, SAND], 'one drag is one step, however many moves it was');

    assert.equal(writeSelectedPlacements(state, [MEADOW]), false, 'a list that is not one per selected placement is refused');
    assert.equal(writeSelectedPlacements(onCanvas(), [MEADOW]), false, 'and nothing selected is nothing to write');
});

// --- The rows a selection shares -----------------------------------------------

test('the rows a selection shares are the ranges every member declares, written the same way', () => {
    const shared = sharedRanges([MEADOW, SAND]);
    assert.ok(Object.keys(shared).length > 0, 'two ground covers share their rows');
    for (const [name, range] of Object.entries(shared)) {
        assert.deepEqual(JSON.stringify(range), JSON.stringify(sharedRanges([MEADOW])[name]),
            `${name} is the declaration itself`);
    }

    const mixed = sharedRanges([PEAK, MEADOW]);
    for (const name of Object.keys(mixed)) {
        assert.ok(name in sharedRanges([PEAK]) && name in sharedRanges([MEADOW]),
            `${name} is declared by both, or it is not shared`);
    }

    assert.deepEqual(sharedRanges([]), {});
    assert.deepEqual(sharedRanges(), {});
});

test('the shared rows read the first member\'s values, and nothing the rows do not name', () => {
    const held = selectionHolderFor([MEADOW, SAND]);
    const shared = sharedRanges([MEADOW, SAND]);
    assert.deepEqual(Object.keys(held.config).sort(), Object.keys(shared).filter(name => name in held.config).sort());
    assert.deepEqual(Object.keys(shared), ['density'],
        'grass and sand declare their bands over different spans, so only the density is shared');
    assert.equal(held.config.density, 1, 'the first member\'s own value, which is what a step moves from');
    assert.equal(selectionHolderFor([]), null);
    assert.equal(selectionHeading([MEADOW, SAND]), 'SELECTED 2 PLACEMENTS');
});

test('a row of the selection\'s panel writes its value onto every member', () => {
    const state = withThree();
    selectPlacements(state, [1, 2]);

    assert.equal(reviseSelected(state, { band: [50, 250] }, 'row'), true);
    const after = committedPlacements(state);
    assert.deepEqual(after[1].config.band, [50, 250]);
    assert.deepEqual(after[2].config.band, [50, 250], 'a change applied to each');
    assert.deepEqual(after[0].config, PEAK.config, 'and to nothing else');
    assert.deepEqual(after[2].footprint, SAND.footprint, 'the value is merged, so each keeps its own everything else');
    endBuildEditRun(state);

    undoBuild(state);
    assert.deepEqual(committedPlacements(state), [PEAK, MEADOW, SAND]);

    assert.equal(reviseSelected(state, {}), false, 'nothing to write is no write');
    assert.equal(reviseSelected(state, null), false);
});

test('a row written on the pick brings its draft up with it, so accepting keeps what the row said', () => {
    const state = withThree();
    selectPlacement(state, 1);
    assert.equal(reviseSelected(state, { band: [50, 250] }), true);
    assert.deepEqual(buildDraft(state).config.band, [50, 250],
        'the draft standing on it is what an accept would commit');
    assert.equal(editPending(state), false, 'and it was written to both, so there is no edit left pending');
});

test('the dock draws the shared rows under a heading saying how many, with duplicate and erase', () => {
    const state = withThree();
    selectPlacements(state, [1, 2]);

    const content = dockContent(state, { camera: camera(), fov: 70 });
    const section = content.sections.find(each => each.id === SELECTION_SECTION);
    assert.ok(section, 'the selection has a section of its own');
    assert.equal(section.kind, DOCK_SELECTION);
    assert.equal(section.heading, 'SELECTED 2 PLACEMENTS');
    assert.ok(section.rows.length > 0, 'the rows they share');
    assert.deepEqual(content.actions.filter(action => action.id === 'accept'), [],
        'no accept and no cancel: a selection has no draft, so a row is a change to the world at once');
    assert.deepEqual(content.actions.map(action => action.id), [DOCK_DUPLICATE.id, DOCK_ERASE_SELECTION.id]);

    const outliner = content.sections.find(each => each.id === OUTLINER_SECTION);
    assert.equal(outliner.heading, 'OUTLINER (3)');
});

test('the outliner lights every selected row, not only the pick', () => {
    const state = withThree();
    selectPlacements(state, [0, 2]);
    const content = dockContent(state, { camera: camera(), fov: 70, outliner: true });
    const outliner = content.sections.find(each => each.id === OUTLINER_SECTION);
    assert.deepEqual(outliner.entries.map(entry => entry.live), [true, false, true]);
});

test('either of the outliner\'s boxes on a selected row acts on the whole selection, as one step', () => {
    const state = withThree();
    selectPlacements(state, [0, 2]);

    assert.equal(hidePlacement(state, 0, true), true);
    assert.deepEqual(committedPlacements(state).map(placement => placement.hidden === true), [true, false, true],
        'hiding one selected row hides the selection');
    undoBuild(state);
    assert.deepEqual(committedPlacements(state).map(placement => placement.hidden === true), [false, false, false],
        'and one press is one step');

    selectPlacements(state, [0, 2]);
    assert.equal(lockPlacement(state, 2, true), true);
    assert.deepEqual(committedPlacements(state).map(placement => placement.locked === true), [true, false, true]);
});

test('a box on a row outside the selection acts on that row alone, and a name always does', () => {
    const state = withThree();
    selectPlacements(state, [0, 2]);

    assert.equal(hidePlacement(state, 1, true), true);
    assert.deepEqual(committedPlacements(state).map(placement => placement.hidden === true), [false, true, false],
        'the box belongs to the row it was pressed on');

    assert.equal(renamePlacement(state, 0, 'North Peak'), true);
    assert.deepEqual(committedPlacements(state).map(placement => placementName(placement)), ['North Peak', '', ''],
        'a name is typed into one field, and six placements cannot share one');
});

// --- Duplicate, copy and paste -------------------------------------------------

test('a name is read as a stem and the number already on it, and a figure at the end is left alone', () => {
    assert.deepEqual(namePart('North Peak'), { stem: 'North Peak', number: 1 });
    assert.deepEqual(namePart('North Peak 2'), { stem: 'North Peak', number: 2 });
    assert.deepEqual(namePart('Runway 27'), { stem: 'Runway', number: 27 },
        'a number behind a space is read as one, whatever it means');
    assert.deepEqual(namePart(''), { stem: '', number: 1 });
    assert.deepEqual(namePart(null), { stem: '', number: 1 });

    assert.equal(copiedName('North Peak', []), 'North Peak 2');
    assert.equal(copiedName('North Peak', ['North Peak']), 'North Peak 2');
    assert.equal(copiedName('North Peak', ['North Peak', 'North Peak 2']), 'North Peak 3',
        'one past the highest number any name on the stem carries');
    assert.equal(copiedName('North Peak 2', ['North Peak', 'North Peak 2']), 'North Peak 3',
        'a copy of a copy carries the series on rather than restarting it');
    assert.equal(copiedName('North Peak', ['North Peak', 'North Peak 7']), 'North Peak 8',
        'read off the names rather than counted, so a renamed copy is not taken back');
    assert.equal(copiedName('', ['North Peak']), '', 'and a placement never named is left unnamed');
});

test('a copy is a new placement with a stream of its own and its name numbered', () => {
    const named = { ...PEAK, name: 'North Peak' };
    const copy = copiedPlacement(named, { seed: 999, taken: ['North Peak'] });
    assert.equal(copy.seed, 999, 'a stream of its own, so a copied mountain is a second mountain');
    assert.equal(copy.name, 'North Peak 2');
    assert.deepEqual(copy.footprint, named.footprint, 'and everything else exactly as it was');
    assert.notEqual(copy.footprint, named.footprint, 'as a copy, sharing nothing');

    const unnamed = copiedPlacement(PEAK, { seed: 1, taken: [] });
    assert.ok(!('name' in unnamed), 'a placement with no name of its own keeps none');

    const two = copiedPlacements([named, named], { seeds: at => 100 + at, taken: ['North Peak'] });
    assert.deepEqual(two.map(placement => placement.name), ['North Peak 2', 'North Peak 3'],
        'each is named past the ones the copies before it have just taken');
    assert.deepEqual(two.map(placement => placement.seed), [100, 101]);

    assert.deepEqual(takenNames([named, PEAK]), ['North Peak'], 'the unnamed are not names');
});

test('duplicate leaves a copy where each selected placement stands, and keeps the originals selected', () => {
    const state = withThree();
    selectPlacements(state, [0, 1]);
    assert.equal(duplicateSelected(state), 2);

    const after = committedPlacements(state);
    assert.equal(after.length, 5, 'the copies are committed after the rest');
    assert.deepEqual(after[3].footprint, PEAK.footprint, 'each where its original stands');
    assert.deepEqual(after[4].footprint, MEADOW.footprint);
    assert.notEqual(after[3].seed, PEAK.seed, 'with a stream of its own');
    assert.deepEqual(selectedIndices(state), [0, 1], 'and the originals stay selected, so a drag carries them off the copies');

    undoBuild(state);
    assert.deepEqual(committedPlacements(state), [PEAK, MEADOW, SAND], 'one press, one step');
    assert.equal(duplicateSelected(onCanvas()), 0, 'nothing selected leaves nothing');
});

test('duplicate on a pick copies the placement as it stands on the canvas, not as it was committed', () => {
    const state = withThree();
    selectPlacement(state, 0);
    reviseDraft(state, { config: { height: [900, 900] } });

    assert.equal(duplicateSelected(state), 1);
    const after = committedPlacements(state);
    assert.deepEqual(after[3].config.height, [900, 900],
        'what the pilot is looking at is what the copy is a copy of');
    assert.deepEqual(after[0].config.height, [300, 300], 'and the original is still as it was committed');

    // The copy is committed at once, so the pick's own answer does not reach
    // it: cancelling puts the placement back and leaves the copy standing, and
    // `UNDO` is the way back. This is why the dock keeps `DUPLICATE` off a
    // pick's panel - see the comment over a pick's answers in
    // `js/build-panel.js` - rather than for anything about a stale copy.
    assert.equal(cancelDraft(state), true);
    const cancelled = committedPlacements(state);
    assert.equal(cancelled.length, 4, 'the copy outlives the cancel');
    assert.deepEqual(cancelled[0].config.height, [300, 300], 'which puts the picked placement back');
    assert.deepEqual(cancelled[3].config.height, [900, 900]);
    undoBuild(state);
    assert.equal(committedPlacements(state).length, 3, 'and UNDO is what takes the copy back');
});

test('copy takes the selection onto the clipboard and changes nothing', () => {
    const state = withThree();
    selectPlacements(state, [1, 2]);
    assert.equal(copySelected(state), 2);
    assert.deepEqual(buildClipboard(state).map(placement => placement.type), ['grass', 'sand']);
    assert.deepEqual(committedPlacements(state), [PEAK, MEADOW, SAND], 'nothing moved, so nothing is a step');
    undoBuild(state);
    assert.deepEqual(committedPlacements(state), [PEAK, MEADOW], 'the step back is the last placement committed');
    redoBuild(state);

    clearSelected(state);
    assert.equal(copySelected(state), 0, 'nothing selected copies nothing');
    assert.equal(buildClipboard(state).length, 2, 'and leaves what the clipboard already held');
});

test('paste puts the clipboard down with its middle at the point, and selects what it put down', () => {
    const state = withThree();
    selectPlacements(state, [1, 2]);
    copySelected(state);

    const held = buildClipboard(state);
    const middle = selectionCentre(held);
    const moved = (placement, dx, dz) => ({
        ...placement,
        footprint: { ...placement.footprint, x: placement.footprint.x + dx, z: placement.footprint.z + dz }
    });

    assert.equal(pasteClipboard(state, { x: 0, z: 0 }, { middle, moved }), 2);
    const after = committedPlacements(state);
    assert.equal(after.length, 5);
    assert.deepEqual(selectionCentre(after.slice(3)), { x: 0, z: 0 }, 'the set\'s middle lands on the point');
    assert.deepEqual(
        [after[4].footprint.x - after[3].footprint.x, after[4].footprint.z - after[3].footprint.z],
        [SAND.footprint.x - MEADOW.footprint.x, SAND.footprint.z - MEADOW.footprint.z],
        'and the set keeps its shape');
    assert.deepEqual(selectedIndices(state), [3, 4], 'what was pasted is selected, so it can be carried on at once');
    assert.notEqual(after[3].seed, MEADOW.seed);

    undoBuild(state);
    assert.deepEqual(committedPlacements(state), [PEAK, MEADOW, SAND], 'one paste is one step');
});

test('paste is refused with an empty clipboard, off Select, with an edit in hand and for no point', () => {
    const empty = withThree();
    assert.equal(pasteClipboard(empty, { x: 0, z: 0 }), 0, 'an empty clipboard puts nothing down');

    const state = withThree();
    selectPlacements(state, [1]);
    copySelected(state);
    assert.equal(pasteClipboard(state, null), 0, 'and nowhere is no point');

    // A canvas point is `{ x, z }`, and the pair the file carries a point in is
    // refused rather than read - so a caller that hands one over is told, in
    // place of a paste that lands back where the copy was taken from.
    // Two selected rather than one, because a selection of one stands a draft
    // in for the placement it picked, and a draft in hand is refused a line
    // earlier - which would read as the list being refused when it is not.
    const pair = withThree();
    selectPlacements(pair, [0, 2]);
    copySelected(pair);
    assert.equal(draftPending(pair), false, 'nothing in hand, so the guard being read is the point\'s');
    const was = committedPlacements(pair);
    assert.equal(pasteClipboard(pair, [1200, -400], { middle: selectionCentre(buildClipboard(pair)) }), 0,
        'a point handed over as a list is refused');
    assert.deepEqual(committedPlacements(pair), was, 'and nothing is put down');

    const busy = withThree();
    selectPlacements(busy, [1]);
    copySelected(busy);
    reviseDraft(busy, { config: { band: [10, 20] } });
    assert.equal(pasteClipboard(busy, { x: 0, z: 0 }), 0, 'an edit in hand is settled first');

    const other = withThree();
    selectPlacements(other, [1]);
    copySelected(other);
    chooseBuildTool(other, 'mountain');
    assert.equal(pasteClipboard(other, { x: 0, z: 0 }), 0, 'and the clipboard is Select\'s');
});

test('erase takes every selected placement off the canvas and leaves nothing selected', () => {
    const state = withThree();
    selectPlacements(state, [0, 2]);
    assert.equal(eraseSelected(state), 2);
    assert.deepEqual(committedPlacements(state), [MEADOW]);
    assert.deepEqual(selectedIndices(state), []);
    assert.equal(draftPending(state), false);

    const pick = withThree();
    selectPlacement(pick, 1);
    assert.equal(eraseSelected(pick), 1, 'the pick is the selection, so Delete takes it');
    assert.deepEqual(committedPlacements(pick), [PEAK, SAND]);

    assert.equal(eraseSelected(onCanvas()), 0);
});

test('the selection\'s keys are the ones the canvas answers to, and no others', () => {
    assert.deepEqual(ERASE_SELECTION_KEYS, ['Delete']);
    assert.equal(isEraseSelectionKey('Delete'), true);
    assert.equal(isEraseSelectionKey('Backspace'), false);

    assert.equal(isCopyKey({ code: 'KeyC', ctrlKey: true }), true);
    assert.equal(isCopyKey({ code: 'KeyC', metaKey: true }), true, 'Cmd stands in for Ctrl');
    assert.equal(isCopyKey({ code: 'KeyC' }), false, 'the key alone is a tool shortcut waiting to be bound');
    assert.equal(isCopyKey({ code: 'KeyC', ctrlKey: true, shiftKey: true }), false, 'which opens a browser\'s inspector');
    assert.equal(isCopyKey({ code: 'KeyC', ctrlKey: true, altKey: true }), false);
    assert.equal(isPasteKey({ code: 'KeyV', ctrlKey: true }), true);
    assert.equal(isPasteKey({ code: 'KeyC', ctrlKey: true }), false);
});

/** A build camera as Select's panel needs one, which is the only option `dockContent` insists on. */
function camera() {
    return {
        target: { x: 0, y: 0, z: 0 }, distance: 4000, bearing: 0, pitch: 55,
        nearest: 100, furthest: 20000, size: DEFAULT_SIZE
    };
}
