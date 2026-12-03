/**
 * A world's own conditions - the hour it is flown at, whether its day turns,
 * its weather, its fog and its sea level.
 *
 * Until now these came from the pilot's settings alone, which is right for a
 * generated world and wrong for a built one: a world laid out as a dawn
 * approach through fog is that approach, and a pilot who flies it at noon in
 * clear air is not flying what was built. So a world may name any of them, and
 * what it names outranks the setting for as long as that world is flown. What
 * it leaves unnamed is the pilot's, exactly as before.
 *
 * **Each one is named or not, on its own.** A world that wants a storm and no
 * opinion about the hour says so, which is why every condition is a pair: a
 * switch saying whether the world sets it, and the value it sets. That is the
 * same shape `gated` gives a span - the switch above the value it turns on -
 * and it is the only shape that can say "leave this alone", because every
 * value a condition can take is a value somebody might mean.
 *
 * The alternative, one switch over the whole section, was rejected for exactly
 * that: a world setting the weather would then be setting the fog too, at
 * whatever the row happened to read.
 *
 * Pure module with no DOM or Three.js dependency: the ranges, the reading and
 * the clamping are all testable in Node, and applying a condition to a sky, a
 * weather layer or a field of ground is the page's job.
 */

import { scalar, choice, toggle } from './environment/elements.js';
import { CYCLE_LENGTH, CYCLE_START, wrapPhase, clockAt } from './day-night.js';
import { PRECIPITATION_IDS, DEFAULT_PRECIPITATION, isPrecipitationId } from './weather-math.js';

/** How many hours a day is, which the hour a world is flown at is read in. */
export const DAY_HOURS = 24;

/** The hour a flight opens at where nothing names one, read off the day's own start. */
export const DEFAULT_HOUR = Number((CYCLE_START * DAY_HOURS).toFixed(2));

/** The fog the world is flown in where nothing names any: the settings' own middle setting. */
export const DEFAULT_FOG = 1;

/** How thin and how thick the fog may be, which is the span the settings' five positions cover. */
export const FOG_RANGE = Object.freeze({ low: 0.25, high: 2 });

/** How high the sea may rest, which is the span the water element's own level covers. */
export const SEA_RANGE = Object.freeze({ low: 0, high: 600 });

/** The sea's level where nothing names one, which leaves every canvas's own water where its preset put it. */
export const DEFAULT_SEA = 4;

/**
 * The five conditions, in the order the panel draws them, each as the name of
 * its switch and the name of its value.
 *
 * One list, read by the ranges below, by the file, by the schema's test and by
 * the settings rows a condition holds - so a condition added later is a line
 * here rather than five edits that have to agree.
 */
export const WORLD_CONDITIONS = Object.freeze([
    Object.freeze({ name: 'hour',     set: 'setHour'     }),
    Object.freeze({ name: 'dayTurns', set: 'setDayTurns' }),
    Object.freeze({ name: 'weather',  set: 'setWeather'  }),
    Object.freeze({ name: 'fog',      set: 'setFog'      }),
    Object.freeze({ name: 'seaLevel', set: 'setSeaLevel' })
]);

/** The names a world's conditions are carried under, which is what a file may hold. */
export const CONDITION_NAMES = Object.freeze(WORLD_CONDITIONS.map(condition => condition.name));

/**
 * The rows the WORLD section of the SAVE / LOAD dock draws, in the artwork's
 * reading order: each condition's switch, then the value it turns on, gated
 * shut behind it so a value the world is not setting is drawn disabled rather
 * than drawn as though it were in force.
 *
 * `hour` is in hours rather than in the phase the day runs on, because an hour
 * is what a pilot means: 06.50 is a dawn approach and 0.27 is nothing anybody
 * can picture. `dayTurns` is a switch of its own and defaults on, which is what
 * every world has always done.
 */
export const WORLD_CONDITION_RANGES = Object.freeze({
    setHour:     toggle(false),
    hour:        scalar(0, DAY_HOURS, DEFAULT_HOUR, { when: { setHour: true } }),
    setDayTurns: toggle(false),
    dayTurns:    toggle(true, { when: { setDayTurns: true } }),
    setWeather:  toggle(false),
    weather:     choice(PRECIPITATION_IDS, DEFAULT_PRECIPITATION, { when: { setWeather: true } }),
    setFog:      toggle(false),
    fog:         scalar(FOG_RANGE.low, FOG_RANGE.high, DEFAULT_FOG, { when: { setFog: true } }),
    setSeaLevel: toggle(false),
    seaLevel:    scalar(SEA_RANGE.low, SEA_RANGE.high, DEFAULT_SEA, { when: { setSeaLevel: true } })
});

const clamp = (value, low, high) => Math.min(Math.max(value, low), high);

/**
 * The conditions a world names, held to what each may be: `{ hour, dayTurns,
 * weather, fog, seaLevel }`, with every condition the world does not name left
 * out entirely.
 *
 * Left out rather than written null, so the one reading of "the world says
 * nothing about this" is a missing field - which is the reading a file, a
 * session and a flight all make, and the reading a world built before the
 * conditions existed makes for free.
 *
 * A value that is not one the condition can take is dropped along with its
 * switch: a `weather` of `drizzle` is not a condition held to the nearest, it
 * is a condition nobody set.
 */
