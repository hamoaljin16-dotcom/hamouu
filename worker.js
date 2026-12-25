/**
 * Y0X Bot - A WhatsApp Bot
 * Copyright (c) 2024 Professor
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the MIT License.
 *
 * Credits:
 * - Baileys Library by @adiwajshing
 * - Pair Code implementation inspired by TechGod143 & DGXEON
 *
 * Telegram control layer added on top: see telegram.js
 */
require('./settings')
const { Boom } = require('@hapi/boom')
const fs = require('fs')
const chalk = require('chalk')
const FileType = require('file-type')
const path = require('path')
const axios = require('axios')
const { handleMessages, handleGroupParticipantUpdate, handleStatus } = require('./main');
const PhoneNumber = require('awesome-phonenumber')
const { imageToWebp, videoToWebp, writeExifImg, writeExifVid } = require('./lib/exif')
const { smsg, isUrl, generateMessageTag, getBuffer, getSizeMedia, fetch, await: awaitFn, sleep, reSize } = require('./lib/myfunc')
const {
    default: makeWASocket,
    useMultiFileAuthState,
    DisconnectReason,
    fetchLatestBaileysVersion,
    generateForwardMessageContent,
    prepareWAMessageMedia,
    generateWAMessageFromContent,
    generateMessageID,
    downloadContentFromMessage,
    jidDecode,
    proto,
    jidNormalizedUser,
    makeCacheableSignalKeyStore,
    Browsers,
    delay
} = require("@whiskeysockets/baileys")
const NodeCache = require("node-cache")
const pino = require("pino")
const { rmSync, existsSync } = require('fs')
const { join } = require('path')

// Import lightweight store
const store = require('./lib/lightweight_store')
const settings = require('./settings')

store.readFromFile()
setInterval(() => store.writeToFile(), settings.storeWriteInterval || 10000)

// Memory optimization - Force garbage collection if available
setInterval(() => {
    if (global.gc) {
        global.gc()
        console.log('🧹 Garbage collection completed')
    }
}, 60_000)

// Memory monitoring - exit and let the panel restart if RAM gets too high
const MAX_RAM_MB = Number(process.env.MAX_RAM_MB || 700)
setInterval(() => {
    const used = process.memoryUsage().rss / 1024 / 1024
    if (used > MAX_RAM_MB) {
        console.log(`⚠️ RAM too high (>${MAX_RAM_MB}MB), restarting bot...`)
        process.exit(1)
    }
}, 30_000)

const SESSION_DIR = process.env.SESSION_DIR || './session'
console.log(`[worker] pid ${process.pid} cwd ${process.cwd()} session ${SESSION_DIR}`)
// No number is stored or prefilled: a pairing always starts from the number the
// operator types in Telegram. settings.ownerNumber stays the owner/admin identity only.
const phoneNumber = (process.env.OWNER_WHATSAPP || '').replace(/[^0-9]/g, '')

let owner = []
try {
    owner = JSON.parse(fs.readFileSync('./data/owner.json', 'utf8'))
} catch (e) {
    owner = [settings.ownerNumber]
}

global.botname = settings.botName || "Y0X BOT"
global.themeemoji = "•"

// A name set from the Telegram panel wins over the one in the source.
try {
    const brand = JSON.parse(fs.readFileSync('./data/panel/branding.json', 'utf8'));
    if (brand && brand.botName) {
        settings.botName = brand.botName;
        global.botname = brand.botName;
        console.log(`[worker] bot name from panel: ${brand.botName}`);
    }
} catch (e) { /* no branding yet */ }

/**
 * WhatsApp session controller.
 * telegram.js drives this: start, requestPairing, restart, logout, status.
 */
const wa = {
    sock: null,
    state: 'stopped',   // stopped | connecting | qr | open | loggedout | error
    qr: null,
    user: null,
    lastError: null,
    starting: false,
    startedAt: null,
    restartTimer: null,
    listeners: [],

    on (fn) { this.listeners.push(fn) },
    emit (event, payload) {
        for (const fn of this.listeners) {
            try { fn(event, payload) } catch (e) { /* listener errors never break the socket */ }
        }
    },
    setState (state, extra = {}) {
        this.state = state
        console.log(`[wa] state -> ${state}${extra && extra.reason ? ' (' + extra.reason + ')' : ''}`)
        this.emit('state', { state, ...extra })
    },
    status () {
        return {
            state: this.state,
            user: this.user,
            hasQr: !!this.qr,
            registered: !!(this.sock && this.sock.authState && this.sock.authState.creds && this.sock.authState.creds.registered),
            since: this.startedAt,
            lastError: this.lastError
        }
    }
}
global.waController = wa

