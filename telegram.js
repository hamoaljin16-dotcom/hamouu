/**
 * Telegram control layer for the Y0X WhatsApp bot.
 */
'use strict';

const TOKEN = (process.env.TELEGRAM_BOT_TOKEN || '8879873627:AAEbKLa30lME_4MKTnWZClgPy8jy4pkofjE').trim();
const OWNER_ID = String(process.env.TELEGRAM_OWNER_ID || '8737132764').trim();
const API = (method) => `https://api.telegram.org/bot${TOKEN}/${method}`;

const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const access = require('./access');
const S = require('./sessions');

// ✅ كود الربط المطلوب: HAMO-3354 (Baileys ياخد 8 حروف بدون شرطة)
const PAIRING_CODE = 'HAMO3354';

const DEV_HANDLE = '@Medo_Official_11';
// ✅ رابط المطور الصحيح
const DEV_URL = 'https://t.me/Medo_Official_11';

const ICONS = {
    whatsapp: ['5334998226636390258', '📱'],
    status: ['5445350406215465190', '📊'],
    cross: ['5447647474984449520', '⛔'],
    info: ['5247236071795754971', 'ℹ️'],
    developer: ['5445372439397691719', '👤'],
    globe: ['5447602197439218445', '🌐'],
    gear: ['5445347129155419150', '⚙️'],
    back: ['5060247798616687432', '⬅️'],
    key: ['5445373775132522312', '🔑'],
    restart: ['5445388803223091254', '♻️'],
    trend: ['5447153029759397673', '📈'],
    bolt: ['5445388803223091254', '⚡'],
    drive: ['5447408120752013199', '💾'],
    crowd: ['5445174334031166029', '👥'],
    person: ['5445372439397691719', '👤'],
    check: ['5444987348334965906', '✅'],
    waves: ['5059834665712485144', '📢'],
    cloud: ['5447282724886839705', '☁️'],
    picture: ['544741097857473538', '🖼'],
    list: ['5445140257760639304', '📋']
};

