import * as THREE from 'three';
import {
    createDayNight, advanceDayNight, daylightAt, sunPositionAt, SUN_DISTANCE, CYCLE_LENGTH
} from './day-night.js';
import { flashedSky, flashedAmbient } from './weather-math.js';

// The colour the world fades to at midday, and how quickly it gets there.
// Exported so the Matter API can apply the same depth to a scene that is not
// importing the terrain with it. The colour is where the day starts from rather
// than where it stays: the cycle in `js/day-night.js` moves it from here.
export const SKY_COLOR   = 0x87ceeb;
export const FOG_DENSITY = 0.00035;

/**
 * Applies the world's depth to any scene: the sky it fades to, and the fog
 * that fades it. Standalone, so a host can take the look without the ground.
 */
export function applyDepth(scene, { color = SKY_COLOR, density = FOG_DENSITY } = {}) {
    scene.background = new THREE.Color(color);
    scene.fog = new THREE.FogExp2(color, density);
    return scene;
}

/**
 * Puts a moment of the day into a scene and the lights over it: the sky and the
 * fog take the colour of the hour, the sun takes its colour, its strength, and
 * its place in the arc, and the fill takes the light coming back off everything
 * else.
 *
 * Everything is optional and nothing is replaced. The fog and the colours
 * already in the scene are retuned rather than swapped, so anything handed the
 * old ones is not left holding a sky the world has stopped using, and a scene
 * with no fog in it keeps having none.
 *
 * `flash` is a lightning strike over the top of all that, as a share of a full
 * one: the sky, the fog it tints and the fill light are all washed brighter by
 * it, and the hour underneath is kept rather than replaced, so a strike at
 * dusk comes back to the dusk it interrupted.
 *
 * Returns the light now in force, which is what anything else keyed to the sun
 * reads. The strike is not in it: a flash is weather rather than an hour, and
 * water that glinted by it would glint off a storm at midnight.
 */
export function applyDaylight(phase, {
    scene = null, sun = null, ambient = null, density = FOG_DENSITY, distance = SUN_DISTANCE,
    flash = 0
} = {}) {
    const light = daylightAt(phase);
    const [r, g, b] = flashedSky(light.sky, flash);

    if (scene) {
        if (scene.background?.isColor) scene.background.setRGB(r, g, b);
        else scene.background = new THREE.Color().setRGB(r, g, b);

        if (scene.fog) {
            scene.fog.color.setRGB(r, g, b);
            if (Number.isFinite(density)) scene.fog.density = density;
        }
    }

    if (sun) {
        sun.color.setRGB(...light.sun.color);
        sun.intensity = light.sun.intensity;
        const at = sunPositionAt(light.phase, distance);
        sun.position.set(at.x, at.y, at.z);
    }

    if (ambient) {
        ambient.color.setRGB(...light.ambient.color);
        ambient.intensity = flashedAmbient(light.ambient.intensity, flash);
    }

    return light;
}

export class Sky {
    /**
     * @param {object} scene the scene to light
     * @param {object} [options.cycle] the day to run: its `length` and the
     *                 `phase` it opens on, or `{ length: 0 }` to hold the world
     *                 at whatever hour it was given
     */
    constructor(scene, options = {}) {
        this.scene   = scene;
        this.density = FOG_DENSITY;
        this.flash   = 0;
        this.cycle   = createDayNight(options.cycle ?? {});
        this.running = options.cycle?.length !== 0;
        this.setup();
    }

    setup() {
        // Exponential fog hides terrain edges - the "smoke and mirrors"
        applyDepth(this.scene, { color: SKY_COLOR, density: this.density });

        // Sun directional light, walked across the sky by the cycle
        this.sunLight = new THREE.DirectionalLight(0xfff4e0, 1.3);
        this.scene.add(this.sunLight);

        // Soft sky fill light
        this.ambientLight = new THREE.AmbientLight(0x8aaccf, 0.7);
        this.scene.add(this.ambientLight);

        this.light = this.apply();
    }

    /**
     * Moves the day on by a frame of the flight. Time the flight did not spend
     * flying is time the day does not spend passing: a paused world is a world
     * with the sun where it was left.
     */
    update(dt = 0) {
        if (this.running) advanceDayNight(this.cycle, dt);
        this.light = this.apply();
        return this.light;
    }

    /** Puts the hour the cycle is at into the scene and the lights over it. */
    apply() {
        return applyDaylight(this.cycle.phase, {
            scene: this.scene,
            sun: this.sunLight,
            ambient: this.ambientLight,
            density: this.density,
            flash: this.flash
        });
    }

    /** The hour of the day the world is being flown in. */
    getPhase() { return this.cycle.phase; }

    /**
     * Sets the hour of the day directly, for a host that would rather say when
     * a flight is happening than wait for it to get there.
     */
    setPhase(phase) {
        this.cycle.phase = createDayNight({ length: this.cycle.length, phase }).phase;
        this.light = this.apply();
        return this.cycle.phase;
    }

    /**
     * Sets the day the world is flown on: `{ length, phase }`, as the
     * constructor takes one - a length of 0 holding the world at the hour it
     * is given, and any other length turning the day at that rate.
     *
     * It is the pair rather than two calls because the two are read together:
     * `setPhase` works out its hour against the length the cycle is on, so a
     * world that names an hour and holds its day still has to say both before
     * either is read.
     *
     * The pair is set on every call, this one included: handed the phase the
     * cycle is already on, as the default is, that changes nothing, but handed
     * a world's own hour it rewinds the day to that hour however far the flight
     * has flown. So this is not the method to call on every settings change.
     *
     * Reading it once per world is the caller's, because only the caller knows
     * which world is being flown: `applyWorldDay` in `js/main.js` keeps the
     * pair it last applied and returns early for the same one, which is what
     * stops a setting applied for any other reason putting the sun back where
     * the world started.
     */
    setDay({ length = CYCLE_LENGTH, phase = this.cycle.phase } = {}) {
        const wanted = Math.max(Number(length) || 0, 0);
        const running = wanted !== 0;
        this.cycle = createDayNight({ length: running ? wanted : CYCLE_LENGTH, phase });
        this.running = running;
        this.light = this.apply();
        return this.cycle.phase;
    }

    /** How much day there is, which is how much light there is to glint off water. */
    getDaylight() { return this.light?.daylight ?? 1; }

    /**
     * Thickens or thins the haze, as a multiple of the density the world is
     * drawn at by default. The fog object already in the scene is retuned
     * rather than replaced, so nothing that was handed the old one is left
     * holding a fog the world has stopped using.
     *
     * Returns the density now in force.
     */
    setFogDensity(scale = 1) {
        this.density = FOG_DENSITY * Math.max(Number(scale) || 0, 0);
        if (this.scene.fog) this.scene.fog.density = this.density;
        return this.density;
    }

    /**
     * Lights the sky with a lightning strike, as a share of a full one, and
     * puts it in force at once rather than waiting for the next frame.
     *
     * Held rather than applied and forgotten, because the hour is re-applied
     * every frame and would wash the strike straight back out again. It is the
     * caller's to clear: a strike that is over is a strike set back to 0, which
     * is what the weather layer does every frame there is no flash in.
     *
     * Returns the level now in force.
     */
    setFlash(level = 0) {
        this.flash = Math.min(Math.max(Number(level) || 0, 0), 1);
        this.light = this.apply();
        return this.flash;
    }

    /** How much of a strike is over the sky, which is normally none of one. */
    getFlash() { return this.flash; }

    getSunPosition() { return this.sunLight.position.clone(); }
}