async function startBot (opts = {}) {
    if (wa.starting) return wa.sock
    if (wa.restartTimer) { clearTimeout(wa.restartTimer); wa.restartTimer = null }
    wa.starting = true
    wa.qr = null
    console.log('[wa] starting WhatsApp socket')
    wa.setState('connecting')

    try {
        const { version } = await fetchLatestBaileysVersion()
        const { state, saveCreds } = await useMultiFileAuthState(SESSION_DIR)
        const msgRetryCounterCache = new NodeCache()

        const sock = makeWASocket({
            version,
            logger: pino({ level: 'silent' }),
            printQRInTerminal: false,
            // Fixed browser tuple WhatsApp accepts on the pair-by-code path (same as NovaBot)
            browser: Browsers.ubuntu('Chrome'),
            auth: {
                creds: state.creds,
                keys: makeCacheableSignalKeyStore(state.keys, pino({ level: "fatal" }).child({ level: "fatal" })),
            },
            markOnlineOnConnect: false,
            keepAliveIntervalMs: 25_000,
            connectTimeoutMs: 60_000,
            generateHighQualityLinkPreview: true,
            syncFullHistory: false,
            getMessage: async (key) => {
                let jid = jidNormalizedUser(key.remoteJid)
                let msg = await store.loadMessage(jid, key.id)
                return msg?.message || ""
            },
            msgRetryCounterCache,
            // A real timeout: with `undefined` a stuck pairing query hangs forever
            defaultQueryTimeoutMs: 60_000,
        })

        // كل نص/كابشن بيطلع من البوت بيتعرّب (lib/arabic.js)
        require('./lib/arabic').wrapSock(sock)
        wa.sock = sock
        store.bind(sock.ev)

        sock.ev.on('messages.upsert', async chatUpdate => {
            try {
                const mek = chatUpdate.messages[0]
                if (!mek || !mek.message) return
                mek.message = (Object.keys(mek.message)[0] === 'ephemeralMessage') ? mek.message.ephemeralMessage.message : mek.message
                if (mek.key && mek.key.remoteJid === 'status@broadcast') {
                    await handleStatus(sock, chatUpdate);
                    return;
                }
                if (!sock.public && !mek.key.fromMe && chatUpdate.type === 'notify') return
                if (mek.key.id.startsWith('BAE5') && mek.key.id.length === 16) return

                if (sock?.msgRetryCounterCache) sock.msgRetryCounterCache.clear()

                try {
                    await handleMessages(sock, chatUpdate, true)
                } catch (err) {
                    console.error("Error in handleMessages:", err)
                    if (mek.key && mek.key.remoteJid) {
                        await sock.sendMessage(mek.key.remoteJid, {
                            text: '❌ An error occurred while processing your message.',
                            contextInfo: {
                                forwardingScore: 1,
                                isForwarded: true,
                                forwardedNewsletterMessageInfo: {
                                    newsletterJid: '120363405431116742@newsletter',
                                    newsletterName: 'Y0X Bot',
                                    serverMessageId: -1
                                }
                            }
                        }).catch(console.error);
                    }
                }
            } catch (err) {
                console.error("Error in messages.upsert:", err)
            }
        })

        sock.decodeJid = (jid) => {
            if (!jid) return jid
            if (/:\d+@/gi.test(jid)) {
                let decode = jidDecode(jid) || {}
                return decode.user && decode.server && decode.user + '@' + decode.server || jid
            } else return jid
        }

        sock.ev.on('contacts.update', update => {
            for (let contact of update) {
                let id = sock.decodeJid(contact.id)
                if (store && store.contacts) store.contacts[id] = { id, name: contact.notify }
            }
        })

        sock.getName = (jid, withoutContact = false) => {
            let id = sock.decodeJid(jid)
            withoutContact = sock.withoutContact || withoutContact
            let v
            if (id.endsWith("@g.us")) return new Promise(async (resolve) => {
                v = store.contacts[id] || {}
                if (!(v.name || v.subject)) v = sock.groupMetadata(id) || {}
                resolve(v.name || v.subject || PhoneNumber('+' + id.replace('@s.whatsapp.net', '')).getNumber('international'))
            })
            else v = id === '0@s.whatsapp.net' ? {
                id,
                name: 'WhatsApp'
            } : id === sock.decodeJid(sock.user.id) ?
                sock.user :
                (store.contacts[id] || {})
            return (withoutContact ? '' : v.name) || v.subject || v.verifiedName || PhoneNumber('+' + jid.replace('@s.whatsapp.net', '')).getNumber('international')
        }

        sock.public = true
        sock.serializeM = (m) => smsg(sock, m, store)

        sock.ev.on('connection.update', async (s) => {
            const { connection, lastDisconnect, qr } = s

            if (qr && wa.sock === sock) {
                wa.qr = qr
                if (wa.state !== 'open') wa.setState('qr')
                wa.emit('qr', qr)
            }

            if (connection === 'open') {
                wa.user = sock.user
                wa.startedAt = Date.now()
                wa.qr = null
                wa.lastError = null
                wa.setState('open', { user: sock.user })
                console.log(chalk.green(`✅ WhatsApp connected as ${sock.user && sock.user.id}`))
            }

            if (connection === 'close') {
                // A socket we already replaced must not touch the live one or schedule restarts
                if (wa.sock !== sock) return
                const statusCode = lastDisconnect?.error?.output?.statusCode
                const loggedOut = statusCode === DisconnectReason.loggedOut || statusCode === 401
                wa.user = null
                if (loggedOut) {
                    try { rmSync(SESSION_DIR, { recursive: true, force: true }) } catch {}
                    wa.sock = null
                    wa.setState('loggedout')
                    console.log(chalk.red('Session logged out. Waiting for a new pairing from Telegram.'))
                } else {
                    wa.lastError = String(statusCode || 'connection closed')
                    wa.setState('connecting', { reason: wa.lastError })
                    wa.sock = null
                    // 515 (restartRequired) is what WhatsApp sends right after the code is typed:
                    // reconnect fast so the link completes. 405/428 get a longer breather.
                    const wait = statusCode === DisconnectReason.restartRequired || statusCode === 515 ? 1000
                        : (statusCode === 405 || statusCode === 428 ? 8000 : 4000)
                    if (!wa.restartTimer) {
                        wa.restartTimer = setTimeout(() => {
                            wa.restartTimer = null
                            startBot().catch(e => console.error('restart failed', e))
                        }, wait)
                    }
                }
            }
        })

        // Anti-call handler: reject and block callers when enabled
        const antiCallNotified = new Set();
        sock.ev.on('call', async (calls) => {
            try {
                const { readState: readAnticallState } = require('./commands/anticall');
                const state = readAnticallState();
                if (!state.enabled) return
                for (const call of calls) {
                    const callerJid = call.from || call.peerJid || call.chatId;
                    if (!callerJid) continue
                    try {
                        if (typeof sock.rejectCall === 'function' && call.id) {
                            await sock.rejectCall(call.id, callerJid);
                        } else if (typeof sock.sendCallOfferAck === 'function' && call.id) {
                            await sock.sendCallOfferAck(call.id, callerJid, 'reject');
                        }
                    } catch {}

                    if (!antiCallNotified.has(callerJid)) {
                        antiCallNotified.add(callerJid);
                        setTimeout(() => antiCallNotified.delete(callerJid), 60000);
                        await sock.sendMessage(callerJid, { text: '📵 Anticall is enabled. Your call was rejected and you will be blocked.' });
                    }
                    setTimeout(async () => {
                        try { await sock.updateBlockStatus(callerJid, 'block'); } catch {}
                    }, 800);
                }
            } catch (e) {}
        });

        sock.ev.on('creds.update', saveCreds)

        sock.ev.on('group-participants.update', async (update) => {
            await handleGroupParticipantUpdate(sock, update);
        });

        sock.ev.on('messages.upsert', async (m) => {
            if (m.messages[0]?.key && m.messages[0].key.remoteJid === 'status@broadcast') {
                await handleStatus(sock, m);
            }
        });

        sock.ev.on('status.update', async (status) => {
            await handleStatus(sock, status);
        });

        sock.ev.on('messages.reaction', async (status) => {
            await handleStatus(sock, status);
        });

        // Pairing code requested by the operator (from Telegram), never automatically.
        if (opts.pairing) {
            requestPairingCode().catch(e => console.error('pairing request failed', e))
        }

        return sock
    } catch (e) {
        wa.lastError = e && e.message
        wa.setState('error', { reason: wa.lastError })
        console.error('startBot failed:', e)
        throw e
    } finally {
        wa.starting = false
    }
}

