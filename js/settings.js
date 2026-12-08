/**
 * Settings - the panel the start screen and the pause menu both open, the `O`
 * key opens directly, and the choices it holds. Pure module with no DOM or
 * Three.js dependency: the browser's storage is passed in rather than reached
 * for, so a plain object stands in for it under test.
 *
 * The panel is a keyboard menu like the other two, so what is listed here is
 * entries rather than widgets, and `js/menu.js` moves the cursor over them.
 * An entry is either a world to fly, which is chosen, or an option, which is a
 * value stepped either through a list of the settings it may take or along a
 * range of the numbers it may hold.
 *
 * The options come in two groups drawn under two headings. The start state is
 * the condition a flight opens in, and its fields are declared by
 * `js/config.js` rather than here, because what a start may be is a question
 * about flight rather than about a panel. The rest are the settings that hold
 * whichever world is flown, and they are declared below.
 */

import { ENVIRONMENTS, DEFAULT_ENVIRONMENT_ID, isEnvironmentId } from './environment/presets.js';
import {
    START_FIELDS, START_FIELD_IDS, CHOICE_FIELD, TOGGLE_FIELD, resolveStart, runwayForced
} from './config.js';
import { ORBIT_RATE, ORBIT_RATES } from './camera-math.js';
import { HELD_START_FIELDS, HELD_START_NOTE } from './start-point.js';
import { DEFAULT_PRECIPITATION } from './weather-math.js';
import {
    typedCharacter, startsTypedValue, readTypedKey, typedValueLabel
} from './typed-value.js';
import { starterRowWorld, starterRowId, starterWorldEntry } from './starter-worlds.js';

export { isEnvironmentId } from './environment/presets.js';

export const SETTINGS_STORAGE_KEY = 'pilot-matter.settings';

export const SETTINGS_TITLE = 'SETTINGS';
export const SETTINGS_HEADING = 'ENVIRONMENT';
export const SETTINGS_START_HEADING = 'START STATE';
export const SETTINGS_OPTIONS_HEADING = 'OPTIONS';
export const SETTINGS_BUILDER_HEADING = 'BUILDER';

// The last entry of the panel, and the way out of it for a pilot who has not
// found the key that closes it.
export const SETTINGS_BACK_ID    = 'back';
export const SETTINGS_BACK_LABEL = 'BACK';

// The row that opens the builder's own settings, which are a screen of their
// own rather than a value held here.
export const BUILDER_SETTINGS_ID    = 'builderSettings';
export const BUILDER_SETTINGS_LABEL = 'BUILDER SETTINGS';

export const SETTINGS_CLOSE_KEYS = ['Escape', 'Backspace'];

// The panel is reached from either menu, and from the flight itself, so a
// setting can be changed without first pausing to go looking for it.
export const SETTINGS_OPEN_KEYS = ['KeyO'];

// The world a file loaded from the pilot's computer brought, which the panel
// lists after the presets under its own name for as long as it is the one the
// browser keeps. Its id is no preset's, so it can be told from every one.
export const LOADED_ENVIRONMENT_ID = 'loaded';

// What a preset's row says while the world flown on it is a build the builder
// kept rather than the preset as it is, and what pressing that row does about
// it. The row is the only place a pilot who never opens the builder would find
// out that the ground under them is not the preset's own.
export const BUILT_WORLD_NOTE = 'flying the world built on it - choose again for the preset as it is';

// The two rows that end the worlds: a saved world opened from a file, and the
// world as it would be flown written to one. Each is a verb and an object, and
// the ellipsis that says a file dialog comes next.
export const LOAD_ENVIRONMENT_ID    = 'loadEnvironment';
export const LOAD_ENVIRONMENT_LABEL = 'LOAD ENVIRONMENT…';
export const LOAD_ENVIRONMENT_NOTE  = 'open a saved environment file';
export const SAVE_ENVIRONMENT_ID    = 'saveEnvironment';
export const SAVE_ENVIRONMENT_LABEL = 'SAVE ENVIRONMENT…';
export const SAVE_ENVIRONMENT_NOTE  = 'write the world as it would be flown to a file';

// What an entry in the panel is: a world, a value with settings of its own, one
// of a set of conditions only one of which can be in force, something that is
// simply on or off, a screen it opens, a file it reads or writes, or the way
// out.
export const ENVIRONMENT_ENTRY = 'environment';
// A world the simulator ships, listed with the worlds and read like a file
// row: pressing it fetches and loads the world rather than setting a value.
export const STARTER_ENTRY     = 'starter';
export const OPTION_ENTRY      = 'option';
export const CHOICE_ENTRY      = 'choice';
export const TOGGLE_ENTRY      = 'toggle';
export const SCREEN_ENTRY      = 'screen';
export const FILE_ENTRY        = 'file';
export const BACK_ENTRY        = 'back';

// Which heading an option is drawn under. The cursor walks every option as one
// list whichever group it is in, so a group is a heading rather than a mode.
export const START_GROUP   = 'start';
export const OPTION_GROUP  = 'options';
export const BUILDER_GROUP = 'builder';
// The two file rows are drawn under the worlds, which they act on.
export const FILE_GROUP    = 'files';

// The options by name, so what a setting drives is looked up by an id both
// sides agree on rather than by a string typed twice.
export const SENSITIVITY_OPTION   = 'sensitivity';
export const ORBIT_RATE_OPTION    = 'orbitRate';
export const FOG_OPTION           = 'fog';
export const WEATHER_OPTION       = 'weather';
export const SPEED_UNIT_OPTION    = 'speedUnit';
export const ALTITUDE_UNIT_OPTION = 'altitudeUnit';