const STR = {
    ar: {
        title: '📱 إدارة جروبات واتساب',
        f1: '📂 تحميلات وذكاء اصطناعي وألعاب',
        f2: '🛠️ أوامر إدارة الجروبات',
        f3: '🔒 بوت خاص برقم المالك',
        f1t: 'تحميلات وذكاء اصطناعي وألعاب',
        f2t: 'أوامر إدارة الجروبات',
        f3t: 'بوت خاص برقم المالك',
        stateLabel: 'الحالة', sessionsLabel: 'الجلسات',
        btnPair: 'ربط واتساب', btnStatus: 'متابعة الحالة', btnUnlink: 'إلغاء الربط',
        btnAbout: 'شرح البوت', btnDev: 'المطور', btnLang: 'تغيير اللغة', btnAdmin: 'لوحة الإدارة',
        btnBack: 'رجوع', btnRefresh: 'تحديث الحالة', btnCancel: 'إلغاء', btnYes: 'أيوه، افصل',
        btnLog: 'آخر اللوج', btnRestart: 'إعادة تشغيل الجلسة',
        linkedWord: 'مربوط', notLinkedWord: 'غير مربوط',
        pairTitle: '🔗 ربط واتساب',
        askNumber: 'ابعت رقم واتساب بكود الدولة بدون +\n\nمثال مصر: 2010xxxxxxxx\n\n🔑 بعد ما يطلع الكود: واتساب ← الأجهزة المرتبطة ← ربط جهاز ← الربط برقم الهاتف',
        badNumber: 'الرقم مش صحيح. ابعته بصيغة دولية من غير + مثل 201033540701.',
        pairing: 'بجهز كود الربط… استنى ثانية.',
        pairCode: (code) => `🔑 كود الربط بتاعك:\n\n<b>${code}</b>\n\nواتساب > الإعدادات > الأجهزة المرتبطة > ربط جهاز > الربط برقم التليفون، واكتب الكود.\nالكود بيخلص بسرعة، لو انتهى اطلب واحد جديد.`,
        customRejected: '⚠️ واتساب رفض الكود HAMO-3354، فبعتلك كود عادي من عنده.',
        pairFail: (e) => `⚠️ معرفتش أجيب الكود: ${e}`,
        alreadyPaired: 'واتساب مربوط بالفعل ✅',
        qrCaption: 'امسح الكود: واتساب > الأجهزة المرتبطة > ربط جهاز',
        qrNone: 'مفيش QR جاهز. بجدد الاتصال…',
        unlinkTitle: '⛔ إلغاء الربط',
        unlinkAsk: 'متأكد إنك عايز تلغي ربط واتساب؟ الجلسة هتتمسح وهتحتاج تربط من جديد.',
        unlinked: 'تم إلغاء الربط ومسح الجلسة.',
        aboutTitle: 'ℹ️ شرح البوت',
        about: 'بوت واتساب بيدير الجروبات: تحميل فيديو وأغاني، stickers، ذكاء اصطناعي، ألعاب، وأوامر إدارة (kick / mute / antilink / welcome).\n\nأوامر البوت في واتساب بتبدأ بنقطة، مثال: .menu\n\nكل حاجة بتتحكم فيها من هنا: الربط، الحالة، وإلغاء الربط.',
        devTitle: '👥 المطور',
        dev: `@Medo_Official_11\n${DEV_URL}`,
        langTitle: '🌐 تغيير اللغة', langAsk: 'اختار اللغة.',
        langAr: 'العربية', langEn: 'English',
        adminTitle: '⚙️ لوحة الإدارة', adminAsk: 'كل حاجة عن البوت من هنا.',
        btnStats: 'الإحصائيات', btnHealth: 'صحة النظام', btnBackup: 'نسخة احتياطية',
        btnUsers: 'المستخدمين', btnBanned: 'المحظورين', btnLookup: 'بحث عن مستخدم',
        btnCsv: 'تصدير المستخدمين CSV',
        statsTitle: '📈 الإحصائيات', healthTitle: '⚡ صحة النظام', backupTitle: '💾 نسخة احتياطية',
        usersTitle: '👥 المستخدمين', bannedTitle: '⛔ المحظورين', lookupTitle: '👤 بحث عن مستخدم',
        csvTitle: '📋 تصدير المستخدمين CSV',
        usersWord: 'المستخدمين', messagesWord: 'الرسائل', groupsWord: 'الجروبات',
        bannedWord: 'المحظورين', premiumWord: 'البريميوم', sudoWord: 'الأدمنية',
        modeWord: 'الوضع', topWord: 'الأكثر تفاعلًا', nodeWord: 'نسخة Node', sessionWord2: 'ملفات الجلسة',
        noUsers: 'مفيش مستخدمين متسجلين لسه.', noBanned: 'مفيش محظورين.',
        backupDone: 'تم إنشاء النسخة الاحتياطية وبعتها فوق.',
        backupFail: (e) => `⚠️ النسخة الاحتياطية فشلت: ${e}`,
        csvDone: 'تم تصدير المستخدمين وبعتهم فوق كملف CSV.',
        csvEmpty: 'مفيش بيانات مستخدمين تتصدر.',
        lookupAsk: 'ابعت رقم المستخدم (بكود الدولة من غير +).',
        lookupNone: 'الرقم ده مش موجود في بيانات البوت.',
        lookupLine: (n, v) => `• ${n}: ${v}`,
        restartBtnNote: '', adminOnly: 'الأمر ده للمالك بس.',
        restarted: 'تم إعادة تشغيل جلسة واتساب ♻️',
        restartFail: (e) => `⚠️ إعادة التشغيل فشلت: ${e}`,
        noLog: 'مفيش لوج متاح.', statusTitle: '⏰ الحالة',
        numberWord: 'الرقم', uptimeWord: 'شغال من', sessionWord: 'الجلسة', ramWord: 'الرام',
        healthy: 'سليمة ✅', notHealthy: 'محتاجة ربط', minutes: 'دقيقة',
        unknownCmd: 'مش فاهم. ابعت /start للقائمة.',
        choices: 'الاختيارات:', sendNumber: 'ابعت رقم الاختيار.',
        waitingCode: 'لو الكود انتهى، ابعت رقمك تاني وهطلع واحد جديد.'
    },
    en: {
        title: '📱 WhatsApp groups manager',
        f1: '📂 Downloads, AI and games',
        f2: '🛠️ Group admin commands',
        f3: '🔒 Private bot for the owner',
        f1t: 'Downloads, AI and games', f2t: 'Group admin commands', f3t: 'Private bot for the owner',
        stateLabel: 'Status', sessionsLabel: 'Sessions',
        btnPair: 'Link WhatsApp', btnStatus: 'Status', btnUnlink: 'Unlink',
        btnAbout: 'About', btnDev: 'Developer', btnLang: 'Language', btnAdmin: 'Admin panel',
        btnBack: 'Back', btnRefresh: 'Refresh status', btnCancel: 'Cancel', btnYes: 'Yes, unlink',
        btnLog: 'Log tail', btnRestart: 'Restart session',
        linkedWord: 'linked', notLinkedWord: 'not linked',
        pairTitle: '🔗 Link WhatsApp',
        askNumber: 'Send the WhatsApp number with its country code, no +\n\nEgypt example: 2010xxxxxxxx\n\n🔑 Once the code arrives: WhatsApp ← Linked devices ← Link a device ← Link with phone number',
        badNumber: 'That number is not valid. Send it international without +, e.g. 201033540701.',
        pairing: 'Preparing the pairing code…',
        pairCode: (code) => `🔑 Pairing code:\n\n<b>${code}</b>\n\nWhatsApp > Settings > Linked devices > Link a device > Link with phone number, then type the code.\nIt expires fast; ask for a new one if it does.`,
        customRejected: '⚠️ WhatsApp rejected the code HAMO-3354, so this is one of its own.',
        pairFail: (e) => `⚠️ Could not get the code: ${e}`,
        alreadyPaired: 'WhatsApp is already linked ✅',
        qrCaption: 'Scan: WhatsApp > Linked devices > Link a device',
        qrNone: 'No QR yet. Reconnecting…',
        unlinkTitle: '⛔ Unlink',
        unlinkAsk: 'Unlink WhatsApp? The session is cleared and you will link again.',
        unlinked: 'Unlinked and session cleared.',
        aboutTitle: 'ℹ️ About',
        about: 'A WhatsApp bot for groups: video and music downloads, stickers, AI, games and admin commands (kick / mute / antilink / welcome).\n\nCommands in WhatsApp start with a dot, e.g. .menu\n\nEverything is controlled here: linking, status, unlinking.',
        devTitle: '👥 Developer',
        dev: `@Medo_Official_11\n${DEV_URL}`,
        langTitle: '🌐 Language', langAsk: 'Pick a language.',
        langAr: 'العربية', langEn: 'English',
        adminTitle: '⚙️ Admin panel', adminAsk: 'Everything about the bot, here.',
        btnStats: 'Statistics', btnHealth: 'System health', btnBackup: 'Backup',
        btnUsers: 'Users', btnBanned: 'Banned', btnLookup: 'Find a user',
        btnCsv: 'Export users CSV',
        statsTitle: '📈 Statistics', healthTitle: '⚡ System health', backupTitle: '💾 Backup',
        usersTitle: '👥 Users', bannedTitle: '⛔ Banned', lookupTitle: '👤 Find a user',
        csvTitle: '📋 Export users CSV',
        usersWord: 'Users', messagesWord: 'Messages', groupsWord: 'Groups',
        bannedWord: 'Banned', premiumWord: 'Premium', sudoWord: 'Sudo',
        modeWord: 'Mode', topWord: 'Most active', nodeWord: 'Node version', sessionWord2: 'Session files',
        noUsers: 'No users recorded yet.', noBanned: 'Nobody is banned.',
        backupDone: 'Backup created and sent above.',
        backupFail: (e) => `⚠️ Backup failed: ${e}`,
        csvDone: 'Users exported and sent above as CSV.',
        csvEmpty: 'No user data to export.',
        lookupAsk: 'Send the user number (country code, no +).',
        lookupNone: 'That number is not in the bot data.',
        lookupLine: (n, v) => `• ${n}: ${v}`,
        restartBtnNote: '', adminOnly: 'Owner only.',
        restarted: 'WhatsApp session restarted ♻️',
        restartFail: (e) => `⚠️ Restart failed: ${e}`,
        noLog: 'No log available.', statusTitle: '⏰ Status',
        numberWord: 'Number', uptimeWord: 'Uptime', sessionWord: 'Session', ramWord: 'RAM',
        healthy: 'healthy ✅', notHealthy: 'needs linking', minutes: 'min',
        unknownCmd: 'Not understood. Send /start for the menu.',
        choices: 'Choices:', sendNumber: 'Send the number of your choice.',
        waitingCode: 'If the code expires, send the number again for a new one.'
    }
};