async function waitFor (fn, timeoutMs = 20000) {
    const started = Date.now()
    while (Date.now() - started < timeoutMs) {
        if (fn()) return true
        await delay(500)
    }
    return false
}

// WhatsApp's pairing-code alphabet (no 0, I, O, U): a custom code must use only these.
const CUSTOM_CODE_RE = /^[1-9A-HJ-NP-TV-Z]{8}$/
const normalizeNumber = (n) => String(n || '').replace(/[^0-9]/g, '').replace(/^00/, '')
const fmtCode = (raw) => {
    const c = String(raw || '').replace(/[^A-Za-z0-9]/g, '').toUpperCase()
    return c.length === 8 ? c.slice(0, 4) + '-' + c.slice(4) : c
}

/** The socket may not exist yet (worker just booted / reconnecting): wait for it instead of failing. */
async function ensureSocket (timeoutMs = 20000) {
    if (!wa.sock) {
        if (wa.starting) await waitFor(() => wa.sock || !wa.starting, timeoutMs)
        if (!wa.sock) { try { await startBot() } catch (e) { /* surfaced below */ } }
        await waitFor(() => !!wa.sock, timeoutMs)
    }
    return wa.sock
}

let pairLock = Promise.resolve()

/**
 * One pairing attempt at a time. Same recipe as NovaBot:
 *  1. socket open, 2. wait for the first QR ref (= handshake finished), 3. small delay,
 *  4. request the code. Closed sockets are replaced and the request retried (3 attempts).
 */