/**
 * The condition a flight opens in, as options the panel can set. The fields
 * are `js/config.js`'s and are offered exactly as declared there.
 */
export const START_OPTIONS = START_FIELDS.map(field => ({ ...field, group: START_GROUP }));

/**
 * The settings that hold whichever world is flown, each as the values it is
 * allowed to take rather than a range with a step, so every one of them reads
 * as a labelled position on a dial and no combination of keys can land it
 * between two of them.
 */
export const FLIGHT_OPTIONS = [
    {
        id: SENSITIVITY_OPTION,
        label: 'CONTROL SENSITIVITY',
        note: 'how far a control surface moves per key press',
        default: 1,
        values: [
            { value: 0.5,  label: '50%'  },
            { value: 0.75, label: '75%'  },
            { value: 1,    label: '100%' },
            { value: 1.25, label: '125%' },
            { value: 1.5,  label: '150%' },
            { value: 2,    label: '200%' }
        ]
    },
    {
        // The rate the orbit view sweeps at, in degrees a second, so the
        // setting reads as the circle it draws: 12 is half a minute round and
        // 36 is ten seconds. The default used to be 23 and was written into
        // the camera rather than offered, which left a sweep too fast to read
        // the world from and no way to slow it.
        id: ORBIT_RATE_OPTION,
        label: 'ORBIT SWEEP',
        note: 'how fast the orbit camera circles the aircraft',
        default: ORBIT_RATE,
        values: ORBIT_RATES.map(rate => ({ value: rate, label: `${rate}°/S` }))
    },
    {
        id: FOG_OPTION,
        label: 'FOG DENSITY',
        note: 'how far into the distance the world is visible',
        default: 1,
        values: [
            { value: 0.25, label: 'CLEAR'  },
            { value: 0.5,  label: 'LIGHT'  },
            { value: 1,    label: 'NORMAL' },
            { value: 1.5,  label: 'HEAVY'  },
            { value: 2,    label: 'THICK'  }
        ]
    },
    {
        // The condition the world is flown in, which used to be a constant
        // hand-edited into a module on the branch the effects came from. The
        // values are the ids `js/weather-math.js` declares rather than labels
        // of their own, so the dial cannot offer a condition the layer has
        // never heard of.
        id: WEATHER_OPTION,
        label: 'WEATHER',
        note: 'the cloud, rain and lightning the world is flown in',
        default: DEFAULT_PRECIPITATION,
        values: [
            { value: 'clear',  label: 'CLEAR'  },
            { value: 'cloudy', label: 'CLOUDY' },
            { value: 'stormy', label: 'STORMY' }
        ]
    },
    {
        id: SPEED_UNIT_OPTION,
        label: 'AIRSPEED IN',
        note: 'the scale the airspeed readout is on',
        default: 'knots',
        values: [
            { value: 'knots', label: 'KNOTS' },
            { value: 'mph',   label: 'MPH'   }
        ]
    },
    {
        id: ALTITUDE_UNIT_OPTION,
        label: 'ALTITUDE IN',
        note: 'the scale the altimeter and the climb rate are on',
        default: 'feet',
        values: [
            { value: 'feet',   label: 'FEET'   },
            { value: 'meters', label: 'METERS' }
        ]
    }
].map(option => ({ ...option, group: OPTION_GROUP }));

/**
 * Every option the panel holds, in the order the cursor walks them: the start
 * state first, under its own heading, then the settings that hold whichever
 * world is flown.
 */
export const SETTINGS_OPTIONS = [...START_OPTIONS, ...FLIGHT_OPTIONS];

export function isSettingsCloseKey(code) {
    return SETTINGS_CLOSE_KEYS.includes(code);
}

export function isSettingsOpenKey(code) {
    return SETTINGS_OPEN_KEYS.includes(code);
}

/** The option answering to an id, or null when nothing does. */
export function settingsOption(id, options = SETTINGS_OPTIONS) {
    return options.find(option => option.id === id) ?? null;
}

/** True for an option stepped along a range of numbers rather than a list. */
export function isRangeOption(option) {
    return option != null && !option.values;
}

/**
 * True when the value is one the option can be left on: one of its listed
 * settings, or a number inside its range and on one of its steps. A reading
 * between two steps is refused rather than snapped to the nearest, because a
 * value the panel never offered is a value from somewhere else.
 */
export function isOptionValue(id, value, options = SETTINGS_OPTIONS) {
    const option = settingsOption(id, options);
    if (!option) return false;
    if (!isRangeOption(option)) return option.values.some(entry => entry.value === value);

    return Number.isFinite(value)
        && value >= option.min
        && value <= option.max
        && Number.isInteger((value - option.min) / option.step);
}

/**
 * What the panel writes beside an option, for the value it is currently on.
 *
 * A listed setting reads as its own label. A number reads as itself, zero
 * filled to the width the option asks for, signed where a `+` carries meaning,
 * and followed by the option's units exactly as they are declared - spacing
 * included, so a reading is punctuated where it should be.
 */
export function optionValueLabel(id, value, options = SETTINGS_OPTIONS) {
    const option = settingsOption(id, options);
    if (!option) return '';
    if (!isRangeOption(option)) {
        return option.values.find(entry => entry.value === value)?.label ?? '';
    }
    if (!Number.isFinite(value)) return '';

    const digits = String(Math.abs(value)).padStart(option.pad ?? 0, '0');
    const sign   = value < 0 ? '-' : (option.signed && value > 0 ? '+' : '');
    return `${sign}${digits}${option.unit ?? ''}`;
}

