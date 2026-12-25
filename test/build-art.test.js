/**
 * Builder art in the repository - the marks, the folded palette and the
 * thumbnails the builder ships, copied into `assets/builder/` and read from
 * nowhere else.
 *
 * The art is drawn in the designer's own source folder, which this checkout
 * reaches through a local link that resolves on one machine. Through that link
 * every file is present on this disk, so a check that only asked the disk would
 * pass here and fail in CI, where the site is built - the failure these exist
 * to catch. So "in the repository" is asked of git: tracked, not merely there.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { BUILD_TOOLS, BUILDER_ART, toolMark, toolName, isBuildTool } from '../js/build-tools.js';
import { cardThumbnail } from '../js/build-picker.js';
import { BUILDER_ENVIRONMENTS } from '../js/environment/presets.js';
import { PALETTE_FOLD_MARK, BUILDER_SETTINGS_MARK } from '../js/build-palette.js';
import { BUILDER_ASSETS, BUILDER_DRAWN, TARGET } from '../tools/sync-builder-assets.mjs';
import { LASSO_ART } from '../js/lasso.js';
import { EXTRUDE_ART } from '../js/extrude.js';
import { sculptToolArt, TOOL_FLYOUT_MARK } from '../js/sculpt.js';
import { BUILT_SCULPT_TOOLS } from '../js/environment/sculpt.js';

const ROOT = fileURLToPath(new URL('../', import.meta.url));
const read = path => readFileSync(join(ROOT, path), 'utf8');

/** Every file git tracks under the builder's art folder. */
const tracked = new Set(
    execFileSync('git', ['ls-files', '--', BUILDER_ART], { cwd: ROOT, encoding: 'utf8' })
        .split('\n').map(line => line.trim()).filter(Boolean)
);

/** Every script the page runs, under `js/`. */
function scripts(dir = 'js') {
    return readdirSync(join(ROOT, dir), { withFileTypes: true }).flatMap(entry => {
        const path = `${dir}/${entry.name}`;
        if (entry.isDirectory()) return scripts(path);
        return entry.name.endsWith('.js') ? [path] : [];
    });
}

// --- The white tile under a mark -----------------------------------------------------

/**
 * The artwork draws every palette tile as a white rounded square and the
 * figure over it, so a mark drawn in the repository has to draw that square
 * itself: inset half a unit on each side of the 31.13 tile, corners rounded by
 * two, filled `#fff` and stroked in the palette's blue. A mark drawn without
 * one ships as a dark figure on the column's own navy and reads as a tile that
 * failed to load - which until these assertions only a reading of the rendered
 * pixels in Chromium had ever caught.
 */
const TILE_ATTRIBUTES = [/\bx="\.5"/, /\by="\.5"/, /\bwidth="30\.13"/, /\bheight="30\.13"/, /\brx="2"/];

/**
 * The two drawn here that are not tiles and carry no square: the gear that
 * opens the builder's settings, which sits on the white band across the head of
 * the column and is not a tile - `main.js` and the band's own rule both say so
 * in as many words - and the corner wedge that says a tile is a group, drawn in
 * the corner of the group's own tile. What the two have in common is white
 * already behind them, which is what a square of their own would have put there.
 */
const NOT_A_TILE = ['builder-settings.svg', 'tool-flyout.svg'];

/** The `<rect class="tile">` a drawing lays under its figure, or null for none. */
const tileRect = source => source.match(/<rect\b[^>]*\bclass="tile"[^>]*>/)?.[0] ?? null;

/** What a drawing's own stylesheet fills `.tile` with, or null where it names none. */
const tileFill = source => source.match(/\.tile\s*\{[^}]*?\bfill:\s*([^;}]+)/)?.[1]?.trim() ?? null;

/** Hold a mark to the palette's white tile, drawn under its figure. */
function assertDrawsTheTile(path) {
    const source = read(path);
    const rect = tileRect(source);
    assert.ok(rect, `${path} draws no <rect class="tile">, so it is a dark figure on the column's navy`);
    for (const attribute of TILE_ATTRIBUTES) {
        assert.match(rect, attribute, `${path}'s tile is the artwork's own square: ${attribute.source}`);
    }
    assert.equal(tileFill(source), '#fff', `${path}'s .tile is filled white`);
}

// --- In the repository -----------------------------------------------------------

test('the art is read from one tracked folder beside the scripts', () => {
    assert.equal(BUILDER_ART, 'assets/builder');
    assert.equal(TARGET, BUILDER_ART, 'which is where the copy step writes');
    assert.ok(tracked.size > 0, 'and git tracks what is in it');
});

