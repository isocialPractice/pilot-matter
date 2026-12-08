/**
 * Starter worlds - the worlds the simulator ships, so a pilot has something to
 * fly and to take apart on the first day.
 *
 * Each is an ordinary environment file under `worlds/`, built and saved by the
 * builder itself and tracked in the repository. There is no build step here and
 * no server to ask what a folder holds, so the folder carries its own list:
 *
 *     {
 *       "format": "pilot-matter.worlds",
 *       "version": 1,
 *       "worlds": [
 *         {
 *           "id": "sample-valley",
 *           "name": "SAMPLE VALLEY",
 *           "note": "A grass strip under wooded hills, with a town on the lake",
 *           "file": "sample-valley.pilot-matter.json",
 *           "picture": "sample-valley.png"
 *         }
 *       ]
 *     }
 *
 * The list says what the file itself cannot: the line that says what a world
 * is, and the picture of it. The name is here too rather than read out of each
 * file, because the list is drawn before any of the files is fetched - the dock
 * draws fourteen cards from one request, not fourteen.
 *
 * **A world is still read through `readEnvironmentDocument`.** Nothing here
 * reads an environment: this module reads the list, and a world the list names
 * goes through exactly the door a file the pilot chose goes through, and is
 * refused on exactly the same terms. A shipped world is not a trusted one -
 * `test/starter-worlds.test.js` reads every file in the folder through that
 * door, so a world the repository ships that the reader would refuse fails the
 * suite rather than the pilot.
 *
 * Reading the list never throws, and a list is refused whole with the first
 * problem named - the same rule the environment file is read by, for the same
 * reason: a list half read is a list of worlds nobody shipped.
 *
 * Pure module with no DOM or Three.js dependency, so the format can be tested
 * in Node.
 */

import { ENVIRONMENT_FILE_SUFFIX, ENVIRONMENT_NAME_LIMIT } from './environment-file.js';

/** Where the shipped worlds are served from, beside `js/`, on the site and under `npm run serve`. */
export const STARTER_WORLDS_FOLDER = 'worlds';

/** The list the folder carries, which is the one request the page makes for all of them. */
export const STARTER_WORLDS_INDEX = `${STARTER_WORLDS_FOLDER}/index.json`;

export const STARTER_WORLDS_FORMAT = 'pilot-matter.worlds';
export const STARTER_WORLDS_VERSION = 1;

/** The fields an entry of the list carries; a picture is the one that may be left out. */
export const STARTER_WORLD_FIELDS = Object.freeze(['id', 'name', 'note', 'file', 'picture']);
export const STARTER_WORLD_REQUIRED = Object.freeze(['id', 'name', 'note', 'file']);

/** The most worlds a list may name, so a list that is not one cannot draw a thousand cards. */
export const STARTER_WORLD_LIMIT = 24;

/** The most the list's own text may be, checked before it is parsed. */
export const STARTER_WORLDS_TEXT_LIMIT = 256 * 1024;

export const STARTER_NOTE_LIMIT = 120;

/** What a picture may be: the formats a page draws without being asked to decode anything itself. */
export const STARTER_PICTURE_SUFFIXES = Object.freeze(['.png', '.jpg', '.jpeg', '.webp']);

/**
 * How a starter world is named where the settings list every world that can be
 * flown beside each other. A prefix rather than the bare id, because the list
 * already holds the presets by their own ids and a world called `highlands`
 * would be two rows answering to one name.
 */
export const STARTER_ROW_PREFIX = 'starter:';

/** The settings row id a starter world is listed under. */
export function starterRowId(id) {
    return `${STARTER_ROW_PREFIX}${id}`;
}

/** The starter world a settings row id names, or null for a row that is not one. */
export function starterRowWorld(id) {
    return typeof id === 'string' && id.startsWith(STARTER_ROW_PREFIX) && id.length > STARTER_ROW_PREFIX.length
        ? id.slice(STARTER_ROW_PREFIX.length)
        : null;
}

/** Where a world's file is served from. */
export function starterWorldPath(world) {
    return typeof world?.file === 'string' && world.file !== '' ? `${STARTER_WORLDS_FOLDER}/${world.file}` : null;
}

/** Where a world's picture is served from, or null for a world that ships none. */
export function starterWorldPicture(world) {
    return typeof world?.picture === 'string' && world.picture !== '' ? `${STARTER_WORLDS_FOLDER}/${world.picture}` : null;
}

/** The world of a list answering to an id, or null. */
export function starterWorld(worlds, id) {
    return (worlds ?? []).find(world => world.id === id) ?? null;
}

const isObject = value => value != null && typeof value === 'object' && !Array.isArray(value);

/**
 * A plain file name: text, with nothing in it that could reach out of the
 * folder. The list is tracked in the repository rather than written by a
 * pilot, so this is not a defence against an attacker - it is what keeps a
 * `../` typed by hand from being fetched as though it were a world.
 */
function isPlainFileName(name) {
    return typeof name === 'string' && name !== '' && name.length <= 120
        && !name.includes('/') && !name.includes('\\') && !name.startsWith('.') && !name.includes('..');
}