/**
 * The next value along from the one given.
 *
 * A list wraps round both ends, so an option chosen from one has no dead stop
 * at either, and a value the option has never held starts the walk from its
 * first setting rather than refusing to move. A range stops at its ends
 * instead, because the ends of a range mean something a list's do not: past the
 * fastest airspeed a flight can open at is not the slowest one.
 */
export function cycleOptionValue(id, value, step = 1, options = SETTINGS_OPTIONS) {
    const option = settingsOption(id, options);
    if (!option) return value;

    if (isRangeOption(option)) {
        const from = isOptionValue(id, value, options) ? value : option.default;
        return clamp(from + step * option.step, option.min, option.max);
    }

    const values = option.values;
    const at = values.findIndex(entry => entry.value === value);
    const index = at < 0 ? 0 : (((at + step) % values.length) + values.length) % values.length;
    return values[index].value;
}

function clamp(value, low, high) {
    return Math.min(Math.max(value, low), high);
}

export function defaultSettings(options = SETTINGS_OPTIONS) {
    // `loaded` is whether the world a file brought is the one chosen. It is
    // held beside the environment rather than in its place, so the environment
    // is always one of the presets and every reader of it can draw it.
    const settings = { environment: DEFAULT_ENVIRONMENT_ID, loaded: false };
    for (const option of options) settings[option.id] = option.default;
    return settings;
}

/**
 * Reads the stored choices. Anything other than a value this module wrote - no
 * key at all, an environment or an option setting from a version that had one
 * this one does not, or a storage that throws - reads as the default, which is
 * what a first flight should see. Every choice is checked on its own, so one
 * value this version has never heard of does not cost the others their memory.
 */
export function readSettings(storage, options = SETTINGS_OPTIONS) {
    const settings = defaultSettings(options);

    try {
        const stored = JSON.parse(storage?.getItem(SETTINGS_STORAGE_KEY) ?? 'null');
        if (!stored || typeof stored !== 'object') return settings;

        if (isEnvironmentId(stored.environment)) settings.environment = stored.environment;
        settings.loaded = stored.loaded === true;
        for (const option of options) {
            if (isOptionValue(option.id, stored[option.id], options)) {
                settings[option.id] = stored[option.id];
            }
        }
    } catch {
        return defaultSettings(options);
    }

    return settings;
}

/**
 * Stores the choices for the next session. A storage that refuses the write
 * costs the settings their memory and nothing else, so the flight goes on.
 *
 * Returns true when the choices were stored.
 */
export function writeSettings(storage, values) {
    try {
        storage?.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(values));
        return storage != null;
    } catch {
        return false;
    }
}

/**
 * The id an entry answers to when an option is drawn as more than one row. Only
 * a choice needs it: every row of one names the same option, so the value it
 * stands for has to be part of what it is called.
 */
export function choiceEntryId(optionId, value) {
    return `${optionId}:${value}`;
}

/**
 * The rows one option is drawn as.
 *
 * Most are one row that steps through the settings it may take. A choice is one
 * row per condition, only one of which can be in force, so choosing one clears
 * whichever was: the panel has no space to explain a radio group, and a list
 * that marks the condition it is in explains itself. A toggle is one row that is
 * either on or off, drawn as the box it is.
 */
function optionEntries(option, options) {
    const group = option.group ?? OPTION_GROUP;

    if (option.kind === CHOICE_FIELD) {
        return option.values.map(entry => ({
            kind: CHOICE_ENTRY,
            group,
            option: option.id,
            id: choiceEntryId(option.id, entry.value),
            label: entry.label,
            note: entry.note ?? option.note,
            value: entry.value,
            current: false
        }));
    }

    if (option.kind === TOGGLE_FIELD) {
        return [{
            kind: TOGGLE_ENTRY,
            group,
            option: option.id,
            id: option.id,
            label: option.label,
            note: option.note,
            value: option.default,
            locked: false,
            current: false
        }];
    }

    return [{
        kind: OPTION_ENTRY,
        group,
        id: option.id,
        label: option.label,
        note: option.note,
        value: option.default,
        valueLabel: optionValueLabel(option.id, option.default, options),
        current: false
    }];
}

/**
 * The panel's entries: every environment that can be flown, then every option
 * that can be set, then the builder's own settings in a group of their own,
 * then the way out.
 *
 * The way out is in the builder's group rather than after it, because the
 * cursor walks the panel as one list and the lists it is drawn into are
 * filtered by group: a row drawn under the options while it is walked after
 * the builder's would be drawn above a row it comes after.
 */
export function settingsEntries(environments = ENVIRONMENTS, options = SETTINGS_OPTIONS, { loaded = null, files = true, starters = [] } = {}) {
    return [
        ...environments.map(environment => ({
            kind: ENVIRONMENT_ENTRY,
            id: environment.id,
            label: environment.label,
            note: environment.description,
            current: false
        })),
        // The worlds the simulator ships, after the presets they were built
        // on: a row each, under its own name, with the line that says what it
        // is. Pressing one loads it, which is the same thing LOAD ENVIRONMENT
        // does with a file the pilot chose - so the row that reads as current
        // afterwards is the world a file brought, which this then is.
        ...(starters ?? []).map(world => ({
            kind: STARTER_ENTRY,
            ...starterWorldEntry(world),
            current: false
        })),
        // The world a file brought, after the presets, under its own name.
        ...(loaded ? [{
            kind: ENVIRONMENT_ENTRY,
            id: LOADED_ENVIRONMENT_ID,
            label: loaded.label,
            note: loaded.note,
            current: false
        }] : []),
        // Load first and save second, as the panel's art orders them, under
        // the worlds they act on. Not while a game mode is running, which
        // brings its own world - the same reason the builder's entry goes.
        ...(files ? [
            { kind: FILE_ENTRY, group: FILE_GROUP, id: LOAD_ENVIRONMENT_ID, label: LOAD_ENVIRONMENT_LABEL, note: LOAD_ENVIRONMENT_NOTE, current: false },
            { kind: FILE_ENTRY, group: FILE_GROUP, id: SAVE_ENVIRONMENT_ID, label: SAVE_ENVIRONMENT_LABEL, note: SAVE_ENVIRONMENT_NOTE, current: false }
        ] : []),
        ...options.flatMap(option => optionEntries(option, options)),
        // A row that opens a screen rather than holding a value. It stays on
        // the panel while a game mode is running: the builder's settings open
        // no world and change none, so there is nothing for a run to be kept
        // from.
        {
            kind: SCREEN_ENTRY,
            group: BUILDER_GROUP,
            id: BUILDER_SETTINGS_ID,
            label: BUILDER_SETTINGS_LABEL,
            note: 'the builder\'s own preferences, kept apart from the world it builds',
            current: false
        },
        { kind: BACK_ENTRY, group: BUILDER_GROUP, id: SETTINGS_BACK_ID, label: SETTINGS_BACK_LABEL, note: '', current: false }
    ];
}