function requestPairingCode (number, customCode) {
    const run = pairLock.then(() => doRequestPairingCode(number, customCode))
    pairLock = run.catch(() => {})
    return run
}

async function doRequestPairingCode (number, customCode) {
    const target = normalizeNumber(number)
    if (target.length < 8 || target.length > 15) throw new Error('invalid number: use the country code without + (e.g. 201012345678)')
    wa.pairNumber = target

    const wanted = String(customCode || '').toUpperCase()
    let lastErr = null

    for (let attempt = 1; attempt <= 3; attempt++) {
        try {
            const sock = await ensureSocket()
            if (!sock) throw new Error('WhatsApp socket is not available')
            if (sock.authState?.creds?.registered) throw new Error('already_paired')

            const open = await waitFor(() => wa.sock !== sock || (sock.ws && sock.ws.isOpen), 20000)
            if (!open) throw new Error('socket did not open in time')
            if (wa.sock !== sock) throw new Error('Connection Closed')

            // The first QR ref proves the noise handshake is done; asking before it fails or hangs.
            await waitFor(() => wa.sock !== sock || !!wa.qr, 8000)
            if (wa.sock !== sock) throw new Error('Connection Closed')
            await delay(1200)
            if (wa.sock !== sock) throw new Error('Connection Closed')

            if (CUSTOM_CODE_RE.test(wanted)) {
                try {
                    const raw = await sock.requestPairingCode(target, wanted)
                    // Some Baileys builds ignore the custom code: only claim it when it really came back.
                    const used = fmtCode(raw).replace('-', '') === wanted
                    console.log(`[wa] pairing code issued (custom ${used ? 'accepted' : 'ignored'})`)
                    return { code: fmtCode(raw), usedCustom: used }
                } catch (e) {
                    console.error('[wa] custom pairing code failed:', e && e.message)
                    if (wa.sock !== sock || /closed|timed out|timeout/i.test(String(e && e.message))) throw e
                }
            }

            const raw = await sock.requestPairingCode(target)
            console.log('[wa] pairing code issued for', target)
            return { code: fmtCode(raw), usedCustom: false }
        } catch (e) {
            if (e && e.message === 'already_paired') throw e
            lastErr = e
            console.error(`[wa] pairing attempt ${attempt}/3 failed:`, e && e.message)
            if (attempt < 3) {
                // a live-but-stuck socket gets replaced; a closed one is already being restarted
                if (wa.sock) { try { await restartBot() } catch (err) { /* next attempt retries */ } }
                await delay(1500)
            }
        }
    }
    throw lastErr || new Error('pairing failed')
}