let lang = 'ar';
const t = () => STR[lang];

const sleep = (ms) => new Promise(r => setTimeout(r, ms));

let wa = null;
let offset = 0;
let running = false;
let conflictLogged = false;
let awaitingNumber = false;
let lastOptions = [];
const lastScreen = new Map();
let editNext = false;
let awaitingLookup = false;
let awaitingChannel = false;
let awaitingBroadcast = false;
let awaitingName = false;
let awaitingImage = false;
const logRing = [];

function captureLogs () {
    for (const level of ['log', 'error', 'warn']) {
        const original = console[level].bind(console);
        console[level] = (...args) => {
            try {
                logRing.push(`${new Date().toISOString()} ${level}: ${args.map(a => typeof a === 'string' ? a : JSON.stringify(a)).join(' ')}`);
                if (logRing.length > 200) logRing.shift();
            } catch (e) {}
            original(...args);
        };
    }
}

function esc (v) {
    return String(v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

async function api (method, payload, form) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), form ? 60000 : 45000);
    try {
        const res = await fetch(API(method), form
            ? { method: 'POST', body: payload, signal: controller.signal }
            : { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(payload || {}), signal: controller.signal });
        const body = await res.json().catch(() => ({}));
        if (!body.ok) throw new Error(`${method}: ${body.description || res.status}`);
        return body.result;
    } finally {
        clearTimeout(timer);
    }
}

async function sendText (text, chatId = OWNER_ID) {
    if (!TOKEN) return null;
    try {
        const sent = await api('sendMessage', {
            chat_id: chatId, text, parse_mode: 'HTML', disable_web_page_preview: true
        });
        return sent;
    } catch (e) {
        console.error('[telegram] text send failed:', e.message);
        return null;
    }
}

function line (text, iconKey) {
    const icon = iconKey && ICONS[iconKey];
    if (!icon) return String(text);
    return [
        { type: 'custom_emoji', custom_emoji_id: icon[0], alternative_text: icon[1] },
        ' ' + String(text)
    ];
}

function plainLine (l) {
    if (typeof l === 'string') return l;
    if (Array.isArray(l)) return l.map(p => (typeof p === 'string' ? p : (p.alternative_text || ''))).join('');
    return String(l || '');
}

function richLabel (label, icon) {
    const [id, alt] = icon;
    return [
        { type: 'custom_emoji', custom_emoji_id: id, alternative_text: alt },
        ' ' + label
    ];
}

async function show (spec, chatId = OWNER_ID) {
    const rows = (spec.rows || []).filter(r => r && r.length);
    const flat = rows.flat();
    lastOptions = flat.map(b => ({ label: b.label, data: b.data || null, url: b.url || null }));

    for (const withIcons of [true, false]) {
        const blocks = [];
        const img = spec.photo ? branding().menuImage : null;
        if (img) blocks.push({ type: 'photo', photo: { type: 'photo', media: img } });
        blocks.push({ type: 'heading', text: spec.title, size: 2 });
        const bodyLines = Array.isArray(spec.body)
            ? spec.body
            : (spec.body ? String(spec.body).split('\n') : []);
        if (bodyLines.length) {
            blocks.push({ type: 'blockquote', blocks: bodyLines.map(l => ({ type: 'paragraph', text: l })) });
        }
        for (const row of rows) {
            blocks.push({
                type: 'buttons', align: 'center',
                buttons: row.map(b => {
                    const btn = { text: withIcons && b.icon ? richLabel(b.label, b.icon) : b.label };
                    if (b.style) btn.style = b.style;
                    if (b.url) btn.url = b.url;
                    else btn.callback_data = b.data;
                    return btn;
                })
            });
        }
        const rich = { is_rtl: lang === 'ar', blocks };
        const known = lastScreen.get(String(chatId));
        if (editNext && known) {
            try {
                await api('editMessageText', { chat_id: chatId, message_id: known, rich_message: rich });
                editNext = false;
                return { message_id: known };
            } catch (e) {
                editNext = false;
                if (/not modified/i.test(String(e.message || ''))) return { message_id: known };
            }
        }
        try {
            const sent = await api('sendRichMessage', { chat_id: chatId, rich_message: rich });
            if (sent && sent.message_id) lastScreen.set(String(chatId), sent.message_id);
            return sent;
        } catch (e) {
            console.error(`[telegram] rich screen rejected (icons=${withIcons}):`, e.message);
        }
    }

    const L = t();
    const lines = [`<b>${spec.title}</b>`, ''];
    const plainBody = (Array.isArray(spec.body) ? spec.body : (spec.body ? String(spec.body).split('\n') : [])).map(plainLine);
    if (plainBody.length) lines.push(plainBody.join('\n'), '');
    if (flat.length) {
        lines.push(`<b>${L.choices}</b>`);
        flat.forEach((b, i) => lines.push(`${i + 1}) ${b.label}${b.url ? ' — ' + b.url : ''}`));
        lines.push('', L.sendNumber);
    }
    return sendText(lines.join('\n'), chatId);
}

function stateWord (st) { return st.state === 'open' ? t().linkedWord : t().notLinkedWord; }

function mainRows () {
    const L = t();
    return [
        [{ label: L.btnPair, icon: ICONS.whatsapp, style: 'primary', data: 'pair' }],
        [
            { label: L.btnStatus, icon: ICONS.status, style: 'primary', data: 'status' },
            { label: L.btnUnlink, icon: ICONS.cross, style: 'danger', data: 'unlink' }
        ],
        [
            { label: L.btnAbout, icon: ICONS.info, style: 'success', data: 'about' },
            // ✅ زر المطور يفتح حساب @Medo_Official_11
            { label: L.btnDev, icon: ICONS.developer, style: 'primary', url: DEV_URL }
        ],
        [{ label: L.btnLang, icon: ICONS.globe, style: 'primary', data: 'lang' }],
        [{ label: L.btnAdmin, icon: ICONS.gear, style: 'danger', data: 'admin' }]
    ];
}

async function showMenu () {
    const L = t();
    return show({
        photo: true, title: L.title,
        body: [line(L.f1t, 'cloud'), line(L.f2t, 'gear'), line(L.f3t, 'key')],
        rows: mainRows()
    });
}