/**
 * How an option reads in the list: the setting it is on, between the marks
 * that say it is stepped rather than chosen. They are the same marks the
 * stylesheet puts beside the environment being flown, so one panel is written
 * in one set of characters.
 */
export const OPTION_LEFT_MARK  = '‹';
export const OPTION_RIGHT_MARK = '›';

// A toggle reads as the box it is, so what it is set to is legible without the
// row having to be under the cursor.
export const TOGGLE_ON_MARK  = '[X]';
export const TOGGLE_OFF_MARK = '[ ]';

export function optionEntryText(entry) {
    if (entry.kind === TOGGLE_ENTRY) {
        return `${entry.value ? TOGGLE_ON_MARK : TOGGLE_OFF_MARK} ${entry.label}`;
    }
    if (entry.kind !== OPTION_ENTRY) return entry.label;

    // A row being typed into is not being stepped, so the marks that say it is
    // come off for as long as the typing is in hand. What sits between them is
    // the caret or the range the last press was refused against, and either of
    // those inside a pair of step marks reads as a value the row is on.
    if (entry.typing) return `${entry.label}  ${entry.valueLabel}`;
    return `${entry.label}  ${OPTION_LEFT_MARK} ${entry.valueLabel} ${OPTION_RIGHT_MARK}`;
}

export function createSettingsState(storage = null, environments = ENVIRONMENTS, options = SETTINGS_OPTIONS, worlds = {}) {
    const state = {
        open: false,
        storage,
        options,
        environments,
        values: readSettings(storage, options),
        // The world a file brought - `{ label, note }` - or null for none, and
        // whether the two file rows are on the panel. See `setSettingsWorlds`.
        loaded: worlds.loaded ?? null,
        files: worlds.files !== false,
        // The worlds the simulator ships, handed in from the page that fetched
        // the folder's list. Empty where the folder could not be reached,
        // which simply leaves the list the presets it always had.
        starters: Array.isArray(worlds.starters) ? [...worlds.starters] : [],
        // Whether the world flown on the chosen preset is a build kept on it
        // rather than the preset as it is. Written where that row's note goes,
        // and what makes a second press of the row the way back. See
        // `setSettingsBuilt`.
        built: false,
        // What the last file row pressed came to, written where its note is.
        fileNotice: null,
        // The start rows a world's own start point is setting while it is
        // flown, which the panel draws held. See `holdStartFields`.
        held: [],
        // What each of those rows is held at - `{ headingDegrees, altitudeFeet }`
        // - which is what they are drawn reading. Kept beside the ids rather
        // than written over `values`, because `values` is the pilot's own
        // setting and is what they get back on leaving the world.
        heldAt: {},
        // The option rows the world being flown is setting itself - its fog,
        // its weather - which the panel draws held under a note of their own.
        // See `holdWorldFields`.
        heldWorld: [],
        // What each of those rows is held at - `{ fog, weather }` - on the same
        // terms as `heldAt`.
        heldWorldAt: {},
        // Which row is being typed into, what has been typed, and the range a
        // refused press was measured against. Not remembered between sessions:
        // a panel that opened half way through a figure would read the first
        // digit pressed at it as the rest of one.
        typing: null,
        entries: settingsEntries(environments, options,
            { loaded: worlds.loaded ?? null, files: worlds.files !== false, starters: worlds.starters ?? [] })
    };

    // A world chosen last session that the browser no longer keeps is no
    // world to fly, so the choice goes back to the preset it was beside.
    if (state.loaded == null) state.values.loaded = false;

    syncSettingsEntries(state);
    return state;
}

/**
 * Puts the panel on the worlds it lists now: the world a file brought, or
 * none - `{ label, note }` - and whether the two file rows are drawn, which
 * they are not while a game mode is running. The entries are made again, so a
 * caller drawing them has to draw them again too.
 *
 * With no loaded world, the choice of one goes back to the preset beside it.
 */
export function setSettingsWorlds(state, { loaded = state.loaded, files = state.files, starters = state.starters } = {}) {
    state.loaded = loaded ?? null;
    state.files = files !== false;
    state.starters = Array.isArray(starters) ? [...starters] : [];
    state.entries = settingsEntries(state.environments ?? ENVIRONMENTS, state.options ?? SETTINGS_OPTIONS,
        { loaded: state.loaded, files: state.files, starters: state.starters });
    if (state.loaded == null && state.values.loaded) {
        state.values.loaded = false;
        writeSettings(state.storage, state.values);
    }
    syncSettingsEntries(state);
    return state;
}

