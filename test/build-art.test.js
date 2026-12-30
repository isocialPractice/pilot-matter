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
 * figure over it, so a mark in the repository has to draw that square itself:
 * inset half a unit on each side of the drawing's own tile, corners rounded by
 * two, and filled `#fff`. A mark drawn without one ships as a dark figure on
 * the column's own navy and reads as a tile that failed to load - which until
 * these assertions only a reading of the rendered pixels in Chromium had ever
 * caught.
 *
 * The square is found by `id="button"`, which every mark in the folder carries
 * across both of the artwork's exporters, rather than by a class name. The
 * fourteen drawn here call it `.tile`; the fourteen copied call it `.cls-2`,
 * `.cls-4`, `.st1` and whatever else the export numbered it, so a class name
 * would hold the first fourteen and leave the rest to a reading of the viewBox,
 * which a tile-less mark passes.
 *
 * And where in the drawing it sits is asked of the rect's *own group* rather
 * than of the whole source, which is what lets all 28 answer it. Every mark in
 * the folder writes `<rect id="button">` as the first child of the group that
 * encloses it - `<g id="sculpt-raise">` for a mark drawn here, `<g
 * id="select-built-area">` for a copied one - while the dark panel the copied
 * marks were cut out of sits in a sibling group entirely, behind the tile and
 * correctly so. A search of the whole source for the first figure element
 * instead, which is what this asked until 12.27.2026, read that panel's border
 * and so could only be asked of the fourteen drawn here.
 */

/**
 * The two drawn here that are not tiles and carry no square: the gear that
 * opens the builder's settings, which sits on the white band across the head of
 * the column and is not a tile - `main.js` and the band's own rule both say so
 * in as many words - and the corner wedge that says a tile is a group, drawn in
 * the corner of the group's own tile. What the two have in common is white
 * already behind them, which is what a square of their own would have put there.
 */
const NOT_A_TILE = ['builder-settings.svg', 'tool-flyout.svg'];

/** The `<rect id="button">` a drawing lays under its figure, or null for none. */
const tileRect = source => source.match(/<rect\b[^>]*\bid="button"[^>]*>/)?.[0] ?? null;

/** The side of the square a drawing is drawn on, read from its own viewBox. */
const viewBoxSide = source => source.match(/viewBox="0 0 ([\d.]+) ([\d.]+)"/)?.[1] ?? null;

/**
 * The `<g ...>` tag the rect is drawn directly inside, with whatever its group
 * drew above it. The nearest open tag before the rect is the enclosing one: a
 * group that opened and closed again before the rect is picked up instead, and
 * everything it painted lands in `above` with no group open over it, so the
 * reading guards itself.
 */
function enclosingGroup(source, rect) {
    const before = source.slice(0, source.indexOf(rect));
    const open = [...before.matchAll(/<g\b[^>]*>/g)].pop();
    return open ? { tag: open[0], above: before.slice(open.index + open[0].length) } : null;
}

/**
 * The outermost `<g ...>` still open where the rect is drawn: the foot of the
 * rect's own ancestry, found by walking the opens and the closes before it.
 * Every group the drawing opened earlier than this one it has closed again, by
 * definition - one still open would be this one instead - which is what lets
 * the reading below ask only how deep a thing is rather than which group it is
 * in.
 */
function outermostGroup(source, rect) {
    const before = source.slice(0, source.indexOf(rect));
    const open = [];
    for (const tag of before.matchAll(/<g\b[^>]*>|<\/g\s*>/g)) {
        if (tag[0].startsWith('</')) open.pop();
        else open.push(tag);
    }
    return open[0] ?? null;
}

/**
 * The elements a drawing may write without painting anything where it stands,
 * each skipped to its own close tag so that its children go with it: the
 * definitions a figure refers to by id, and the parts that only describe the
 * drawing. A `<path>` inside a `<clipPath>`, a `<stop>` inside a
 * `<linearGradient>` and an `<rdf:RDF>` inside `<metadata>` all paint nothing
 * where they are written, and none of them is named here.
 *
 * Read as a *subtree* and not as a list of names, because the names are what
 * kept going stale. 1.73.2 named the figure elements and missed `<line>` and
 * `<polyline>`, which `snow.svg` draws its flake with. 1.73.4 turned that round
 * and named seven things that paint nothing - still a list, and SVG has about
 * twenty, so a re-export carrying a `<clipPath>` or a `<linearGradient>` where
 * the exporters already write one was read as paint. What is closed by the
 * format is the *shape* rather than any set of names: a definition paints where
 * something points at it, never where it is written, and it carries its
 * children with it.
 */
const PAINTS_NOTHING_WHOLE = [
    'defs', 'clipPath', 'mask', 'pattern', 'marker', 'symbol', 'filter',
    'linearGradient', 'radialGradient',
    'title', 'desc', 'metadata', 'style', 'script'
];

/**
 * The one element skipped without its children, because its children are the
 * drawing: the document itself.
 */
const PAINTS_NOTHING_LEAF = ['svg'];