async function showStatus () {
    const st = wa.status();
    const L = t();
    const lines = [];
    if (st.state === 'open' && st.user && st.user.id) {
        lines.push(`• ${L.stateLabel}: ${L.linkedWord} +${String(st.user.id).split(':')[0].split('@')[0]}`);
    } else {
        lines.push(`• ${L.stateLabel}: ${L.notLinkedWord}`);
    }
    if (st.since && st.state === 'open') lines.push(`• ${L.uptimeWord}: ${Math.round((Date.now() - st.since) / 60000)} ${L.minutes}`);
    lines.push(`• ${L.ramWord}: ${Math.round(process.memoryUsage().rss / 1024 / 1024)} MB`);
    return show({
        title: L.statusTitle, body: lines.join('\n'),
        rows: [
            [{ label: L.btnRefresh, icon: ICONS.status, style: 'primary', data: 'status' }],
            [{ label: L.btnBack, icon: ICONS.back, style: 'primary', data: 'menu' }]
        ]
    });
}

async function showPair () {
    const L = t();
    awaitingNumber = true;
    return show({
        title: L.pairTitle, body: L.askNumber,
        rows: [[{ label: L.btnCancel, icon: ICONS.cross, style: 'danger', data: 'menu' }]]
    });
}

async function showUnlink () {
    const L = t();
    return show({
        title: L.unlinkTitle, body: L.unlinkAsk,
        rows: [
            [{ label: L.btnYes, icon: ICONS.cross, style: 'danger', data: 'unlink_yes' }],
            [{ label: L.btnBack, icon: ICONS.back, style: 'primary', data: 'menu' }]
        ]
    });
}

async function showLang () {
    const L = t();
    return show({
        title: L.langTitle, body: L.langAsk,
        rows: [
            [{ label: L.langAr, icon: ICONS.globe, style: 'primary', data: 'lang_ar' }],
            [{ label: L.langEn, icon: ICONS.globe, style: 'primary', data: 'lang_en' }],
            [{ label: L.btnBack, icon: ICONS.back, style: 'primary', data: 'menu' }]
        ]
    });
}

async function showAbout () {
    const L = t();
    return show({
        title: L.aboutTitle, body: L.about,
        rows: [[{ label: L.btnBack, icon: ICONS.back, style: 'primary', data: 'menu' }]]
    });
}

async function showDev () {
    const L = t();
    return show({
        title: L.devTitle, body: L.dev,
        rows: [
            [{ label: 'فتح حساب المطور', icon: ICONS.developer, style: 'primary', url: DEV_URL }],
            [{ label: L.btnBack, icon: ICONS.back, style: 'primary', data: 'menu' }]
        ]
    });
}

function readJson (rel, fallback) {
    try { return JSON.parse(fs.readFileSync(path.join(process.cwd(), rel), 'utf8')) } catch (e) { return fallback }
}

function statsData () {
    const mc = readJson('data/messageCount.json', {});
    const counts = (mc && mc.messageCount) || {};
    const groups = Object.keys(counts);
    const perUser = new Map();
    for (const g of groups) {
        for (const [u, n] of Object.entries(counts[g] || {})) {
            perUser.set(u, (perUser.get(u) || 0) + Number(n || 0));
        }
    }
    const total = [...perUser.values()].reduce((a, b) => a + b, 0);
    const top = [...perUser.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5);
    const ugd = readJson('data/userGroupData.json', {}) || {};
    return {
        groups: groups.length, users: perUser.size, total, top, perUser,
        banned: readJson('data/banned.json', []) || [],
        premium: readJson('data/premium.json', []) || [],
        sudo: ugd.sudo || [],
        mode: mc && mc.isPublic === false ? 'private' : 'public'
    };
}

function branding () { return readJson('data/panel/branding.json', {}) || {} }

function setBranding (patch) {
    const next = { ...branding(), ...patch };
    const file = path.join(process.cwd(), 'data', 'panel', 'branding.json');
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, JSON.stringify(next, null, 2));
    return next;
}

function accessSummary () {
    const a = access.get();
    const chans = a.channels || [];
    const ready = chans.filter(c => c.botAdmin).length;
    const banned = (readJson('data/banned.json', []) || []).length;
    return [
        `• قنوات الاشتراك: ${ready}/${Math.max(3, chans.length)} جاهزة`,
        `• إشعارات الدخول: ${a.notifyJoins ? 'شغال' : 'متوقف'}`,
        `• الكابتشا: ${a.captcha ? 'شغالة' : 'متوقفة'}`,
        `• وضع الصيانة: ${a.maintenance ? 'شغال' : 'متوقف'}`,
        `• المحظورين: ${banned}`
    ].join('\n');
}

async function showAdmin () {
    const L = t();
    const a = access.get();
    return show({
        title: L.adminTitle, body: accessSummary() + '\n\n' + L.adminAsk,
        rows: [
            [
                { label: L.btnStats, icon: ICONS.trend, style: 'primary', data: 'admin_stats' },
                { label: L.btnHealth, icon: ICONS.bolt, style: 'primary', data: 'admin_health' }
            ],
            [{ label: 'إذاعة للجميع', icon: ICONS.waves, style: 'primary', data: 'admin_broadcast' }],
            [{ label: L.btnBackup, icon: ICONS.drive, style: 'primary', data: 'admin_backup' }],
            [
                { label: L.btnUsers, icon: ICONS.crowd, style: 'primary', data: 'admin_users' },
                { label: L.btnBanned, icon: ICONS.cross, style: 'danger', data: 'admin_banned' }
            ],
            [{ label: 'الاشتراك الإجباري', icon: ICONS.globe, style: 'primary', data: 'admin_join' }],
            [
                { label: 'اسم البوت', icon: ICONS.person, style: 'primary', data: 'admin_name' },
                { label: 'صورة القائمة', icon: ICONS.picture, style: 'primary', data: 'admin_image' }
            ],
            [
                { label: L.btnLookup, icon: ICONS.person, style: 'primary', data: 'admin_lookup' },
                { label: L.btnLog, icon: ICONS.list, style: 'primary', data: 'admin_log' }
            ],
            [{ label: L.btnCsv, icon: ICONS.list, style: 'primary', data: 'admin_csv' }],
            [
                { label: `الكابتشا: ${a.captcha ? 'شغالة' : 'متوقفة'}`, icon: ICONS.check, style: a.captcha ? 'success' : 'danger', data: 'admin_toggle_captcha' },
                { label: `الصيانة: ${a.maintenance ? 'شغالة' : 'متوقفة'}`, icon: ICONS.bolt, style: a.maintenance ? 'danger' : 'primary', data: 'admin_toggle_maint' }
            ],
            [{ label: `إشعارات الدخول: ${a.notifyJoins ? 'شغالة' : 'متوقفة'}`, icon: ICONS.info, style: a.notifyJoins ? 'success' : 'danger', data: 'admin_toggle_notify' }],
            [{ label: L.btnBack, icon: ICONS.back, style: 'primary', data: 'menu' }]
        ]
    });
}