/**
 * The folder's list read back: `{ ok, worlds, problems }`. `worlds` is the
 * entries in the order the list gives them, each `{ id, name, note, file,
 * picture }` with `picture` null for a world that ships none - or empty for a
 * list refused, with `problems` saying why, first problem first. Never throws.
 *
 * A folder with no list at all is not a problem a pilot should ever read
 * about: `readStarterWorlds(null)` answers with no worlds and no problems,
 * which is what a page that could not fetch the list hands on.
 */
export function readStarterWorlds(text) {
    const problems = [];
    const refused = () => ({ ok: false, worlds: [], problems });

    try {
        if (text == null) return { ok: true, worlds: [], problems };
        if (typeof text !== 'string') {
            problems.push('the list is not text');
            return refused();
        }
        if (text.length > STARTER_WORLDS_TEXT_LIMIT) {
            problems.push(`the list is larger than a list of worlds may be (${Math.round(STARTER_WORLDS_TEXT_LIMIT / 1024)} KB)`);
            return refused();
        }

        let list;
        try {
            list = JSON.parse(text);
        } catch {
            problems.push('the list is not JSON');
            return refused();
        }

        if (!isObject(list)) {
            problems.push('the list is not a list of worlds: it holds no object');
            return refused();
        }
        if (list.format !== STARTER_WORLDS_FORMAT) {
            problems.push(`the list is not a list of worlds: its format is not "${STARTER_WORLDS_FORMAT}"`);
            return refused();
        }
        if (!Number.isInteger(list.version) || list.version < 1) {
            problems.push('version: not a version this format has had');
            return refused();
        }
        if (list.version > STARTER_WORLDS_VERSION) {
            problems.push(`version: the list was written by a newer Pilot Matter (version ${list.version}; this reads ${STARTER_WORLDS_VERSION})`);
            return refused();
        }
        if (!Array.isArray(list.worlds)) {
            problems.push('worlds: not a list');
            return refused();
        }
        if (list.worlds.length > STARTER_WORLD_LIMIT) {
            problems.push(`worlds: more than the ${STARTER_WORLD_LIMIT} worlds a list may name`);
            return refused();
        }

        const worlds = [];
        const seen = new Set();

        for (const [at, entry] of list.worlds.entries()) {
            const where = `worlds[${at}]`;
            if (!isObject(entry)) {
                problems.push(`${where}: not a world`);
                continue;
            }

            for (const key of Object.keys(entry)) {
                if (!STARTER_WORLD_FIELDS.includes(key)) problems.push(`${where}.${key}: not a field a world has`);
            }
            for (const key of STARTER_WORLD_REQUIRED) {
                if (entry[key] == null) problems.push(`${where}.${key}: missing`);
            }

            if (entry.id != null && (typeof entry.id !== 'string' || !/^[a-z0-9][a-z0-9-]*$/.test(entry.id))) {
                problems.push(`${where}.id: not a name in lower case letters, digits and hyphens`);
            } else if (entry.id != null && seen.has(entry.id)) {
                problems.push(`${where}.id: ${entry.id} is named twice`);
            } else if (entry.id != null) {
                seen.add(entry.id);
            }

            if (entry.name != null && (typeof entry.name !== 'string' || entry.name.trim() === '')) {
                problems.push(`${where}.name: not text`);
            } else if (typeof entry.name === 'string' && entry.name.trim().length > ENVIRONMENT_NAME_LIMIT) {
                problems.push(`${where}.name: longer than ${ENVIRONMENT_NAME_LIMIT} characters`);
            }

            if (entry.note != null && (typeof entry.note !== 'string' || entry.note.trim() === '')) {
                problems.push(`${where}.note: not text`);
            } else if (typeof entry.note === 'string' && entry.note.trim().length > STARTER_NOTE_LIMIT) {
                problems.push(`${where}.note: longer than ${STARTER_NOTE_LIMIT} characters`);
            }

            if (entry.file != null && !isPlainFileName(entry.file)) {
                problems.push(`${where}.file: not a file name in this folder`);
            } else if (typeof entry.file === 'string' && !entry.file.endsWith(ENVIRONMENT_FILE_SUFFIX)) {
                problems.push(`${where}.file: not an environment file - it does not end ${ENVIRONMENT_FILE_SUFFIX}`);
            }

            if (entry.picture != null && !isPlainFileName(entry.picture)) {
                problems.push(`${where}.picture: not a file name in this folder`);
            } else if (typeof entry.picture === 'string'
                && !STARTER_PICTURE_SUFFIXES.some(suffix => entry.picture.toLowerCase().endsWith(suffix))) {
                problems.push(`${where}.picture: not a picture - it ends in none of ${STARTER_PICTURE_SUFFIXES.join(', ')}`);
            }

            worlds.push(Object.freeze({
                id: entry.id,
                name: typeof entry.name === 'string' ? entry.name.trim() : '',
                note: typeof entry.note === 'string' ? entry.note.trim() : '',
                file: entry.file,
                picture: typeof entry.picture === 'string' ? entry.picture : null
            }));
        }

        if (problems.length > 0) return refused();
        return { ok: true, worlds: Object.freeze(worlds), problems };
    } catch (error) {
        problems.push(`the list could not be read: ${error?.message ?? 'unknown'}`);
        return refused();
    }
}

/**
 * A starter world as the settings list draws it: its name in the list's
 * capitals, and the line that says what it is.
 */
export function starterWorldEntry(world) {
    return { id: starterRowId(world.id), label: world.name.toUpperCase(), note: world.note };
}