/** True while the world a file brought is the one chosen - and so the one flown. */
export function loadedChosen(state) {
    return state?.values?.loaded === true && state.loaded != null;
}

/**
 * Tells the panel whether the world flown on the chosen preset is a build the
 * builder kept on it. The row then says so in place of the preset's own
 * description, and a second press of it is the way back to the preset - which
 * is the only way back there is, since choosing the row a build is kept on has
 * always been the one environment press that did nothing.
 *
 * Not remembered between sessions: it is a reading of what the editor is
 * holding, taken whenever the world is put in force, rather than a choice.
 *
 * Returns true when it changed, which is the caller's cue to draw the panel
 * again.
 */
export function setSettingsBuilt(state, built = true) {
    const wanted = built === true;
    if (state.built === wanted) return false;
    state.built = wanted;
    syncSettingsEntries(state);
    return true;
}

/** True while a build kept on the chosen preset is the world being flown. */
export function builtChosen(state) {
    return state?.built === true && !loadedChosen(state);
}

/**
 * Chooses the world a file brought, or lets go of it, and stores the choice.
 * `base` is the preset it was built on, which the settings then hold beside
 * it - for one the panel offers - so the environment is always a preset.
 *
 * Returns true when the choice changed.
 */
export function chooseLoadedWorld(state, chosen = true, base = null) {
    const wanted = chosen === true && state.loaded != null;
    if (wanted && isEnvironmentId(base)) state.values.environment = base;
    const changed = state.values.loaded !== wanted;
    state.values.loaded = wanted;
    writeSettings(state.storage, state.values);
    syncSettingsEntries(state);
    return changed;
}

/**
 * What a file row pressed came to - a file saved, a world loaded, or why one
 * was refused - written in place of the row's note until the next is pressed,
 * so it is read rather than missed. `refused` marks a refusal.
 */
export function setFileNotice(state, id, text, { refused = false } = {}) {
    state.fileNotice = text ? { id, text: String(text), refused: refused === true } : null;
    syncSettingsEntries(state);
}

/**
 * Holds the start rows a world's own start point sets - `START HEADING` and
 * `START ALTITUDE` - while a world with one is flown, or lets them go. A held
 * row is drawn locked, with the note "set by this environment", and neither a
 * step nor a typed figure moves it: the start point has already answered it.
 *
 * `point` is the start point doing the holding - `{ at, heading, heightFeet }`
 * as `js/start-point.js` holds one - or null for a world with none, which lets
 * both rows go. It is the point rather than a flag because a held row is drawn
 * reading what holds it, so the holder has to say what that is: a row saying
 * `000 DEG` while the flight opened on 95 is a row nobody can read.
 *
 * `altitudeFeet` is the altitude above sea level the flight opens at, in feet,
 * which is `startAltitudeFeet` in `js/start-point.js`. The caller works it out
 * because only it has the ground under the point to ask, this being a pure
 * module; the heading needs nothing asked and is read off the point. It is a
 * figure of its own rather than the point's `heightFeet` because the two are
 * different heights - a start point stands a height above the *ground*, and
 * `START ALTITUDE` says the height above the *sea* - and a row drawn from the
 * stored figure reads low by the height of the ground under the point.
 *
 * Both are wanted: without the altitude there is nothing for the second row to
 * say, so nothing is held rather than the row being held at a figure that is
 * not the one it names.
 *
 * The altitude is rounded to whole feet, `START ALTITUDE` being a row of whole
 * feet. The heading is already whole degrees, by `cleanStartPoint`, and both
 * rows are on those units, so neither is converted.
 *
 * Returns true when what is held, or what it is held at, changed.
 */
export function holdStartFields(state, point = null, altitudeFeet = null) {
    const holds = point != null && Number.isFinite(point.heading) && Number.isFinite(point.heightFeet)
        && Number.isFinite(altitudeFeet);
    const next  = holds ? [...HELD_START_FIELDS] : [];
    const at    = holds
        ? { headingDegrees: point.heading, altitudeFeet: Math.round(altitudeFeet) }
        : {};

    if (JSON.stringify(next) === JSON.stringify(state.held ?? [])
        && JSON.stringify(at) === JSON.stringify(state.heldAt ?? {})) return false;

    state.held   = next;
    state.heldAt = at;
    if (state.typing && next.includes(state.typing.id)) state.typing = null;
    syncSettingsEntries(state);
    return true;
}

/** True while a world's own start point is setting a start row. */
export function startFieldHeld(state, id) {
    return (state?.held ?? []).includes(id);
}

/** What a row the world being flown is setting says in place of what it does. */
export const WORLD_CONDITION_NOTE = 'set by the world being flown';

/**
 * Holds the option rows the world being flown is setting - its fog, its
 * weather - or lets them go.
 *
 * It is `holdStartFields` for the world's own conditions rather than its start
 * point, and held in a list of its own because the two carry different notes:
 * a start row says the environment set it, and these say the world did. A held
 * row is drawn locked, and neither a step nor a typed figure moves it, because
 * the world has already answered it.
 *
 * `conditions` is what the world names, by the names it names them under -
 * `{ fog: 1.5, weather: 'stormy' }`, which is the shape `worldConditions` in
 * `js/main.js` already answers in, so the caller passes it straight through. A
 * condition that no row on the panel offers - the hour, the sea level - simply
 * holds nothing, which is right: there is nothing there for the world to
 * outrank. `{}` lets every row go.
 *
 * It is the conditions rather than a list of ids because a held row is drawn
 * reading what holds it, so the holder has to say what that is - the same
 * reason `holdStartFields` takes the start point. A list of ids names no
 * values and so holds nothing, by the same filter.
 *
 * Returns true when what is held, or what it is held at, changed.
 */