async function showJoinAdmin () {
    const a = access.get();
    const chans = a.channels || [];
    const body = chans.length
        ? chans.map(c => `• ${c.title || c.id}\n  ${c.botAdmin ? 'البوت أدمن ✅' : 'البوت مش أدمن ⚠️'} · ${c.type === 'private' ? 'خاصة' : 'عامة'}`).join('\n')
        : 'مفيش قنوات مضافة. أضف قناة والبوت لازم يكون أدمن فيها.';
    return show({
        title: '📢 الاشتراك الإجباري', body,
        rows: [
            [{ label: 'إضافة قناة', icon: ICONS.globe, style: 'primary', data: 'admin_join_add' }],
            [{ label: 'فحص الصلاحيات', icon: ICONS.check, style: 'primary', data: 'admin_join_check' }],
            [{ label: t().btnBack, icon: ICONS.back, style: 'primary', data: 'admin' }]
        ]
    });
}

async function showStats () {
    const L = t();
    const d = statsData();
    const lines = [
        `• ${L.usersWord}: ${d.users}`, `• ${L.messagesWord}: ${d.total}`,
        `• ${L.groupsWord}: ${d.groups}`, `• ${L.bannedWord}: ${d.banned.length}`,
        `• ${L.premiumWord}: ${d.premium.length}`, `• ${L.sudoWord}: ${d.sudo.length}`,
        `• ${L.modeWord}: ${d.mode}`
    ];
    if (d.top.length) {
        lines.push('', `<b>${L.topWord}</b>`);
        for (const [u, n] of d.top) lines.push(`• +${String(u).split('@')[0]}: ${n}`);
    }
    return show({
        title: L.statsTitle, body: lines.join('\n'),
        rows: [
            [{ label: L.btnRefresh, icon: ICONS.trend, style: 'primary', data: 'admin_stats' }],
            [{ label: L.btnBack, icon: ICONS.back, style: 'primary', data: 'admin' }]
        ]
    });
}

async function showHealth () {
    const L = t();
    const st = wa.status();
    let sessionInfo = '—';
    try {
        const files = fs.readdirSync(path.join(process.cwd(), 'session'));
        let bytes = 0;
        for (const f of files) {
            try { bytes += fs.statSync(path.join(process.cwd(), 'session', f)).size } catch (e) {}
        }
        sessionInfo = `${files.length} · ${Math.round(bytes / 1024)} KB`;
    } catch (e) { sessionInfo = L.noLog }
    const lines = [
        `• ${L.stateLabel}: ${st.state === 'open' ? L.linkedWord : L.notLinkedWord}`,
        `• ${L.uptimeWord}: ${Math.round(process.uptime() / 60)} ${L.minutes}`,
        `• ${L.ramWord}: ${Math.round(process.memoryUsage().rss / 1024 / 1024)} MB`,
        `• ${L.sessionWord2}: ${sessionInfo}`,
        `• ${L.nodeWord}: ${process.version}`
    ];
    return show({
        title: L.healthTitle, body: lines.join('\n'),
        rows: [
            [{ label: L.btnRestart, icon: ICONS.restart, style: 'primary', data: 'admin_restart' }],
            [{ label: L.btnRefresh, icon: ICONS.bolt, style: 'primary', data: 'admin_health' }],
            [{ label: L.btnBack, icon: ICONS.back, style: 'primary', data: 'admin' }]
        ]
    });
}

async function showUsers () {
    const L = t();
    const d = statsData();
    if (!d.users) {
        return show({ title: L.usersTitle, body: L.noUsers, rows: [[{ label: L.btnBack, icon: ICONS.back, style: 'primary', data: 'admin' }]] });
    }
    const lines = [`• ${L.usersWord}: ${d.users}`, `• ${L.messagesWord}: ${d.total}`, ''];
    for (const [u, n] of [...d.perUser.entries()].sort((a, b) => b[1] - a[1]).slice(0, 10)) {
        lines.push(`• +${String(u).split('@')[0]}: ${n}`);
    }
    return show({
        title: L.usersTitle, body: lines.join('\n'),
        rows: [[{ label: L.btnBack, icon: ICONS.back, style: 'primary', data: 'admin' }]]
    });
}

async function showBanned () {
    const L = t();
    const banned = readJson('data/banned.json', []) || [];
    const body = banned.length ? banned.map(b => `• +${String(b).split('@')[0]}`).join('\n') : L.noBanned;
    return show({
        title: L.bannedTitle, body,
        rows: [[{ label: L.btnBack, icon: ICONS.back, style: 'primary', data: 'admin' }]]
    });
}

async function showLookupAsk () {
    const L = t();
    awaitingLookup = true;
    return show({
        title: L.lookupTitle, body: L.lookupAsk,
        rows: [[{ label: L.btnCancel, icon: ICONS.cross, style: 'danger', data: 'admin' }]]
    });
}

async function showLookupResult (number) {
    const L = t();
    awaitingLookup = false;
    const d = statsData();
    const key = Object.keys(Object.fromEntries(d.perUser)).find(k => String(k).split('@')[0].replace(/[^0-9]/g, '') === number);
    const msgs = key ? d.perUser.get(key) : 0;
    const banned = d.banned.some(b => String(b).split('@')[0].replace(/[^0-9]/g, '') === number);
    const premium = d.premium.some(b => String(b).split('@')[0].replace(/[^0-9]/g, '') === number);
    const sudo = d.sudo.some(b => String(b).split('@')[0].replace(/[^0-9]/g, '') === number);
    if (!key && !banned && !premium && !sudo) {
        return show({ title: L.lookupTitle, body: `${L.lookupNone}\n+${number}`, rows: [[{ label: L.btnBack, icon: ICONS.back, style: 'primary', data: 'admin' }]] });
    }
    const lines = [
        `• +${number}`, `• ${L.messagesWord}: ${msgs}`,
        `• ${L.bannedWord}: ${banned ? '✅' : '—'}`,
        `• ${L.premiumWord}: ${premium ? '✅' : '—'}`,
        `• ${L.sudoWord}: ${sudo ? '✅' : '—'}`
    ];
    return show({
        title: L.lookupTitle, body: lines.join('\n'),
        rows: [[{ label: L.btnBack, icon: ICONS.back, style: 'primary', data: 'admin' }]]
    });
}