/**
 * Where the subtree of the `<name>` opened at `from` ends: past its own close
 * tag, found by counting that name's opens and closes rather than by taking the
 * first close in the slice. A container nested inside one of its own name -
 * a `<pattern>` inside a `<pattern>`, which SVG allows wherever a definition
 * may be written - closes first, and stopping the skip there hands the outer
 * container's remaining children back to the walk, which reads them as paint.
 * Measured at `<rect> at 415` on `sculpt-raise.svg` before this counted the
 * nesting. `slice.length` where it never closes, which is the limit `paints`
 * states.
 *
 * The name is one of the literals above and never anything read off a drawing,
 * so it reaches `RegExp` with nothing in it to escape.
 */
function subtreeEnd(slice, name, from) {
    const tags = new RegExp(`<(/?)${name}\\b[^>]*?(/?)>`, 'g');
    tags.lastIndex = from;
    let open = 0;
    for (let tag = tags.exec(slice); tag; tag = tags.exec(slice)) {
        const [whole, closing, selfClosing] = tag;
        if (closing) {
            if (--open === 0) return tag.index + whole.length;
        } else if (!selfClosing) open++;
    }
    return slice.length;
}

/**
 * Everything `slice` paints, named by element and by the character it starts
 * at. `<g>` opens and closes are structure rather than paint, and `outside`
 * says which depth is being asked about: true counts only what paints with no
 * group open, which is what a closed decorative group before the tile's
 * ancestry is allowed to do, and false counts every depth, which is what the
 * tile's own ancestry and the rect's own group are held to.
 *
 * One walk answers all three of `assertTheTile`'s orderings, so they cannot
 * disagree about what paints - which is the defect this replaced, the ancestry
 * half having honoured no paints-nothing set at all.
 *
 * The limit, stated rather than left to be found: a paints-nothing container
 * that opens in `slice` and does not close in it takes the rest of the slice
 * with it, so a figure written after an unclosed `<defs>` would go unreported.
 * That is malformed markup neither exporter writes, and reporting it as paint
 * would be the wrong message for it, but it is a hole and not a guarantee. It
 * is the only one: a container nested inside its own name, and a close tag
 * written with a space before its `>`, are both `subtreeEnd`'s to answer.
 */
function paints(slice, { outside }) {
    const painted = [];
    let depth = 0;
    let skipTo = 0;
    for (const tag of slice.matchAll(/<(\/?)([a-zA-Z][\w:.-]*)\b[^>]*?(\/?)>/g)) {
        if (tag.index < skipTo) continue;
        const [, closing, name, selfClosing] = tag;
        if (name === 'g') { depth += closing ? -1 : 1; continue; }
        if (closing) continue;
        if (PAINTS_NOTHING_WHOLE.includes(name)) {
            if (!selfClosing) skipTo = subtreeEnd(slice, name, tag.index);
            continue;
        }
        if (PAINTS_NOTHING_LEAF.includes(name) || (outside && depth > 0)) continue;
        painted.push(`<${name}> at ${tag.index}`);
    }
    return painted;
}

/** That side less the half unit inset on each side, which is the tile's own. */
const insetSide = side => (Math.round((Number(side) - 1) * 100) / 100).toString();

/** What a drawing's own stylesheet fills a class with, or null where it names none. */
function classFill(source, name) {
    const style = source.match(/<style[^>]*>([\s\S]*?)<\/style>/)?.[1] ?? '';
    let fill = null;
    for (const [, selectors, body] of style.matchAll(/([^{}]+)\{([^}]*)\}/g)) {
        if (!selectors.split(',').some(selector => selector.trim() === `.${name}`)) continue;
        const named = body.match(/(?:^|[;{\s])fill\s*:\s*([^;}]+)/);
        if (named) fill = named[1].trim();
    }
    return fill;
}

/**
 * Hold a mark's tile to the artwork's white square: drawn where the artwork
 * draws it, sized to the drawing's own viewBox, filled white by the drawing's
 * own stylesheet, and drawn before anything the figure is made of, so the
 * figure paints over it rather than under it.
 *
 * SVG paints in document order, so the blank tile is reached from three
 * directions, and four of the assertions below hold them:
 *
 * 1. **The figure is written before the tile, inside the tile's own group.**
 *    It lands in `enclosingGroup`'s `above`, which the "paints above its tile"
 *    assertion reads.
 * 2. **The tile is its group's last child**, with nothing left to paint over
 *    it. Nothing sits above it and nothing sits over it, so the only thing that
 *    says so is the `</g>` straight after the rect, which the "last thing its
 *    group draws" assertion reads.
 * 3. **The figure is lifted clear of the tile's groups and written ahead of
 *    them.** Both readings above pass untouched - the group above the rect is
 *    still empty, and the group still paints over it - while the figure paints
 *    first and the square covers it. The last two assertions hold this one, and
 *    between them they say: everything the drawing paints before the rect sits
 *    inside a group it has closed again by the time the rect's outermost group
 *    opens. Nothing painting outside a group before that tag, and nothing
 *    painting at any depth between that tag and the rect.
 *
 * All three ask one question - what does this stretch of the drawing paint? -
 * and all three ask it of `paints`, so there is one answer rather than three.
 * What paints is everything the format does not define as a definition or a
 * description, read as a subtree: that is what `PAINTS_NOTHING_WHOLE` says, and
 * the element names in it are the containers, never a census of what a figure
 * can be made of. A reading built the other way round - the elements that
 * paint, or the handful that do not - is the one that went stale three releases
 * running, and no wording in this file should be taken as promising it cannot.
 *
 * A *closed* group's painting before that tag is correct art rather than a
 * defect, which is why the third reading allows it: the eleven copied marks on
 * the 31.13 exporter open with the dark panel they were cut out of, drawn in a
 * `<g id="Panel">` that closes before `<g id="buttons">` opens, and it belongs
 * behind the tile. A figure that has been *moved* has no group of its own, or
 * sits in one still open at the rect, and that is what the two tell apart.
 *
 * Returns the rect.
 */