export function holdWorldFields(state, conditions = {}) {
    const options = state?.options ?? SETTINGS_OPTIONS;
    const named   = conditions != null && typeof conditions === 'object' && !Array.isArray(conditions)
        ? conditions
        : {};

    const at = {};
    for (const [id, value] of Object.entries(named)) {
        if (settingsOption(id, options) != null) at[id] = value;
    }
    const next = Object.keys(at);

    if (JSON.stringify(next) === JSON.stringify(state.heldWorld ?? [])
        && JSON.stringify(at) === JSON.stringify(state.heldWorldAt ?? {})) return false;

    state.heldWorld   = next;
    state.heldWorldAt = at;
    if (state.typing && next.includes(state.typing.id)) state.typing = null;
    syncSettingsEntries(state);
    return true;
}

/** True while the world being flown is setting an option row. */
export function worldFieldHeld(state, id) {
    return (state?.heldWorld ?? []).includes(id);
}

/** True while either a world's start point or a world's own conditions are setting an option row. */
export function optionHeld(state, id) {
    return startFieldHeld(state, id) || worldFieldHeld(state, id);
}

/**
 * What a held row is being held at, or undefined for a row nothing holds - and
 * for one held by a holder that named no value, which is drawn as it was
 * before: the pilot's own figure, for want of anything better to draw.
 *
 * Read off whichever of the two holders has it, the way `optionHeld` reads
 * both. They hold different rows - a start point the two start rows, a world
 * its fog and its weather - so there is nothing for the order to decide.
 */
export function heldOptionValue(state, id) {
    if (startFieldHeld(state, id)) return (state?.heldAt ?? {})[id];
    if (worldFieldHeld(state, id)) return (state?.heldWorldAt ?? {})[id];
    return undefined;
}

/**
 * What a row says the value it is reading is.
 *
 * `optionValueLabel` has no label for a value its option does not offer, and
 * only one of the two values a row can read is held to what it offers: the
 * pilot's own, which `readSettings` filters. A world may hold a row at
 * anything - a file's fog is any number from 0.25 to 2, where `FOG DENSITY`
 * offers five of them - so the figure as written is what the row says then. A
 * held row drawn blank reads as a row with nothing in it, which is worse than
 * the wrong label this draws instead of.
 */
function rowValueLabel(id, value, options) {
    const label = optionValueLabel(id, value, options);
    if (label !== '') return label;
    return value == null ? '' : String(value);
}

/**
 * Redraws the list from the choices behind it: the environment being flown is
 * marked, and every option carries the setting it is currently on.
 */
export function syncSettingsEntries(state) {
    const options = state.options ?? SETTINGS_OPTIONS;
    const start   = startSettings(state);

    const loaded = loadedChosen(state);
    const built  = builtChosen(state);
    const environments = state.environments ?? ENVIRONMENTS;
    for (const entry of state.entries) {
        entry.current = entry.kind === ENVIRONMENT_ENTRY
            && (entry.id === LOADED_ENVIRONMENT_ID ? loaded : !loaded && entry.id === state.values.environment);

        // The preset being flown says so when what is flown on it is a build
        // kept on it rather than the preset as it is. Written here rather than
        // where the entries are made, because it is a reading of the editor
        // that changes without the list changing - and read back off the
        // preset when the build goes, so the row is its own description again.
        if (entry.kind === ENVIRONMENT_ENTRY && entry.id !== LOADED_ENVIRONMENT_ID) {
            entry.built = built && entry.current;
            entry.note = entry.built
                ? BUILT_WORLD_NOTE
                : environments.find(environment => environment.id === entry.id)?.description ?? entry.note;
        }

        // A file row reads what it last came to, in place of what it does.
        if (entry.kind === FILE_ENTRY) {
            const notice = state.fileNotice?.id === entry.id ? state.fileNotice : null;
            entry.note = notice ? notice.text : entry.id === LOAD_ENVIRONMENT_ID ? LOAD_ENVIRONMENT_NOTE : SAVE_ENVIRONMENT_NOTE;
            entry.refused = notice?.refused === true;
        }

        // A shipped world's row reads what pressing it came to in the same
        // place, and the line that says what the world is the rest of the
        // time: pressing it fetches and reads a file, so it can be refused,
        // and a refusal nobody reads is a press that looks like nothing.
        if (entry.kind === STARTER_ENTRY) {
            const notice = state.fileNotice?.id === entry.id ? state.fileNotice : null;
            const world = (state.starters ?? []).find(each => starterRowId(each.id) === entry.id);
            entry.note = notice ? notice.text : world?.note ?? entry.note;
            entry.refused = notice?.refused === true;
        }

        if (entry.kind === OPTION_ENTRY) {
            entry.locked = optionHeld(state, entry.id);
            entry.note = startFieldHeld(state, entry.id) ? HELD_START_NOTE
                : worldFieldHeld(state, entry.id) ? WORLD_CONDITION_NOTE
                : settingsOption(entry.id, options)?.note ?? entry.note;

            // A row something else is holding shows what it is being held at
            // rather than what the pilot last left it on, the way the toggle
            // branch below already does: a row that says one thing while the
            // world does another is a row nobody can read. The pilot's own
            // setting stays in `state.values`, untouched, and is drawn again
            // the moment the hold is let go - `applyWorldConditions` in
            // `js/main.js` reads it as its fallback, so it is also what the
            // pilot gets back on leaving the world.
            //
            // `heldOptionValue` answers undefined for a row nothing holds, and
            // `entry.locked` is the same reading two lines up, so the row's own
            // value needs no second test of whether it is held.
            const heldAt = heldOptionValue(state, entry.id);
            entry.value  = heldAt === undefined ? state.values[entry.id] : heldAt;
            entry.typing = state.typing?.id === entry.id;
            entry.valueLabel = entry.typing
                ? (state.typing.notice ?? typedValueLabel(state.typing.text))
                : rowValueLabel(entry.id, entry.value, options);
        }

        // A choice marks the one condition in force, the same way the list of
        // worlds marks the one being flown.
        if (entry.kind === CHOICE_ENTRY) {
            entry.current = state.values[entry.option] === entry.value;
        }

        // A toggle another setting is holding shows what it is being held at
        // rather than what the pilot last left it on, because a box that says
        // one thing while the world does another is a box nobody can read.
        if (entry.kind === TOGGLE_ENTRY) {
            entry.locked = isToggleLocked(entry.option, start);
            entry.value  = entry.locked ? true : state.values[entry.option] === true;
        }

        entry.text = optionEntryText(entry);
    }

    return state.entries;
}

