/**
 * One WhatsApp session per Telegram user.
 *
 * Every session is its own process with its own working directory: its own
 * ./session (auth state) and its own ./data (banned list, message counters,
 * settings). Nothing is shared between users, so a bug in one user's bot
 * cannot read or act on another user's session.
 *
 * The owner keeps the directory this code already lives in, so his session
 * carries on exactly as before.
 */
'use strict';

const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');

const CODE_DIR = __dirname;
const USERS_ROOT = path.join(CODE_DIR, 'users');
const REGISTRY_FILE = path.join(CODE_DIR, 'data', 'sessions.json');
const WORKER = path.join(CODE_DIR, 'worker.js');
const OWNER_ID = String(process.env.TELEGRAM_OWNER_ID || '9122970384').trim();

const sessions = new Map();

function readJson (file, fallback) {
    try { return JSON.parse(fs.readFileSync(file, 'utf8')) } catch (e) { return fallback }
}

function loadRegistry () {
    const reg = readJson(REGISTRY_FILE, {});
    return reg && typeof reg === 'object' ? reg : {};
}

function saveRegistry (reg) {
    fs.mkdirSync(path.dirname(REGISTRY_FILE), { recursive: true });
    fs.writeFileSync(REGISTRY_FILE, JSON.stringify(reg, null, 2));
}

function dirFor (uid) {
    uid = String(uid);
    return uid === OWNER_ID ? CODE_DIR : path.join(USERS_ROOT, uid);
}

/** Create a user's own workspace, seeded with empty data files. */
function ensureDir (uid) {
    uid = String(uid);
    const dir = dirFor(uid);
    if (uid === OWNER_ID) return dir;

    fs.mkdirSync(dir, { recursive: true });
    fs.mkdirSync(path.join(dir, 'session'), { recursive: true });
    fs.mkdirSync(path.join(dir, 'data'), { recursive: true });

    const seed = {
        'banned.json': [],
        'premium.json': [],
        'owner.json': [],
        'warnings.json': {},
        'messageCount.json': { isPublic: true, messageCount: {} },
        'userGroupData.json': { users: [], groups: [], antilink: {}, antibadword: {}, warnings: {}, sudo: [], welcome: {}, goodbye: {}, chatbot: {}, autoReaction: false }
    };
    for (const [name, value] of Object.entries(seed)) {
        const file = path.join(dir, 'data', name);
        if (!fs.existsSync(file)) fs.writeFileSync(file, JSON.stringify(value, null, 2));
    }
    return dir;
}

function entry (uid) {
    uid = String(uid);
    let s = sessions.get(uid);
    if (!s) {
        s = {
            uid,
            dir: dirFor(uid),
            child: null,
            state: 'stopped',
            user: null,
            registered: false,
            since: null,
            lastError: null,
            pairWaiters: [],
            restarts: 0,
            stopping: false
        };
        sessions.set(uid, s);
    }
    return s;
}

function handleEvent (s, ev) {
    switch (ev.type) {
        case 'state':
            s.state = ev.state;
            s.user = ev.user || null;
            s.registered = !!ev.registered;
            if (ev.state === 'open') s.since = Date.now();
            if (ev.reason) s.lastError = ev.reason;
            if (ev.state === 'open') s.restarts = 0;
            break;
        case 'pairing': {
            const w = s.pairWaiters.shift();
            if (w) { clearTimeout(w.timer); w.resolve({ code: ev.code, usedCustom: ev.usedCustom }) }
            break;
        }
        case 'error': {
            if (ev.cmd === 'pair') {
                const w = s.pairWaiters.shift();
                if (w) { clearTimeout(w.timer); w.reject(new Error(ev.message || 'pairing failed')) }
            } else {
                s.lastError = ev.message || 'worker error';
            }
            break;
        }
        case 'fatal':
            s.lastError = ev.message || 'worker crashed';
            break;
        default:
            break;
    }
}