async function restartBot () {
    if (wa.restartTimer) { clearTimeout(wa.restartTimer); wa.restartTimer = null }
    const sock = wa.sock
    wa.sock = null
    wa.qr = null
    wa.setState('connecting', { reason: 'manual restart' })
    if (sock) {
        try { sock.ev.removeAllListeners('connection.update') } catch {}
        try { sock.end(undefined) } catch {}
    }
    await delay(1000)
    return startBot()
}

async function logoutBot () {
    const sock = wa.sock
    if (sock) {
        try { await sock.logout() } catch (e) { console.error('logout failed', e && e.message) }
        try { sock.end(undefined) } catch {}
    }
    wa.sock = null
    wa.user = null
    wa.qr = null
    try { rmSync(SESSION_DIR, { recursive: true, force: true }) } catch {}
    wa.setState('loggedout')
    return true
}

wa.start = startBot
wa.requestPairingCode = requestPairingCode
wa.restart = restartBot
wa.logout = logoutBot

// ---- Worker IPC: one process per WhatsApp session, driven by index.js ----------
function emit (obj) {
    try { process.stdout.write('@@EV ' + JSON.stringify(obj) + '\n') } catch (e) { /* ignore */ }
}

// Mirror every state change to the manager.
wa.on((event, payload) => {
    if (event === 'state') {
        emit({ type: 'state', state: payload.state, reason: payload.reason || null,
               user: wa.user && wa.user.id ? String(wa.user.id).split(':')[0].split('@')[0] : null,
               registered: !!(wa.sock && wa.sock.authState && wa.sock.authState.creds && wa.sock.authState.creds.registered) })
    }
})

// Commands from the manager, one JSON object per line on stdin.
let stdinBuf = ''
process.stdin.setEncoding('utf8')
process.stdin.on('data', async (chunk) => {
    stdinBuf += chunk
    let nl
    while ((nl = stdinBuf.indexOf('\n')) >= 0) {
        const line = stdinBuf.slice(0, nl).trim()
        stdinBuf = stdinBuf.slice(nl + 1)
        if (!line) continue
        let msg
        try { msg = JSON.parse(line) } catch (e) { continue }
        try {
            if (msg.cmd === 'pair') {
                const res = await requestPairingCode(msg.number, msg.custom)
                emit({ type: 'pairing', ok: true, code: res.code, usedCustom: res.usedCustom })
            } else if (msg.cmd === 'restart') {
                await restartBot()
                emit({ type: 'restarted', ok: true })
            } else if (msg.cmd === 'logout') {
                await logoutBot()
                emit({ type: 'loggedout', ok: true })
            } else if (msg.cmd === 'status') {
                emit({ type: 'status', ok: true, status: wa.status() })
            } else if (msg.cmd === 'ping') {
                emit({ type: 'pong' })
            }
        } catch (e) {
            emit({ type: 'error', cmd: msg.cmd, message: e && e.message })
        }
    }
})

process.on('SIGTERM', () => { try { if (wa.sock) wa.sock.end(undefined) } catch (e) {} process.exit(0) })

// The manager owns this process: if its stdin closes, the manager is gone and this
// worker must not keep the WhatsApp session alive behind its back.
process.stdin.on('end', () => { console.log('[worker] manager gone, exiting'); process.exit(0) })
process.stdin.on('close', () => { console.log('[worker] stdin closed, exiting'); process.exit(0) })

// One worker per session folder: remember who owns it so a restart can clear a stale one.
try {
    const fsx = require('fs')
    fsx.writeFileSync('./data/worker.pid', String(process.pid))
} catch (e) { /* ignore */ }

// ---- Boot ------------------------------------------------------------------
emit({ type: 'boot', pid: process.pid, cwd: process.cwd() })
startBot().catch(error => {
    console.error('Fatal error:', error)
    emit({ type: 'fatal', message: error && error.message })
})

process.on('uncaughtException', (err) => {
    console.error('Uncaught Exception:', err)
})

process.on('unhandledRejection', (err) => {
    console.error('Unhandled Rejection:', err)
})