/**
 * True while a toggle is being held by something other than the pilot. Only the
 * runway has such a holder: a start that rolls out of one cannot be flown in a
 * world with no strip in it, so that start owns the box for as long as it is set.
 */
export function isToggleLocked(id, start) {
    return id === 'runway' && runwayForced(start);
}

export function settingsShowing(state) {
    return state.open === true;
}

export function openSettings(state) {
    const changed = !state.open;
    state.open = true;
    state.typing = null;
    syncSettingsEntries(state);
    return changed;
}

export function closeSettings(state) {
    const changed = state.open;
    state.open = false;
    state.typing = null;
    syncSettingsEntries(state);
    return changed;
}

export function currentEnvironment(state) {
    return state.values.environment;
}

/** What an option is currently set to, for whatever the setting drives. */
export function currentOption(state, id) {
    return state.values[id];
}

/**
 * The start state the panel is holding, as the fields `js/config.js` declares
 * them and nothing else, so a flight is handed a start rather than the whole
 * settings object with a start somewhere inside it.
 *
 * Resolved on the way out rather than handed over raw, so what leaves the panel
 * is a start that hangs together: a takeoff carries the strip it needs, whatever
 * the pilot last left the box on for the start they were flying then.
 */
export function startSettings(state) {
    const held = {};
    for (const id of START_FIELD_IDS) held[id] = state.values[id];
    return resolveStart(held);
}

/** The entry a row id belongs to, or null when the panel has no such row. */
export function settingsEntry(state, id) {
    return state.entries?.find(entry => entry.id === id) ?? null;
}

/**
 * Writes one setting and remembers it. Returns the id of the option that
 * changed, or null when it was already on that value.
 */
function applySetting(state, id, value) {
    if (state.values[id] === value) return null;

    state.values[id] = value;
    syncSettingsEntries(state);
    writeSettings(state.storage, state.values);
    return id;
}

/**
 * Steps an option to another of its settings, by one place in either
 * direction. A choice steps to the condition its own row stands for, and a
 * toggle flips, because on a row that is one of a set the only step there is
 * to take is on to it. Anything else is left alone, so the arrow keys mean
 * nothing on a world or on the way out.
 *
 * Returns the option's id when it moved, and null when nothing changed.
 */
export function adjustSetting(state, id, step) {
    if (!step) return null;

    const entry = settingsEntry(state, id);
    if (entry?.kind === CHOICE_ENTRY) return applySetting(state, entry.option, entry.value);
    if (entry?.kind === TOGGLE_ENTRY) return flipToggle(state, entry);

    const options = state.options ?? SETTINGS_OPTIONS;
    if (!settingsOption(id, options) || optionHeld(state, id)) return null;

    return applySetting(state, id, cycleOptionValue(id, state.values[id], step, options));
}

/**
 * Turns a toggle over, unless something else is holding it. A held box is not
 * refused because the pilot was wrong to press it: it is refused because the
 * start state it belongs to has already answered the question.
 */
function flipToggle(state, entry) {
    if (entry.locked) return null;
    return applySetting(state, entry.option, !(state.values[entry.option] === true));
}

/**
 * Applies the entry chosen in the panel.
 *
 * Returns `SETTINGS_BACK_ID` when the panel was closed, `BUILDER_SETTINGS_ID`
 * when it was closed for the builder's settings to open in its place, the
 * environment id when a different world was picked, the option's id when an
 * option was stepped on to its next setting, and null when the choice changed
 * nothing: an unknown entry, a held toggle, or the environment already being
 * flown.
 *
 * `step` is which way the choice steps an option, for a caller that knows -
 * a click on the left of the row steps it down and a click on the right steps
 * it up. A key press knows nothing about halves of a row and takes the default,
 * which is the next setting along, the way choosing one always has.
 */
