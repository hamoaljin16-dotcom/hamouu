/**
 * Y0X manager.
 *
 * One process per WhatsApp session lives in worker.js; this file starts them,
 * owns the Telegram front-end and serves a small status endpoint. The Telegram
 * side still serves the owner only until the access layer lands; the isolation
 * underneath is what changed.
 */
'use strict';

const http = require('http');
const S = require('./sessions');
const telegram = require('./telegram');

const PORT = Number(process.env.PORT || 8000);

const started = S.startAll();
console.log(`[manager] pid ${process.pid} sessions: ${started.join(', ')}`);

// The owner's own session drives the Telegram front-end for now.
const ownerApi = S.api(S.OWNER_ID);
telegram.start(ownerApi);

http.createServer((req, res) => {
    const owner = S.status(S.OWNER_ID);
    res.writeHead(200, { 'content-type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify({
        app: 'y0x-whatsapp-bot',
        whatsapp: owner.state,
        paired: owner.registered,
        telegram: telegram.enabled ? 'on' : 'off',
        sessions: S.list().length,
        uptimeSeconds: Math.round(process.uptime())
    }));
}).listen(PORT, () => console.log(`HTTP status endpoint on :${PORT}`));

process.on('uncaughtException', (err) => {
    console.error('Uncaught Exception:', err);
});

process.on('unhandledRejection', (err) => {
    console.error('Unhandled Rejection:', err);
});