test('every tool has its mark in the repository, named for the tool', () => {
    for (const tool of BUILD_TOOLS.filter(each => !each.bar)) {
        assert.equal(toolMark(tool.id), `assets/builder/${tool.id}.svg`);
        assert.ok(tracked.has(toolMark(tool.id)), `${tool.id}: tracked, so a tool joining the palette brings no art with it`);
    }
    assert.equal(toolMark('hammer'), null);
    assert.equal(isBuildTool('hammer'), false);
});

test('every canvas has its thumbnail in the repository, named for the canvas', () => {
    for (const environment of BUILDER_ENVIRONMENTS) {
        assert.equal(cardThumbnail(environment.id), `assets/builder/thumb-${environment.id}.png`);
        assert.ok(tracked.has(cardThumbnail(environment.id)), `${environment.id}: tracked`);
    }
    assert.equal(cardThumbnail('nowhere'), null);
    assert.ok(tracked.has(PALETTE_FOLD_MARK), 'and the folded palette\'s tab is too');
});

/**
 * The check that catches a renamed export before a card draws empty: every
 * file the page names, and every file the code names, is one git tracks.
 */
test('every file the page names under the art folder is tracked', () => {
    const named = new Set(read('index.html').match(/assets\/builder\/[\w.-]+/g) ?? []);
    assert.ok(named.size >= BUILDER_ENVIRONMENTS.length, 'the picker\'s thumbnails are named in the page');
    for (const path of named) assert.ok(tracked.has(path), `${path} is named by index.html and not tracked`);
});

test('the copy step\'s list and the repository agree', () => {
    const targets = Object.keys(BUILDER_ASSETS).map(name => `${TARGET}/${name}`);
    const drawnHere = BUILDER_DRAWN.map(name => `${TARGET}/${name}`);
    for (const path of targets) assert.ok(tracked.has(path), `${path} is on the list and not tracked`);
    // A tile's mark is either copied from the artwork or drawn here because the
    // artwork has none, and never both: Sculpt is the second kind, since the
    // art draws no tile for it.
    for (const tool of BUILD_TOOLS.filter(each => !each.bar)) {
        const mark = toolMark(tool.id);
        assert.ok(targets.includes(mark) || drawnHere.includes(mark), `${tool.id}'s mark is copied or drawn here`);
        assert.ok(!(targets.includes(mark) && drawnHere.includes(mark)), `${tool.id}'s mark is not both`);
    }
    for (const environment of BUILDER_ENVIRONMENTS) {
        assert.ok(targets.includes(cardThumbnail(environment.id)), `${environment.id}'s thumbnail is on the list`);
    }
    assert.ok(targets.includes(PALETTE_FOLD_MARK));
    assert.ok(targets.includes(LASSO_ART), 'and the panel the lasso cuts its tools\' icons from');
    assert.ok(tracked.has(LASSO_ART));
    assert.ok(targets.includes(EXTRUDE_ART), 'and the one Extrude cuts its shapes\' icons from');
    assert.ok(tracked.has(EXTRUDE_ART));
    // And the other way: nothing is shipped from the folder that a copy would
    // not bring up to date, but for the marks drawn here because the art has
    // none - which the copy leaves where they are.
    const drawn = BUILDER_DRAWN.map(name => `${TARGET}/${name}`);
    for (const path of tracked) {
        if (path.startsWith(`${TARGET}/`)) {
            assert.ok(targets.includes(path) || drawn.includes(path), `${path} is tracked and neither copied nor drawn here`);
        }
    }
    assert.equal(new Set(Object.values(BUILDER_ASSETS)).size, targets.length, 'and no source is copied twice');
});

test('a mark drawn here rather than copied is tracked, named by the code, and never on the copy\'s list', () => {
    assert.deepEqual(BUILDER_DRAWN, [
        'builder-settings.svg', 'sculpt.svg',
        'sculpt-raise.svg', 'sculpt-smooth.svg', 'sculpt-flatten.svg', 'sculpt-terrace.svg',
        'sculpt-pinch.svg', 'sculpt-smudge.svg', 'sculpt-dig.svg', 'sculpt-noise.svg', 'sculpt-thermal.svg',
        'sculpt-dunes.svg', 'sculpt-hills.svg', 'sculpt-plateau.svg', 'sculpt-coastline.svg',
        'tool-flyout.svg'
    ]);
    for (const name of BUILDER_DRAWN) {
        assert.ok(tracked.has(`${TARGET}/${name}`), `${name} is tracked`);
        assert.ok(!(name in BUILDER_ASSETS), `${name} is not on the list a sync would copy over it`);
    }
    assert.equal(BUILDER_SETTINGS_MARK, `${TARGET}/builder-settings.svg`, 'the gear is the one drawn here');
    assert.match(read(BUILDER_SETTINGS_MARK), /viewBox="0 0 31\.13 31\.13"/, 'on the square the tool marks are drawn on');
});