function assertTheTile(path, source = read(path)) {
    const rect = tileRect(source);
    assert.ok(rect, `${path} draws no <rect id="button">, so it is a dark figure on the column's navy`);
    assert.match(rect, /\bx="\.5"/, `${path}'s tile is inset half a unit from the left`);
    assert.match(rect, /\by="\.5"/, `${path}'s tile is inset half a unit from the top`);
    assert.match(rect, /\brx="2"/, `${path}'s tile has the artwork's rounded corners`);
    assert.match(rect, /\bry="2"/, `${path}'s tile has them the other way too`);
    const viewBox = viewBoxSide(source);
    assert.ok(viewBox, `${path} has no "0 0 W H" viewBox to measure its tile against`);
    const side = insetSide(viewBox);
    // `(?<![-\w])` and not `\b`, which sits between the `-` and the `w` of a
    // `stroke-width` and would read its figure as the tile's own width.
    const [, across] = rect.match(/(?<![-\w])width="([\d.]+)"/) ?? [];
    const [, down] = rect.match(/\bheight="([\d.]+)"/) ?? [];
    assert.equal(across, side, `${path}'s tile fills its drawing across, leaving no navy gutter`);
    assert.equal(down, side, `${path}'s tile fills its drawing down`);
    const name = rect.match(/\bclass="([^"]+)"/)?.[1] ?? null;
    assert.ok(name, `${path}'s tile carries the class the drawing fills it by`);
    assert.equal(classFill(source, name), '#fff', `${path}'s tile is filled white, by .${name}`);
    const group = enclosingGroup(source, rect);
    assert.ok(group, `${path}'s tile is drawn in no group, so nothing in the drawing sits over it`);
    const above = paints(group.above, { outside: false });
    assert.equal(above.length, 0,
        `${path} paints ${above.join(', ')} above its tile in ${group.tag}, so the white square covers the figure it sits under`);
    const over = source.slice(source.indexOf(rect) + rect.length).trimStart();
    assert.ok(!over.startsWith('</g>'),
        `${path}'s tile is the last thing its group draws, so the tile ships blank`);
    const outer = outermostGroup(source, rect);
    assert.ok(outer, `${path}'s tile is drawn in no group that is still open where it sits`);
    const outside = paints(source.slice(0, outer.index), { outside: true });
    assert.equal(outside.length, 0,
        `${path} paints ${outside.join(', ')} outside any group before ${outer[0]} opens, so the white square covers it`);
    const ancestry = paints(source.slice(outer.index + outer[0].length, source.indexOf(rect)), { outside: false });
    assert.equal(ancestry.length, 0,
        `${path} paints ${ancestry.join(', ')} inside the tile's own groups before the tile, so the white square covers it`);
    return rect;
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
        'sculpt-hydraulic.svg', 'sculpt-dunes.svg', 'sculpt-hills.svg', 'sculpt-plateau.svg',
        'sculpt-coastline.svg', 'sculpt-copy.svg',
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
        assertTheTile(path);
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
        assertTheTile(sculptToolArt(id));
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
 *
 * And every one of them draws the artwork's white square on it, first in its
 * own group. The viewBox alone is the check a mark without that square passes,
 * which is the reason these assertions exist, so a copied mark is held to the
 * square here exactly as a mark drawn here is held to it above, and to the same
 * reading of where in the drawing it sits - the whole palette, both exporters,
 * one rect found by the `id="button"` they share.
 */
test('every tool mark is drawn on the art\'s own square tile', () => {
    for (const tool of BUILD_TOOLS.filter(each => !each.bar)) {
        const path = toolMark(tool.id);
        const source = read(path);
        const [, across, down] = source.match(/viewBox="0 0 ([\d.]+) ([\d.]+)"/) ?? [];
        assert.equal(across, down, `${tool.id} is square`);
        assert.ok(['31.13', '31.1'].includes(across), `${tool.id} is on the art's tile, not ${across}`);
        assertTheTile(path, source);
    }
});

test('a tool is named in a sentence\'s case', () => {
    assert.equal(toolName('select'), 'Select');
    assert.equal(toolName('accept'), 'Accept and exit');
    assert.equal(toolName('hammer'), '');
});