export function cleanWorldConditions(conditions) {
    if (conditions == null || typeof conditions !== 'object' || Array.isArray(conditions)) return {};

    const clean = {};
    if (Number.isFinite(conditions.hour)) {
        clean.hour = Number(clamp(Number(conditions.hour), 0, DAY_HOURS).toFixed(2)) % DAY_HOURS;
    }
    if (typeof conditions.dayTurns === 'boolean') clean.dayTurns = conditions.dayTurns;
    if (isPrecipitationId(conditions.weather)) clean.weather = conditions.weather;
    if (Number.isFinite(conditions.fog)) {
        clean.fog = Number(clamp(Number(conditions.fog), FOG_RANGE.low, FOG_RANGE.high).toFixed(2));
    }
    if (Number.isFinite(conditions.seaLevel)) {
        clean.seaLevel = Math.round(clamp(Number(conditions.seaLevel), SEA_RANGE.low, SEA_RANGE.high));
    }
    return clean;
}

/** True for a world naming no condition at all, which is every world built before they existed. */
export function noConditions(conditions) {
    return Object.keys(cleanWorldConditions(conditions)).length === 0;
}

/**
 * The conditions as the dock's rows hold them: every switch and every value
 * present, each switch on for a condition the world names and each value the
 * one it names or the row's own default.
 *
 * The value of a condition the world does not name is still the default rather
 * than nothing, because a disabled row has to read something - and turning its
 * switch on then sets the condition to what the row was already showing, which
 * is the one answer that is not a surprise.
 */
export function conditionRowValues(conditions) {
    const named = cleanWorldConditions(conditions);
    const values = {};
    for (const { name, set } of WORLD_CONDITIONS) {
        values[set] = Object.hasOwn(named, name);
        values[name] = Object.hasOwn(named, name) ? named[name] : WORLD_CONDITION_RANGES[name].default;
    }
    return values;
}

/**
 * The conditions a set of the dock's row values names: every condition whose
 * switch is on, at the value its row holds.
 *
 * It is the other half of `conditionRowValues` - the rows read back as the
 * world's conditions - so a switch turned off takes its condition out of the
 * world while the row keeps the figure it was showing.
 */
export function conditionsFromRows(values) {
    const conditions = {};
    for (const { name, set } of WORLD_CONDITIONS) {
        if (values?.[set] === true) conditions[name] = values[name];
    }
    return cleanWorldConditions(conditions);
}

/** The clock a world's hour reads as, `HH:MM`, for a panel or a note. */
export function conditionClock(hour) {
    return clockAt((Number(hour) || 0) / DAY_HOURS);
}

/**
 * The day a world is flown on: `{ length, phase }`, as `createDayNight` and
 * the sky's own `cycle` read one.
 *
 * - A world naming an hour opens at that hour; one naming none opens where
 *   every flight has.
 * - A world whose day does not turn is given a length of 0, which is how the
 *   sky is told to hold the world at the hour it was handed.
 */
export function flownDay(conditions) {
    const named = cleanWorldConditions(conditions);
    const phase = Object.hasOwn(named, 'hour') ? wrapPhase(named.hour / DAY_HOURS) : CYCLE_START;
    const turns = Object.hasOwn(named, 'dayTurns') ? named.dayTurns : true;
    return { length: turns ? CYCLE_LENGTH : 0, phase };
}

/**
 * The fog a world is flown in: the world's own where it names one, and the
 * pilot's setting otherwise.
 */
export function flownFog(conditions, setting = DEFAULT_FOG) {
    const named = cleanWorldConditions(conditions);
    return Object.hasOwn(named, 'fog') ? named.fog : setting;
}

/**
 * The weather a world is flown in: the world's own where it names one, and the
 * pilot's setting otherwise.
 */
export function flownWeather(conditions, setting = DEFAULT_PRECIPITATION) {
    const named = cleanWorldConditions(conditions);
    return Object.hasOwn(named, 'weather') ? named.weather : setting;
}

/**
 * The world's own elements with its sea at the level it names: every `water`
 * element that is the sea - one drawn over the whole world rather than through
 * a footprint of its own - set to that level, and every other row left as it
 * is.
 *
 * The sea is the one condition that is not a setting of the flight but a value
 * in the ground's own description, so this is where it is applied rather than
 * on the sky or the weather layer. Drawn water is left alone on purpose: a
 * lake drawn with the cover tool rests at the line the ground under its stroke
 * settles, which is what `footprintSettles` says of it, and a sea level has
 * nothing to say about where a lake up a hill sits.
 *
 * **A world with no sea of its own is given one.** Blank Canvas has no `water`
 * element at all, so a row that only ever set an existing level would read as
 * live and do nothing there - and "the sea rests at 40" is a thing a pilot can
 * mean on flat ground as readily as on a coast. The row it adds is the
 * element's own defaults at that level, and it goes at the end: elements are
 * composited in `ELEMENT_ORDER` whatever order they are listed in, so where it
 * sits in the list says nothing about where it is drawn.
 *
 * A world naming no sea level hands the rows straight back, so nothing is
 * copied for the worlds that are not asking.
 */
export function withSeaLevel(elements = [], conditions = null) {
    const named = cleanWorldConditions(conditions);
    if (!Object.hasOwn(named, 'seaLevel')) return elements ?? [];

    const rows = (elements ?? []).map(row => {
        if (!isSea(row)) return row;
        return { ...row, config: { ...row.config, level: named.seaLevel } };
    });
    if (rows.some(isSea)) return rows;
    return [...rows, { type: 'water', config: { level: named.seaLevel } }];
}

/** True for the sea: water drawn over the whole world rather than through a footprint of its own. */
function isSea(row) {
    return row?.type === 'water' && row?.footprint == null;
}