export function chooseSetting(state, id, step = 1) {
    if (id === SETTINGS_BACK_ID) {
        closeSettings(state);
        return SETTINGS_BACK_ID;
    }

    // The builder's settings are a screen, opened in this one's place rather
    // than over it, and `BACK` there brings this one back.
    if (id === BUILDER_SETTINGS_ID) {
        closeSettings(state);
        return BUILDER_SETTINGS_ID;
    }

    const entry = settingsEntry(state, id);
    if (entry?.kind === CHOICE_ENTRY) return applySetting(state, entry.option, entry.value);
    if (entry?.kind === TOGGLE_ENTRY) return flipToggle(state, entry);

    // An option has no single thing to choose, so choosing one steps it on to
    // its next setting - the same thing the arrow keys do to it.
    if (settingsOption(id, state.options ?? SETTINGS_OPTIONS)) return adjustSetting(state, id, step);

    // A file row does its work outside the panel - a file dialog, a download -
    // and answers as itself, the panel staying open for what it comes to.
    if (id === LOAD_ENVIRONMENT_ID || id === SAVE_ENVIRONMENT_ID) {
        return settingsEntry(state, id) ? id : null;
    }

    // A shipped world answers as itself, the way a file row does: what it
    // asks for happens outside the panel - the world is fetched and read -
    // and the panel stays open for what that comes to.
    if (starterRowWorld(id) != null) return settingsEntry(state, id) ? id : null;

    // The world a file brought: chosen, or already the one being flown.
    if (id === LOADED_ENVIRONMENT_ID) {
        if (state.loaded == null || loadedChosen(state)) return null;
        return LOADED_ENVIRONMENT_ID;
    }

    if (!isEnvironmentId(id)) return null;

    // A preset chosen over the world a file brought is a different world, even
    // the one it was built on - that preset as it is, without what was built.
    if (loadedChosen(state)) {
        state.values.loaded = false;
        state.values.environment = id;
        writeSettings(state.storage, state.values);
        syncSettingsEntries(state);
        return id;
    }

    // The preset already chosen, pressed again. With the preset itself being
    // flown there is nothing to choose, as there never was. With a build kept
    // on it there is: the preset as it is, which the caller gets to by letting
    // the build go. So the row answers as itself, and `builtChosen` is what the
    // caller reads to know which of the two it was asked for.
    if (state.values.environment === id) return builtChosen(state) ? id : null;

    // A world answers as itself rather than as the setting holding it, because
    // what a caller does about a new world depends on which world it is.
    return applySetting(state, 'environment', id) == null ? null : id;
}

// --- Typing a number into a row --------------------------------------------

/**
 * True for a row a figure can be typed into, which is a row holding a number
 * along a range. A row holding one of a list of settings is not one: what a
 * list offers is positions rather than figures, and `CLEAR` is not something a
 * pilot has a number in mind for.
 */
export function isTypedSettingRow(state, id) {
    const entry = settingsEntry(state, id);
    if (entry?.kind !== OPTION_ENTRY || optionHeld(state, id)) return false;
    return isRangeOption(settingsOption(id, state.options ?? SETTINGS_OPTIONS));
}

/** The row being typed into, or null while none is. */
export function typedSettingRow(state) {
    return state?.typing?.id ?? null;
}

/** What has been typed into it so far, or null while nothing is being typed. */
export function typedSettingText(state) {
    return state?.typing?.text ?? null;
}

/**
 * What the row says when a press is refused: the range the stepper honours,
 * written the way the row writes a value, so the sentence the pilot reads is in
 * the units they just typed in.
 *
 * The step is named as well where it is not one, because the range is only half
 * of what is allowed: the panel offers an airspeed every five knots, and a
 * refusal that said nothing about the five would be a refusal of 83 knots with
 * no reason on screen.
 */
export function optionRangeNotice(id, options = SETTINGS_OPTIONS) {
    const option = settingsOption(id, options);
    if (!isRangeOption(option)) return '';

    const span = `${optionValueLabel(id, option.min, options)} TO ${optionValueLabel(id, option.max, options)}`;
    return option.step === 1 ? span : `${span} BY ${option.step}`;
}

/**
 * Starts a pilot typing into a row, taking the key they started with as the
 * first character of the figure. Returns the row, or null for a key that types
 * nothing or a row that holds no figure.
 */
export function beginTypedSetting(state, id, code) {
    if (!startsTypedValue(code) || !isTypedSettingRow(state, id)) return null;

    state.typing = { id, text: typedCharacter(code), notice: null };
    syncSettingsEntries(state);
    return id;
}

/** Gives up on the figure, leaving the row on the value it already had. */
export function cancelTypedSetting(state) {
    const id = state?.typing?.id ?? null;
    if (id == null) return null;

    state.typing = null;
    syncSettingsEntries(state);
    return id;
}

/**
 * Applies a key press to the row being typed into.
 *
 * Returns what the press came to, as `{ result, option, value }`: `typed` and
 * `erased` for a figure still being written, `applied` for one taken, `refused`
 * for one the range will not have, and `cancelled` for the way out. A refused
 * figure leaves the row typing, so the next press carries on from what is there
 * rather than starting again from nothing.
 *
 * Null when no row is being typed into, and null for a key that means nothing
 * to one - the caller then reads that key however it would have otherwise,
 * which is what keeps the cursor able to walk off a row mid-figure.
 */
export function applyTypedSettingKey(state, code) {
    const typing = state?.typing;
    if (typing == null) return null;

    const read = readTypedKey(typing.text, code);
    if (read == null) return null;

    if (read.action === 'cancel') {
        return { result: 'cancelled', option: cancelTypedSetting(state), value: null };
    }

    if (read.action === 'commit') {
        const options = state.options ?? SETTINGS_OPTIONS;

        // The same validator the stepper is held to, rather than a second
        // reading of the same range: a figure typed in where a stepped one
        // would be refused is the panel disagreeing with itself.
        if (read.value == null || !isOptionValue(typing.id, read.value, options)) {
            typing.notice = optionRangeNotice(typing.id, options);
            syncSettingsEntries(state);
            return { result: 'refused', option: typing.id, value: read.value };
        }

        const id = typing.id;
        state.typing = null;
        applySetting(state, id, read.value);
        syncSettingsEntries(state);
        return { result: 'applied', option: id, value: read.value };
    }

    typing.text = read.text;
    typing.notice = null;
    syncSettingsEntries(state);
    return { result: read.action, option: typing.id, value: null };
}