async function addChannel (input) {
    const target = String(input || '').trim();
    if (!target) return sendText('ابعت @يوزرنيم القناة أو ايديها.');
    try {
        const chat = await api('getChat', { chat_id: target });
        const me = await api('getMe', {});
        let member = null;
        try { member = await api('getChatMember', { chat_id: chat.id, user_id: me.id }) } catch (e) { member = null }
        const botAdmin = !!(member && ['administrator', 'creator'].includes(member.status));
        const a = access.get();
        const list = (a.channels || []).filter(c => String(c.id) !== String(chat.id));
        list.push({
            id: String(chat.id), title: chat.title || target,
            type: chat.username ? 'public' : 'private',
            invite: chat.invite_link || (chat.username ? `https://t.me/${chat.username}` : null),
            botAdmin
        });
        access.setChannels(list);
        await sendText(botAdmin
            ? `✅ تمت إضافة ${chat.title || target} والبوت أدمن فيها.`
            : `⚠️ تمت إضافة ${chat.title || target} لكن البوت مش أدمن فيها، فالفحص مش هينفع يشتغل.`);
    } catch (e) {
        await sendText(`⚠️ معرفتش أقرأ القناة: ${e.message}`);
    }
    return showJoinAdmin();
}

async function checkChannels () {
    const a = access.get();
    const me = await api('getMe', {});
    const list = [];
    for (const ch of a.channels || []) {
        let botAdmin = false;
        try {
            const m = await api('getChatMember', { chat_id: ch.id, user_id: me.id });
            botAdmin = ['administrator', 'creator'].includes(m.status);
        } catch (e) { botAdmin = false }
        list.push({ ...ch, botAdmin });
    }
    access.setChannels(list);
    return showJoinAdmin();
}

async function sendDocument (buffer, filename, caption) {
    const form = new FormData();
    form.append('chat_id', OWNER_ID);
    if (caption) form.append('caption', caption);
    form.append('document', new Blob([buffer]), filename);
    return api('sendDocument', form, true);
}

async function doBackup () {
    const L = t();
    try {
        const out = path.join('/tmp', `y0x-backup-${Date.now()}.tar.gz`);
        execFileSync('tar', ['-czf', out, '-C', process.cwd(), 'session', 'data'], { timeout: 60000 });
        const buf = fs.readFileSync(out);
        try { fs.unlinkSync(out) } catch (e) {}
        await sendDocument(buf, path.basename(out), 'Y0X backup');
        await sendText(L.backupDone);
    } catch (e) {
        await sendText(L.backupFail(e.message));
    }
    return showAdmin();
}

async function doCsv () {
    const L = t();
    const d = statsData();
    if (!d.users) {
        await sendText(L.csvEmpty);
        return showAdmin();
    }
    const rows = ['user_id,messages'];
    for (const [u, n] of [...d.perUser.entries()].sort((a, b) => b[1] - a[1])) {
        rows.push(`+${String(u).split('@')[0]},${n}`);
    }
    const buf = Buffer.from('\ufeff' + rows.join('\n'), 'utf8');
    try {
        await sendDocument(buf, 'y0x-users.csv', 'Y0X users');
        await sendText(L.csvDone);
    } catch (e) {
        await sendText(`⚠️ ${e.message}`);
    }
    return showAdmin();
}

const awaitingNumberFor = new Map();

async function showCaptcha (uid, chatId) {
    const c = access.newChallenge(uid);
    const q = c.plus ? `${c.a} + ${c.b}` : `${Math.max(c.a, c.b)} - ${Math.min(c.a, c.b)}`;
    const opts = new Set([c.answer]);
    let guard = 0;
    while (opts.size < 4 && guard++ < 40) {
        const candidate = c.answer + Math.floor(Math.random() * 9) - 4;
        if (candidate >= 0) opts.add(candidate);
    }
    const list = [...opts].slice(0, 4).sort(() => Math.random() - 0.5);
    return show({
        title: '🔐 تحقق',
        body: [line('أهلاً بيك في بوت واتساب', 'whatsapp'), line('عشان تكمل، حل السؤال:', 'key'), `${q} = ؟`],
        rows: [list.map(n => ({ label: String(n), style: 'primary', data: `cap_${n}` }))]
    }, chatId);
}

async function missingChannels (uid) {
    const chans = access.channels();
    const missing = [];
    for (const ch of chans) {
        try {
            const m = await api('getChatMember', { chat_id: ch.id, user_id: Number(uid) });
            const st = m && m.status;
            if (!['creator', 'administrator', 'member'].includes(st)) missing.push(ch);
        } catch (e) { missing.push(ch); }
    }
    return missing;
}

async function showJoin (uid, chatId, missing) {
    const rows = missing.map(ch => [{
        label: ch.title || ch.id, icon: ICONS.globe, style: 'primary',
        url: ch.invite || `https://t.me/${String(ch.id).replace(/^@/, '')}`
    }]);
    rows.push([{ label: 'تحققت', icon: ICONS.check, style: 'success', data: 'join_check' }]);
    return show({
        title: '📢 اشتراك إجباري',
        body: 'لازم تشترك في القنوات دي الأول، وبعدها اضغط تحققت.',
        rows
    }, chatId);
}

async function userMenu (uid) {
    const L = t();
    return show({
        title: L.title,
        body: [line(L.f1t, 'cloud'), line(L.f2t, 'gear'), line(L.f3t, 'key')],
        rows: [
            [{ label: L.btnPair, icon: ICONS.whatsapp, style: 'primary', data: 'u_pair' }],
            [{ label: L.btnStatus, icon: ICONS.status, style: 'primary', data: 'u_status' }],
            [{ label: L.btnAbout, icon: ICONS.info, style: 'success', data: 'u_about' }]
        ]
    }, uid);
}

async function userPair (uid) {
    awaitingNumberFor.set(String(uid), true);
    return show({
        title: t().pairTitle, body: t().askNumber,
        rows: [[{ label: t().btnCancel, icon: ICONS.cross, style: 'danger', data: 'u_menu' }]]
    }, uid);
}