function start (uid) {
    uid = String(uid);
    const s = entry(uid);
    if (s.child && !s.child.killed) return s;

    const dir = ensureDir(uid);
    s.dir = dir;

    // A worker left over from a previous manager still holds the session: stop it first.
    try {
        const pidFile = path.join(dir, 'data', 'worker.pid');
        if (fs.existsSync(pidFile)) {
            const oldPid = Number(fs.readFileSync(pidFile, 'utf8').trim());
            if (oldPid && oldPid !== process.pid) {
                try { process.kill(oldPid, 'SIGTERM'); console.log(`[sessions] cleared stale worker ${oldPid} for ${uid}`) } catch (e) { /* already gone */ }
            }
        }
    } catch (e) { /* ignore */ }
    const logFile = path.join(dir, 'bot.log');
    const out = fs.createWriteStream(logFile, { flags: 'a' });

    const child = spawn(process.execPath, ['--enable-source-maps', WORKER], {
        cwd: dir,
        env: { ...process.env, SESSION_DIR: './session', Y0X_UID: uid },
        stdio: ['pipe', 'pipe', 'pipe']
    });
    s.child = child;
    s.stopping = false;

    let buf = '';
    child.stdout.setEncoding('utf8');
    child.stdout.on('data', (chunk) => {
        buf += chunk;
        let nl;
        while ((nl = buf.indexOf('\n')) >= 0) {
            const line = buf.slice(0, nl);
            buf = buf.slice(nl + 1);
            if (line.startsWith('@@EV ')) {
                try { handleEvent(s, JSON.parse(line.slice(5))) } catch (e) { /* ignore */ }
            } else if (line.trim()) {
                out.write(line + '\n');
            }
        }
    });
    child.stderr.setEncoding('utf8');
    child.stderr.on('data', (chunk) => out.write(chunk));

    child.on('exit', (code, signal) => {
        s.child = null;
        if (s.stopping) { s.state = 'stopped'; return }
        s.lastError = `worker exited (${code || signal})`;
        s.state = 'stopped';
        if (s.restarts < 5) {
            s.restarts += 1;
            const wait = Math.min(30000, 3000 * s.restarts);
            console.log(`[sessions] ${uid} exited, restarting in ${wait}ms`);
            setTimeout(() => { if (!s.stopping) start(uid) }, wait);
        } else {
            console.error(`[sessions] ${uid} keeps exiting; giving up after ${s.restarts} restarts`);
        }
    });

    s.state = 'connecting';
    return s;
}

function stop (uid) {
    const s = sessions.get(String(uid));
    if (!s || !s.child) return;
    s.stopping = true;
    try { s.child.stdin.write(JSON.stringify({ cmd: 'logout' }) + '\n') } catch (e) { /* ignore */ }
    try { s.child.kill('SIGTERM') } catch (e) { /* ignore */ }
    s.child = null;
    s.state = 'stopped';
}

function send (s, obj) {
    if (!s.child || !s.child.stdin.writable) throw new Error('session is not running');
    s.child.stdin.write(JSON.stringify(obj) + '\n');
}

function pair (uid, number, customCode) {
    return new Promise((resolve, reject) => {
        const s = entry(uid);
        if (!s.child) start(uid);
        const timer = setTimeout(() => {
            const i = s.pairWaiters.findIndex(w => w.timer === timer);
            if (i >= 0) s.pairWaiters.splice(i, 1);
            reject(new Error('pairing timed out'));
        }, 150000);
        s.pairWaiters.push({ resolve, reject, timer });
        try {
            send(s, { cmd: 'pair', number, custom: customCode });
        } catch (e) {
            clearTimeout(timer);
            s.pairWaiters.pop();
            reject(e);
        }
    });
}

function restart (uid) {
    const s = entry(uid);
    if (!s.child) { start(uid); return Promise.resolve(true) }
    s.restarts = 0;
    send(s, { cmd: 'restart' });
    return Promise.resolve(true);
}

async function logout (uid) {
    const s = entry(uid);
    if (s.child) {
        try { send(s, { cmd: 'logout' }) } catch (e) { /* ignore */ }
        await new Promise(r => setTimeout(r, 1500));
    }
    s.state = 'loggedout';
    s.user = null;
    s.registered = false;
    try { fs.rmSync(path.join(s.dir, 'session'), { recursive: true, force: true }) } catch (e) { /* ignore */ }
    try { fs.mkdirSync(path.join(s.dir, 'session'), { recursive: true }) } catch (e) { /* ignore */ }
    if (s.child) {
        try { s.child.kill('SIGTERM') } catch (e) { /* ignore */ }
        s.child = null;
    }
    return true;
}

function status (uid) {
    const s = entry(uid);
    return {
        state: s.state,
        user: s.user ? { id: `${s.user}@s.whatsapp.net` } : null,
        registered: s.registered,
        since: s.since,
        lastError: s.lastError
    };
}

/** Same shape the Telegram layer already expects from a session controller. */
function api (uid) {
    return {
        status: () => status(uid),
        requestPairingCode: (number, custom) => pair(uid, number, custom),
        restart: () => restart(uid),
        logout: () => logout(uid),
        uid: String(uid)
    };
}

function register (uid, meta = {}) {
    const reg = loadRegistry();
    reg[String(uid)] = { ...(reg[String(uid)] || {}), ...meta, updatedAt: new Date().toISOString() };
    saveRegistry(reg);
}

function list () {
    return [...sessions.keys()];
}

/** Start every session the registry knows about (the owner always). */
function startAll () {
    const reg = loadRegistry();
    const ids = new Set([OWNER_ID, ...Object.keys(reg)]);
    for (const uid of ids) start(uid);
    return [...ids];
}

function killAll () {
    for (const s of sessions.values()) {
        if (s.child) {
            s.stopping = true;
            try { s.child.kill('SIGTERM') } catch (e) { /* ignore */ }
        }
    }
}

process.on('exit', killAll);
process.on('SIGTERM', () => { killAll(); process.exit(0) });
process.on('SIGINT', () => { killAll(); process.exit(0) });

module.exports = {
    OWNER_ID,
    api,
    start,
    stop,
    startAll,
    register,
    list,
    status,
    dirFor,
    ensureDir,
    loadRegistry
};
