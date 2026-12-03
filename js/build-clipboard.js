/**
 * The builder's clipboard - what a copy of a placement is, and where a paste
 * of several lands.
 *
 * A placement is JSON-shaped data in the canvas's frame, so a copy of one is a
 * structured clone and two things that have to be worked out rather than
 * cloned:
 *
 * - **A stream of its own.** Every placement a canvas drops is handed a seed,
 *   and a generator reads its peaks, its clumps and its wander out of that
 *   seed. Two placements sharing one are not two of a thing; they are the same
 *   thing drawn twice, and a mountain copied beside its original would be the
 *   same peak to the metre. So a copy takes the next seed the canvas has to
 *   give, exactly as a click would have handed it one.
 * - **A name of its own.** The outliner lists a placement by its own name
 *   where it has one, so two rows reading `North Peak` are two rows nothing on
 *   either tells apart. A copy's name is numbered past the highest number
 *   already taken on that name, which is the convention a file manager, a
 *   layer panel and an engine's outliner all use.
 *
 * A placement never named keeps no name: the outliner numbers the rows of a
 * type it lists more than once by itself, so writing a name onto a copy would
 * be writing a name the pilot never typed.
 *
 * Pure module with no DOM or Three.js dependency, so what a copy is can be
 * unit tested in Node.
 */

import { placementName, cleanPlacementName, PLACEMENT_NAME_LIMIT } from './outliner.js';

/**
 * A name's stem and the number already on it: `North Peak 2` is `North Peak`
 * numbered 2, and `North Peak` is the same stem numbered 1 - a name with no
 * number is the first of its name whether or not a second exists yet.
 *
 * The number has to be at the end and behind a space, so `Runway 27` keeps its
 * bearing: `Runway 27` copied is `Runway 27 2` rather than `Runway 28`. That
 * is deliberately the duller answer. A name ending in a figure is as likely to
 * be a designation as a count, and renaming a pilot's `Runway 27` to a runway
 * that does not exist is a worse error than a name that reads a little
 * awkwardly.
 */
export function namePart(name) {
    const clean = cleanPlacementName(name);
    const match = /^(.*\S)\s+(\d+)$/.exec(clean);
    if (match == null) return { stem: clean, number: 1 };
    return { stem: match[1], number: Number(match[2]) };
}

/**
 * The name a copy of `name` is given, past every name in `taken`: the stem of
 * the name copied, numbered one past the highest number any name on that stem
 * already carries.
 *
 * `''` for a placement with no name of its own, which is left unnamed.
 *
 * The number is read off every name on the stem rather than counted, so a
 * second copy made after the first was renamed does not take the name back,
 * and a copy of a copy carries on the series rather than restarting it. A name
 * that would be longer than a name may be keeps the number and loses the end
 * of the stem - a numbered name that cannot be told from its neighbour is
 * worse than a shortened one.
 *
 * **The name being copied counts as taken whether or not `taken` lists it.**
 * It is on the canvas - it is what is being copied - so a copy of `North Peak`
 * is `North Peak 2` even asked on its own, rather than a `North Peak 1`
 * standing beside the thing it was copied from.
 */
export function copiedName(name, taken = []) {
    const { stem, number } = namePart(name);
    if (stem === '') return '';

    let highest = number;
    for (const other of taken) {
        const part = namePart(other);
        if (part.stem === stem) highest = Math.max(highest, part.number);
    }

    const next = String(highest + 1);
    const room = PLACEMENT_NAME_LIMIT - next.length - 1;
    return cleanPlacementName(`${stem.slice(0, Math.max(room, 0)).trim()} ${next}`);
}

/**
 * A copy of one placement: a clone of it with `seed` for its stream and its
 * name numbered past the names in `taken`.
 *
 * A `seed` of null leaves the copy's seed as it was, which is right for a
 * placement that has none - nothing is drawn from a stream it never had.
 */
export function copiedPlacement(placement, { seed = null, taken = [] } = {}) {
    const copy = structuredClone(placement);
    if (seed != null && copy.seed != null) copy.seed = seed;

    const name = copiedName(placementName(placement), taken);
    if (name === '') delete copy.name;
    else copy.name = name;
    return copy;
}

/**
 * Copies of several placements: each cloned, each handed the next seed from
 * `seeds`, and each named past the names already taken *and* past the names
 * the copies before it have just taken - so copying two placements both named
 * `House` gives `House 2` and `House 3` rather than two called `House 2`.
 *
 * `seeds(n)` is the seed for the `n`th copy, counting from 0.
 */
export function copiedPlacements(placements = [], { seeds = () => null, taken = [] } = {}) {
    const names = [...taken];
    return (placements ?? []).map((placement, at) => {
        const copy = copiedPlacement(placement, { seed: seeds(at), taken: names });
        if (copy.name) names.push(copy.name);
        return copy;
    });
}

/** Every name the placements on a canvas have taken, the unnamed ones left out. */
export function takenNames(placements = []) {
    return (placements ?? []).map(placementName).filter(name => name !== '');
}
