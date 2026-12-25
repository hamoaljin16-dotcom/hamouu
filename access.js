/**
 * Access layer: captcha, force-join channels, join notifications, maintenance.
 *
 * All of it is real state on disk (data/panel/access.json), so the admin panel
 * reports what is actually configured rather than a decorative row.
 */
'use strict';

const fs = require('fs');
const path = require('path');

const CODE_DIR = __dirname;
const STATE_FILE = path.join(CODE_DIR, 'data', 'panel', 'access.json');

const DEFAULTS = {
    captcha: true,
    maintenance: false,
    notifyJoins: true,
    channels: [],          // [{ id, type: 'public'|'private', title, invite, botAdmin }]
    users: {}              // { "<tgId>": { verified, joined, firstSeen, lastSeen, name } }
};

function load () {
    try {
        const raw = JSON.parse(fs.readFileSync(STATE_FILE, 'utf8'));
        return { ...DEFAULTS, ...raw, users: raw.users || {}, channels: raw.channels || [] };
    } catch (e) {
        return JSON.parse(JSON.stringify(DEFAULTS));
    }
}

function save (state) {
    fs.mkdirSync(path.dirname(STATE_FILE), { recursive: true });
    fs.writeFileSync(STATE_FILE, JSON.stringify(state, null, 2));
}

function get () { return load() }

function patch (changes) {
    const state = load();
    const next = { ...state, ...changes };
    save(next);
    return next;
}

function user (uid) {
    const state = load();
    return state.users[String(uid)] || null;
}

function touchUser (uid, name) {
    const state = load();
    const key = String(uid);
    const existing = state.users[key] || { verified: false, joined: false, firstSeen: new Date().toISOString() };
    state.users[key] = {
        ...existing,
        name: name || existing.name || null,
        lastSeen: new Date().toISOString()
    };
    save(state);
    return { record: state.users[key], isNew: !existing.lastSeen };
}

function setUser (uid, changes) {
    const state = load();
    const key = String(uid);
    state.users[key] = { ...(state.users[key] || { verified: false, joined: false }), ...changes };
    save(state);
    return state.users[key];
}

function markVerified (uid) { return setUser(uid, { verified: true }) }

// ---------------------------------------------------------------- captcha
const challenges = new Map();   // uid -> { answer, askedAt }

function newChallenge (uid) {
    const a = 2 + Math.floor(Math.random() * 8);
    const b = 1 + Math.floor(Math.random() * 8);
    const plus = Math.random() > 0.35;
    const answer = plus ? a + b : Math.max(a, b) - Math.min(a, b);
    challenges.set(String(uid), { answer, askedAt: Date.now() });
    return { a, b, plus, answer };
}

function checkChallenge (uid, given) {
    const c = challenges.get(String(uid));
    if (!c) return false;
    if (Date.now() - c.askedAt > 10 * 60 * 1000) { challenges.delete(String(uid)); return false }
    const ok = Number(given) === Number(c.answer);
    if (ok) challenges.delete(String(uid));
    return ok;
}

// ---------------------------------------------------------------- channels
function channels () { return load().channels }

function setChannels (list) { return patch({ channels: list }) }

module.exports = {
    get,
    patch,
    user,
    touchUser,
    setUser,
    markVerified,
    newChallenge,
    checkChallenge,
    channels,
    setChannels,
    STATE_FILE
};