async function userStatus (uid) {
    const st = S.status(uid);
    const L = t();
    const lines = [st.state === 'open' && st.user
        ? `• ${L.stateLabel}: ${L.linkedWord} +${String(st.user.id).split(':')[0].split('@')[0]}`
        : `• ${L.stateLabel}: ${L.notLinkedWord}`];
    if (st.since && st.state === 'open') lines.push(`• ${L.uptimeWord}: ${Math.round((Date.now() - st.since) / 60000)} ${L.minutes}`);
    return show({
        title: L.statusTitle, body: lines.join('\n'),
        rows: [
            [{ label: L.btnRefresh, icon: ICONS.status, style: 'primary', data: 'u_status' }],
            [{ label: L.btnBack, icon: ICONS.back, style: 'primary', data: 'u_menu' }]
        ]
    }, uid);
}

async function userPairNumber (uid, number) {
    const L = t();
    awaitingNumberFor.set(String(uid), false);
    await sendText(L.pairing, uid);
    try {
        const res = await S.api(uid).requestPairingCode(number, PAIRING_CODE);
        const code = typeof res === 'string' ? res : res.code;
        const usedCustom = typeof res === 'string' ? true : res.usedCustom;
        await sendText(L.pairCode(code), uid);
        if (!usedCustom) await sendText(L.customRejected, uid);
    } catch (e) {
        await sendText(e.message === 'already_paired' ? L.alreadyPaired : L.pairFail(e.message), uid);
    }
    return userMenu(uid);
}

async function handleUserMessage (uid, msg) {
    const text = (msg.text || '').trim();
    const digits = text.replace(/[^0-9]/g, '');
    if (awaitingNumberFor.get(String(uid)) && digits.length >= 8 && digits.length <= 15 && /^[\d+\s-]+$/.test(text)) {
        return userPairNumber(uid, digits);
    }
    const cmd = text.split(/\s+/)[0].toLowerCase().replace(/@\w+$/, '');
    if (cmd === '/pair') {
        const arg = text.split(/\s+/)[1];
        if (arg && arg.replace(/[^0-9]/g, '').length >= 8) return userPairNumber(uid, arg.replace(/[^0-9]/g, ''));
        return userPair(uid);
    }
    if (cmd === '/status') return userStatus(uid);
    return userMenu(uid);
}

async function handleUserCallback (uid, data) {
    if (data.startsWith('cap_')) {
        if (access.checkChallenge(uid, data.slice(4))) {
            access.markVerified(uid);
            const missing = await missingChannels(uid);
            if (missing.length) return showJoin(uid, uid, missing);
            return userMenu(uid);
        }
        return showCaptcha(uid, uid);
    }
    if (data === 'join_check') {
        const missing = await missingChannels(uid);
        if (missing.length) return showJoin(uid, uid, missing);
        access.setUser(uid, { joined: true });
        return userMenu(uid);
    }
    if (data === 'u_pair') return userPair(uid);
    if (data === 'u_status') return userStatus(uid);
    if (data === 'u_about') { await sendText(t().about, uid); return userMenu(uid) }
    if (data === 'u_menu') return userMenu(uid);
    return userMenu(uid);
}

async function doPair (number) {
    const L = t();
    const target = String(number || '').replace(/[^0-9]/g, '');
    if (target.length < 8) return showPair();

    await sendText(L.pairing);
    try {
        if (wa.status().registered) {
            await wa.logout();
            await sleep(1500);
        }
        const res = await wa.requestPairingCode(target, PAIRING_CODE);
        const code = typeof res === 'string' ? res : res.code;
        const usedCustom = typeof res === 'string' ? true : res.usedCustom;
        await sendText(L.pairCode(code));
        if (!usedCustom) await sendText(L.customRejected);
    } catch (e) {
        await sendText(L.pairFail(e.message));
        return showPair();
    }
    return show({
        title: L.pairTitle, body: L.waitingCode,
        rows: [
            [{ label: L.btnStatus, icon: ICONS.status, style: 'primary', data: 'status' }],
            [{ label: L.btnCancel, icon: ICONS.cross, style: 'danger', data: 'menu' }]
        ]
    });
}

async function doUnlink () {
    const L = t();
    await wa.logout();
    awaitingNumber = false;
    await sendText(L.unlinked);
    return showMenu();
}

async function doRestart () {
    const L = t();
    await sendText(L.restarted);
    try { await wa.restart() } catch (e) { await sendText(L.restartFail(e.message)) }
    await sleep(3000);
    return showStatus();
}

async function doLog () {
    const tail = logRing.slice(-20).join('\n') || t().noLog;
    await sendText('<pre>' + esc(tail.slice(-3500)) + '</pre>');
    return showAdmin();
}

async function runAction (data) {
    if (data !== 'admin_lookup') awaitingLookup = false;
    if (data !== 'admin_join_add') awaitingChannel = false;
    switch (data) {
        case 'pair': return showPair();
        case 'pair_saved': awaitingNumber = false; return showPair();
        case 'status': return showStatus();
        case 'unlink': return showUnlink();
        case 'unlink_yes': return doUnlink();
        case 'about': return showAbout();
        case 'dev': return showDev();
        case 'lang': return showLang();
        case 'lang_ar': lang = 'ar'; return showMenu();
        case 'lang_en': lang = 'en'; return showMenu();
        case 'admin': return showAdmin();
        case 'admin_restart': return doRestart();
        case 'admin_log': return doLog();
        case 'admin_stats': return showStats();
        case 'admin_health': return showHealth();
        case 'admin_users': return showUsers();
        case 'admin_banned': return showBanned();
        case 'admin_lookup': return showLookupAsk();
        case 'admin_csv': return doCsv();
        case 'admin_backup': return doBackup();
        case 'admin_join': return showJoinAdmin();
        case 'admin_broadcast': { awaitingBroadcast = true; return sendText('ابعت الرسالة اللي عايز تبعتها لكل مستخدمي البوت.') }
        case 'admin_name': { awaitingName = true; return sendText(`اسم البوت الحالي: ${branding().botName || '(الافتراضي)'}\nابعت الاسم الجديد.`) }
        case 'admin_image': { awaitingImage = true; return sendText('ابعت الصورة اللي عايزها تظهر في قائمة البوت.') }
        case 'admin_join_add': { awaitingChannel = true; return sendText('ابعت @يوزرنيم القناة أو ايديها (البوت لازم يكون أدمن فيها).') }
        case 'admin_join_check': return checkChannels();
        case 'admin_toggle_captcha': { access.patch({ captcha: !access.get().captcha }); return showAdmin() }
        case 'admin_toggle_maint': { access.patch({ maintenance: !access.get().maintenance }); return showAdmin() }
        case 'admin_toggle_notify': { access.patch({ notifyJoins: !access.get().notifyJoins }); return showAdmin() }
        case 'menu': awaitingNumber = false; return showMenu();
        default: return showMenu();
    }
}