/**
 * And every one of them that *is* a tile draws the artwork's white square under
 * its figure, the two that are figures rather than tiles aside. Keyed to
 * `BUILDER_DRAWN` rather than to a list of its own, so the next mark drawn here
 * is held to the square in the commit that adds it, without the reading of
 * rendered pixels that is the only thing to have caught a missing one so far.
 */
test('a mark drawn here draws the palette\'s white tile under its figure', () => {
    for (const name of BUILDER_DRAWN) {
        const path = `${TARGET}/${name}`;
        if (NOT_A_TILE.includes(name)) {
            assert.equal(tileRect(read(path)), null, `${name} is a figure over white rather than a tile of its own`);
            continue;
        }
        assertDrawsTheTile(path);
    }
    // The group's own tile is the one that is not named for a built tool.
    assert.ok(BUILDER_DRAWN.includes('sculpt.svg'), 'the sculpt tile among them');
    for (const name of NOT_A_TILE) assert.ok(BUILDER_DRAWN.includes(name), `${name} among them`);
});

/**
 * The sculpt group's own art: the tile, a mark for every nested tool that is
 * built, and the corner wedge that says the tile is a group. Only the built
 * ones, which is the palette's own rule one level down - a tile that does
 * nothing is a row that does nothing with a picture on it - so a tool joining
 * `BUILT_SCULPT_TOOLS` brings its mark in the same commit.
 */
test('every built sculpt tool has its own mark in the repository, named for the tool', () => {
    for (const id of BUILT_SCULPT_TOOLS) {
        assert.equal(sculptToolArt(id), `${TARGET}/sculpt-${id}.svg`);
        assert.ok(tracked.has(sculptToolArt(id)), `${id}: tracked`);
        const [, across, down] = read(sculptToolArt(id)).match(/viewBox="0 0 ([\d.]+) ([\d.]+)"/) ?? [];
        assert.equal(across, down, `${id} is square`);
        assert.ok(['31.13', '31.1'].includes(across), `${id} is on the art's tile, not ${across}`);
        assertDrawsTheTile(sculptToolArt(id));
    }
    assert.equal(sculptToolArt('hammer'), null);
    assert.ok(tracked.has(TOOL_FLYOUT_MARK), 'and the corner that says a tile is a group');
});

// --- Nothing behind it ---------------------------------------------------------------

/**
 * The source folder resolves through the local link on one machine, so a page
 * or a script that named it would work here and be a broken image on the
 * site. Nothing that ships may.
 */
test('nothing that ships names the source folder the art is copied from', () => {
    const behind = /\.support\b|support\/thumbnail/;
    assert.doesNotMatch(read('index.html'), behind, 'index.html');
    for (const path of scripts()) assert.doesNotMatch(read(path), behind, path);
    for (const path of tracked) {
        if (path.endsWith('.svg')) assert.doesNotMatch(read(path), behind, path);
    }
});

test('a shipped drawing links nothing outside itself', () => {
    for (const path of tracked) {
        if (!path.endsWith('.svg')) continue;
        const source = read(path);
        assert.match(source, /^<\?xml[^>]*\?>\s*<svg[^>]*viewBox="[^"]+"/, `${path} is a drawing with a viewBox`);
        for (const [, link] of source.matchAll(/(?:xlink:)?href="([^"]*)"/g)) {
            assert.ok(link.startsWith('#'), `${path} links ${link}, which a copy cannot follow`);
        }
        for (const [, link] of source.matchAll(/url\(([^)]*)\)/g)) {
            assert.ok(link.replace(/['"]/g, '').startsWith('#'), `${path} reaches ${link}`);
        }
    }
});

/**
 * The art has been exported two ways: on a tile 31.13 across, and - the
 * palette's later marks, and the way out exported again with them - on one
 * 31.1 across. Either is the same square tile, drawn the same size by the page.
 */
test('every tool mark is drawn on the art\'s own square tile', () => {
    for (const tool of BUILD_TOOLS.filter(each => !each.bar)) {
        const [, across, down] = read(toolMark(tool.id)).match(/viewBox="0 0 ([\d.]+) ([\d.]+)"/) ?? [];
        assert.equal(across, down, `${tool.id} is square`);
        assert.ok(['31.13', '31.1'].includes(across), `${tool.id} is on the art's tile, not ${across}`);
    }
});

test('a tool is named in a sentence\'s case', () => {
    assert.equal(toolName('select'), 'Select');
    assert.equal(toolName('accept'), 'Accept and exit');
    assert.equal(toolName('hammer'), '');
});