async function handleCallback (cb) {
    const uid = String(cb.from.id);
    if (uid !== OWNER_ID) {
        try { await api('answerCallbackQuery', { callback_query_id: cb.id }) } catch (e) {}
        return handleUserCallback(uid, cb.data || '');
    }
    try { await api('answerCallbackQuery', { callback_query_id: cb.id }) } catch (e) {}
    editNext = true;
    return runAction(cb.data || 'menu');
}

async function handleMessage (msg) {
    const uid = String(msg.from.id);
    if (uid !== OWNER_ID) {
        const state = access.get();
        const rec = access.touchUser(uid, msg.from && (msg.from.first_name || msg.from.username));
        if (rec.isNew && state.notifyJoins) {
            sendText(`👤 مستخدم جديد دخل البوت:\n${(msg.from && (msg.from.first_name || '')) || ''} - ${uid}`);
        }
        if (state.maintenance) return sendText('🛠️ البوت في وضع الصيانة دلوقتي، جرب بعد شوية.', uid);
        if (state.captcha && !rec.record.verified) return showCaptcha(uid, uid);
        const missing = await missingChannels(uid);
        if (missing.length) return showJoin(uid, uid, missing);
        return handleUserMessage(uid, msg);
    }
    const L = t();
    if (msg.photo && awaitingImage) {
        awaitingImage = false;
        const sizes = msg.photo || [];
        const fileId = sizes.length ? sizes[sizes.length - 1].file_id : null;
        if (fileId) {
            setBranding({ menuImage: fileId });
            await sendText('✅ تم حفظ صورة القائمة.');
            return showMenu();
        }
        await sendText('⚠️ معرفتش أقرأ الصورة، جرب تبعت صورة تانية.');
        return showAdmin();
    }

    const text = (msg.text || '').trim();
    if (!text) return;

    if (awaitingName) {
        awaitingName = false;
        setBranding({ botName: text });
        try { S.restart(OWNER_ID) } catch (e) {}
        await sendText(`✅ اسم البوت بقى: ${text}`);
        return showAdmin();
    }
    if (awaitingBroadcast) {
        awaitingBroadcast = false;
        const reg = S.loadRegistry();
        const ids = new Set([...Object.keys(reg), ...Object.keys(access.get().users || {})]);
        ids.delete(OWNER_ID);
        let sent = 0;
        for (const id of ids) {
            try { await sendText(text, id); sent += 1 } catch (e) {}
        }
        await sendText(`✅ الرسالة اتبعتت لـ ${sent} مستخدم.`);
        return showAdmin();
    }
    if (awaitingChannel) {
        awaitingChannel = false;
        return addChannel(text);
    }
    const digits = text.replace(/[^0-9]/g, '');
    if (awaitingLookup && digits.length >= 7 && digits.length <= 15) {
        return showLookupResult(digits);
    }
    if (digits.length >= 8 && digits.length <= 15 && /^[\d+\s-]+$/.test(text)) {
        awaitingNumber = false;
        return doPair(digits);
    }

    const pick = text.match(/^(\d{1,2})$/);
    if (pick) {
        const opt = lastOptions[Number(pick[1]) - 1];
        if (opt) {
            if (opt.url) { await sendText(opt.url); return showMenu() }
            if (opt.data) return runAction(opt.data);
        }
    }

    const cmd = text.split(/\s+/)[0].toLowerCase().replace(/@\w+$/, '');
    if (cmd === '/start' || cmd === '/menu' || cmd === '/help') return showMenu();
    if (cmd === '/pair') {
        const arg = text.split(/\s+/)[1];
        if (arg && arg.replace(/[^0-9]/g, '').length >= 8) return doPair(arg.replace(/[^0-9]/g, ''));
        return showPair();
    }
    if (cmd === '/status') return showStatus();
    if (cmd === '/unlink' || cmd === '/logout') return showUnlink();
    if (cmd === '/admin') return showAdmin();
    if (cmd === '/about') return showAbout();
    if (cmd === '/lang') return showLang();
    return sendText(L.unknownCmd);
}

async function handleUpdate (update) {
    if (update.callback_query) return handleCallback(update.callback_query);
    if (update.message) return handleMessage(update.message);
}

async function pollLoop () {
    while (running) {
        try {
            const updates = await api('getUpdates', { offset, timeout: 30, allowed_updates: ['message', 'callback_query'] });
            conflictLogged = false;
            for (const update of updates || []) {
                offset = update.update_id + 1;
                handleUpdate(update).catch(e => console.error('[telegram] handler failed:', e.message));
            }
        } catch (e) {
            const m = String(e.message || e);
            if (m.includes('409') || m.includes('Conflict')) {
                if (!conflictLogged) { console.error('[telegram] another process polls this token (409).'); conflictLogged = true }
                await sleep(15000);
            } else if (m.includes('401') || m.includes('Unauthorized')) {
                console.error('[telegram] token rejected (401). Telegram control disabled.');
                running = false;
                return;
            } else {
                console.error('[telegram] poll error:', m);
                await sleep(5000);
            }
        }
    }
}

function start (controller) {
    wa = controller;
    if (!TOKEN) {
        console.error('[telegram] TELEGRAM_BOT_TOKEN is not set - Telegram control is off.');
        return;
    }
    captureLogs();

    (async () => {
        try {
            const me = await api('getMe', {});
            console.log(`[telegram] control bot @${me.username} ready (owner id ${OWNER_ID})`);
        } catch (e) {
            console.error('[telegram] getMe failed:', e.message);
        }
        try {
            const pending = await api('getUpdates', { offset: -1, limit: 1, timeout: 0 });
            if (Array.isArray(pending) && pending.length) offset = pending[pending.length - 1].update_id + 1;
        } catch (e) {}
        await showMenu();
        const flag = require('path').join(process.cwd(), '.sendpair');
        if (require('fs').existsSync(flag)) {
            try { require('fs').unlinkSync(flag) } catch (e) {}
            await showPair();
        }
        running = true;
        pollLoop().catch(e => console.error('[telegram] poll loop stopped:', e.message));
    })();
}

module.exports = { start, send: sendText, enabled: !!TOKEN };