/* =====================================================================
   O PAÍS QUE FEZ A COBRA FUMAR — MODO ONLINE (CONTRA BR)
   Salas de até 10 jogadores com código de 4 letras (P2P via WebRTC).
   O HOST é autoritativo: vida, dano, mortes, abates, zona/gás e fim.
   ===================================================================== */
(function () {
    'use strict';

    const $l = id => document.getElementById(id);
    const LS = 'cobrafumaLan';
    const PREFIX = 'cobrafuma-';
    const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
    const PC = ['#22c55e', '#38bdf8', '#f59e0b', '#ec4899', '#a855f7', '#14b8a6', '#f43f5e', '#eab308', '#06b6d4', '#f97316'];

    const NET = window.NET = {
        on: false, active: false, role: '', code: '', name: '', me: 1,
        roster: [], st: {},
        peer: null, hostConn: null, conns: new Map(), remotes: new Map(),
        seed: 0, map: 0,
        started: false, over: false, menu: false,
        lastSend: 0, lastRelay: 0, lastGas: 0, gasT: 0, lastHp: 0, hpMe: 100,
        gas: null, ping: 0, busy: false
    };

    /* ---------------- utilidades ---------------- */
    const now = () => performance.now();
    const r2 = v => Math.round(v * 100) / 100;
    const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    const cleanName = n => (String(n || '').replace(/[<>&"'`]/g, '').trim().slice(0, 14) || 'JOGADOR').toUpperCase();

    function mulberry32(a) {
        return function () {
            a |= 0; a = a + 0x6D2B79F5 | 0;
            let t = Math.imul(a ^ a >>> 15, 1 | a);
            t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
            return ((t ^ t >>> 14) >>> 0) / 4294967296;
        };
    }

    function genCode() {
        let c = '';
        const buf = new Uint8Array(4);
        if (window.crypto && crypto.getRandomValues) crypto.getRandomValues(buf);
        for (let i = 0; i < 4; i++) c += CODE_CHARS[(buf[i] || Math.floor(Math.random() * 256)) % CODE_CHARS.length];
        return c;
    }

    function lsGet() { try { return JSON.parse(localStorage.getItem(LS)) || {}; } catch (e) { return {}; } }
    function lsSet(o) { try { localStorage.setItem(LS, JSON.stringify(Object.assign(lsGet(), o))); } catch (e) { } }

    function nameOf(id) { const r = NET.roster.find(p => p.id === id); return r ? r.name : ''; }
    const mapName = i => (typeof MAPS !== 'undefined' && MAPS[i]) ? MAPS[i].n : ('MAPA ' + (+i + 1));

    /* ---------------- rede ---------------- */
    // O PeerJS público faz apenas a sinalização inicial. Depois que entram,
    // os jogadores trocam os dados diretamente por WebRTC: quem cria a sala
    // hospeda a partida e sua conexão carrega o jogo para os demais.
    function newPeer(id) {
        // Duas rotas em paralelo (PeerJS + sinalização alternativa): a que
        // abrir primeiro atende a sala, então bloqueios de rede não impedem jogar.
        if (window.makeSmartPeer) return window.makeSmartPeer(id);
        return new Peer(id);
    }

    function peerErr(e) {
        const t = e && e.type ? e.type : 'network';
        if (t === 'peer-unavailable') return 'SALA NÃO ENCONTRADA. CONFIRA O CÓDIGO COM O HOST.';
        if (t === 'unavailable-id') return 'CÓDIGO JÁ EM USO. TENTE NOVAMENTE.';
        if (t === 'network' || t === 'server-error' || t === 'socket-error' || t === 'socket-closed')
            return 'NÃO FOI POSSÍVEL ABRIR A CONEXÃO. DESATIVE VPN/ADBLOCK, TROQUE DE REDE (WI-FI × DADOS) E TENTE DE NOVO.';
        if (t === 'browser-incompatible') return 'NAVEGADOR SEM SUPORTE A WEBRTC.';
        return 'ERRO DE REDE (' + t + ').';
    }

    function sendTo(conn, msg) {
        try { if (conn && conn.open) conn.send(msg); } catch (e) { }
    }
    function broadcast(msg) { NET.conns.forEach(c => sendTo(c, msg)); }
    function sendHost(msg) { sendTo(NET.hostConn, msg); }

    function freeId() {
        for (let i = 2; i <= 10; i++) if (!NET.roster.some(r => r.id === i)) return i;
        return 0;
    }

    function resetRoster() {
        NET.st = {};
        NET.roster.forEach(r => NET.st[r.id] = { hp: 100, dead: false, kills: 0, ar: 0, last: null });
    }

    /* ---------------- LOBBY: criação ---------------- */
    window.lanCreate = function () {
        if (NET.busy || NET.peer) return;
        const name = cleanName($l('lanName').value);
        lsSet({ name });
        NET.role = 'host'; NET.name = name; NET.me = 1;
        NET.code = genCode();
        NET.roster = [{ id: 1, name, host: true }];
        resetRoster();
        NET.busy = true; NET.on = false; NET.started = false;
        lanMsg('CRIANDO SALA...');
        setBusy(true);
        const attempt = tries => {
            NET.code = genCode();
            $l('lanRoomCode').textContent = NET.code;
            let peer;
            try { peer = newPeer(PREFIX + NET.code); } catch (e) { setBusy(false); NET.busy = false; lanMsg(peerErr(e)); return; }
            NET.peer = peer;
            peer.on('open', () => {
                NET.busy = false; setBusy(false); NET.on = true;
                lanMsg('');
                showRoom();
            });
            peer.on('connection', onHostConn);
            peer.on('error', e => {
                if (e.type === 'unavailable-id' && tries < 4) {
                    try { peer.destroy(); } catch (_) { }
                    NET.peer = null;
                    attempt(tries + 1);
                } else {
                    NET.busy = false; setBusy(false);
                    try { peer.destroy(); } catch (_) { }
                    NET.peer = null;
                    lanMsg(peerErr(e));
                }
            });
            peer.on('disconnected', () => { try { peer.reconnect(); } catch (e) { } });
        };
        attempt(0);
    };

    /* ---------------- LOBBY: entrada ---------------- */
    window.lanJoin = function () {
        if (NET.busy || NET.peer) return;
        const code = ($l('lanCode').value || '').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4);
        if (code.length !== 4) { lanMsg('DIGITE O CÓDIGO DE 4 LETRAS DA SALA.'); return; }
        const name = cleanName($l('lanName').value);
        lsSet({ name });
        NET.role = 'client'; NET.name = name; NET.code = code; NET.me = 0;
        NET.roster = []; NET.st = {};
        NET.busy = true; NET.on = false; NET.started = false;
        lanMsg('CONECTANDO À SALA ' + code + '...');
        setBusy(true);
        let peer;
        try {
            peer = newPeer('cobrac-' + Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4));
        } catch (e) { setBusy(false); NET.busy = false; lanMsg(peerErr(e)); return; }
        NET.peer = peer;
        peer.on('open', () => {
            let conn;
            try { conn = peer.connect(PREFIX + code, { reliable: true, serialization: 'json' }); } catch (e) { setBusy(false); NET.busy = false; lanMsg(peerErr(e)); return; }
            NET.hostConn = conn;
            const to = setTimeout(() => {
                if (!conn.open) { NET.busy = false; setBusy(false); lanMsg('SALA NÃO ENCONTRADA. CONFIRA O CÓDIGO E A CONEXÃO.'); }
            }, 14000);
            conn.on('open', () => {
                clearTimeout(to);
                sendTo(conn, { t: 'hello', name });
                // se o host não confirmar a entrada, avisa em vez de deixar parado
                setTimeout(() => {
                    if (!NET.on && NET.busy) {
                        NET.busy = false; setBusy(false);
                        try { conn.close(); } catch (e) { }
                        lanMsg('O HOST NÃO CONFIRMOU A ENTRADA. PEÇA O CÓDIGO NOVAMENTE E TENTE DE NOVO.');
                    }
                }, 12000);
            });
            conn.on('data', onClientData);
            conn.on('close', onHostGone);
            conn.on('error', onHostGone);
        });
        peer.on('error', e => {
            // Uma das duas rotas pode falhar depois que a outra já abriu.
            // Esse erro tardio não pode destruir o peer que está jogando.
            if (NET.on && NET.hostConn && NET.hostConn.open) return;
            NET.busy = false; setBusy(false);
            NET.hostConn = null;
            try { peer.destroy(); } catch (_) { }
            NET.peer = null;
            lanMsg(peerErr(e));
        });
        peer.on('disconnected', () => { try { peer.reconnect(); } catch (e) { } });
    };

    /* ---------------- HOST: conexões ---------------- */
    function onHostConn(conn) {
        if (NET.started) {
            conn.on('open', () => {
                sendTo(conn, { t: 'err', msg: 'PARTIDA EM ANDAMENTO. AGUARDE A PRÓXIMA.' });
                setTimeout(() => { try { conn.close(); } catch (e) { } }, 800);
            });
            return;
        }
        conn.on('data', d => onHostData(conn, d));
        conn.on('close', () => onClientGone(conn));
        conn.on('error', () => onClientGone(conn));
        // Não encerre uma conexão sem _pid por tempo fixo: com a rota P2P
        // alternativa o hello pode chegar depois de uma renegociação ICE.
        // O cliente já possui timeout próprio para uma entrada que falhou.
    }

    function onHostData(conn, d) {
        if (!d || typeof d !== 'object') return;
        if (d.t === 'hello') {
            if (conn._pid) return;
            if (NET.started) { sendTo(conn, { t: 'err', msg: 'PARTIDA EM ANDAMENTO.' }); return; }
            if (NET.roster.length >= 10) { sendTo(conn, { t: 'err', msg: 'SALA CHEIA (10/10).' }); return; }
            const id = freeId();
            if (!id) { sendTo(conn, { t: 'err', msg: 'SALA CHEIA (10/10).' }); return; }
            conn._pid = id;
            NET.conns.set(id, conn);
            NET.roster.push({ id, name: cleanName(d.name), host: false });
            NET.roster.sort((a, b) => a.id - b.id);
            NET.st[id] = { hp: 100, dead: false, kills: 0, ar: 0, last: null };
            sendTo(conn, { t: 'welcome', id, code: NET.code, map: NET.map, players: NET.roster });
            broadcastLobby();
            uiRoom();
            return;
        }
        const id = conn._pid;
        if (!id) return;
        switch (d.t) {
            case 's': {
                const a = d.a;
                if (!Array.isArray(a) || a[0] !== id) return;
                const s = NET.st[id];
                if (!s) return;
                s.last = a; s.ar = +a[8] || 0;
                applyRemote(a);
                break;
            }
            case 'hit': hostDamage(+d.v, Math.min(220, +d.d || 0), id); break;
            case 'vehhit': {
                if (!NET.active || !Number.isInteger(+d.id) || !isFinite(+d.d) || +d.d <= 0) break;
                const state = window.applyVehicleDamageLocal && window.applyVehicleDamageLocal(+d.id, Math.min(350, +d.d));
                if (state) broadcast({ t: 'veh', ...state });
                break;
            }
            case 'vehcrash': {
                if (!NET.active || !Number.isInteger(+d.id)) break;
                const vid = +d.id;
                const occupants = NET.roster.filter(r => r.id !== NET.me && NET.st[r.id] && NET.st[r.id].last && +NET.st[r.id].last[10] === vid).map(r => r.id);
                const state = window.applyVehicleCrashLocal && window.applyVehicleCrashLocal(vid);
                if (!state) break;
                broadcast({ t: 'vehcrashstate', ...state });
                if (state.k === 'plane') occupants.forEach(pid => hostDamage(pid, 300, 0));
                break;
            }
            case 'splash': applySplashHost(+d.x, +d.y, +d.z, +d.r, +d.d); break;
            case 'dead': {
                const s = NET.st[id];
                if (s && !s.dead) {
                    s.dead = true; s.hp = 0;
                    broadcast({ t: 'hp', v: id, hp: 0, dead: 1, k: +d.k || 0 });
                    feed(+d.k || 0, id);
                    checkWin(+d.k || 0);
                }
                break;
            }
            case 'heal': {
                const s = NET.st[id];
                if (s && !s.dead) {
                    s.hp = Math.min(100, Math.max(s.hp, +d.hp || 0));
                    broadcast({ t: 'hp', v: id, hp: Math.round(s.hp) });
                }
                break;
            }
            case 'ping': sendTo(conn, { t: 'pong', ts: d.ts }); break;
        }
    }

    function onClientGone(conn) {
        const id = conn._pid;
        if (!id) return;
        const nm = nameOf(id);
        NET.conns.delete(id);
        NET.roster = NET.roster.filter(r => r.id !== id);
        delete NET.st[id];
        if (NET.started) {
            removeRemote(id);
            broadcast({ t: 'left', id, name: nm });
            if (NET.active) {
                feed(0, 0, nm + ' SAIU DA PARTIDA');
                checkWin(0);
            }
        } else broadcastLobby();
        uiRoom();
    }

    function broadcastLobby() {
        broadcast({ t: 'lobby', players: NET.roster, map: NET.map });
    }

    /* ---------------- CLIENTE: mensagens ---------------- */
    function onClientData(d) {
        if (!d || typeof d !== 'object') return;
        switch (d.t) {
            case 'welcome':
                NET.reconnecting = false;
                NET.me = d.id; NET.code = d.code; NET.map = d.map; NET.roster = d.players || [];
                resetRoster(); NET.on = true; NET.busy = false; setBusy(false);
                lanMsg(''); showRoom();
                break;
            case 'lobby':
                NET.roster = d.players || [];
                if (d.map != null) NET.map = d.map;
                if (NET.me && !NET.roster.some(r => r.id === NET.me)) { NET.me = 0; }
                uiRoom();
                break;
            case 'start':
                lanBegin({ seed: d.seed, map: d.map, players: d.players || NET.roster, me: NET.me });
                break;
            case 'rs':
                if (Array.isArray(d.a)) d.a.forEach(a => { if (a[0] !== NET.me) applyRemote(a); });
                break;
            case 'veh': if (window.applyVehicleStateRemote) window.applyVehicleStateRemote(d); break;
            case 'vehcrashstate': if (window.applyVehicleCrashRemote) window.applyVehicleCrashRemote(d); break;
            case 'hp': applyHp(d); break;
            case 'gas': NET.gas = d; break;
            case 'over':
                if (Array.isArray(d.scores)) d.scores.forEach(s => { if (NET.st[s[0]]) { NET.st[s[0]].kills = s[1]; NET.st[s[0]].dead = s[2]; } });
                lanEnd(d.w);
                break;
            case 'room': toLobby(); break;
            case 'left': removeRemote(d.id); uiRoom(); break;
            case 'pong': NET.ping = Math.round(now() - d.ts); break;
            case 'err': lanMsg(d.msg || 'ERRO'); setBusy(false); NET.busy = false; break;
        }
    }

    function reconnectClient(attempt) {
        if (NET.role !== 'client' || !NET.peer || NET.active || NET.busy) return;
        if (attempt >= 5) {
            NET.reconnecting = false;
            closePeer();
            NET.on = false;
            $l('lan').style.display = 'flex';
            showHome();
            lanMsg('A CONEXÃO COM O HOST FOI PERDIDA. ENTRE NOVAMENTE COM O MESMO CÓDIGO.');
            return;
        }
        NET.reconnecting = true;
        lanMsg('CONEXÃO OSCILOU. TENTANDO REENTRAR NA SALA (' + (attempt + 1) + '/5)...');
        let conn;
        try { conn = NET.peer.connect(PREFIX + NET.code, { reliable: true, serialization: 'json' }); }
        catch (e) { setTimeout(() => reconnectClient(attempt + 1), 1800); return; }
        NET.hostConn = conn;
        let done = false;
        const retry = () => {
            if (done || !NET.reconnecting || NET.active) return;
            done = true;
            try { conn.close(); } catch (e) { }
            setTimeout(() => reconnectClient(attempt + 1), 1800);
        };
        const to = setTimeout(retry, 8000);
        conn.on('open', () => {
            clearTimeout(to);
            sendTo(conn, { t: 'hello', name: NET.name });
        });
        conn.on('data', onClientData);
        conn.on('close', retry);
        conn.on('error', retry);
    }

    function onHostGone() {
        // Uma queda curta do DataChannel não deve expulsar o convidado da
        // sala. O host continua vivo; reabra apenas o enlace P2P e preserve
        // o código/nome da sala. Durante a partida, mantém-se a mensagem
        // original porque não é seguro entrar no meio de uma partida.
        if (NET.role === 'client' && !NET.active && NET.peer && !NET.reconnecting) {
            NET.on = false;
            NET.hostConn = null;
            setTimeout(() => reconnectClient(0), 700);
            return;
        }
        if (!NET.on && !NET.active) return;
        NET.on = false; NET.active = false; NET.started = false;
        lanCleanup();
        closePeer();
        NET.remotes.clear();
        $l('lan').style.display = 'flex';
        showHome();
        lanMsg('CONEXÃO COM O HOST PERDIDA.');
        setBusy(false);
    }

    /* ---------------- HOST: partida ---------------- */
    window.lanStart = function () {
        if (NET.role !== 'host' || NET.started || !NET.peer) return;
        if (NET.roster.length < 1) { lanMsg('A PARTIDA PODE COMEÇAR COM VOCÊ SOZINHO.'); return; }
        const seed = (Math.random() * 2147483647) | 0;
        const players = NET.roster.map(r => ({ id: r.id, name: r.name, host: r.host }));
        broadcast({ t: 'start', seed, map: NET.map, players });
        lanBegin({ seed, map: NET.map, players, me: 1 });
    };

    function lanBegin(msg) {
        NET.active = true; NET.started = true; NET.over = false;
        NET.seed = msg.seed | 0; NET.map = +msg.map || 0;
        NET.roster = (msg.players || []).map(p => ({ id: p.id, name: p.name, host: !!p.host }));
        if (msg.me) NET.me = msg.me;
        resetRoster();
        NET.lastSend = NET.lastRelay = NET.lastGas = NET.gasT = 0;
        NET.hpMe = 100; NET.menu = false; NET.gas = null; NET.ping = 0; NET.deadShown = false;
        NET.remotes.clear();
        setBusy(false);

        // a tela inicial nunca reaparece
        ['lan', 'vw', 'menu', 'cut', 'end', 'ps', 'lanPause', 'lanDead', 'lanBoard'].forEach(i => { const e = $l(i); if (e) e.style.display = 'none'; });
        $l('lanFeed').innerHTML = '';
        try { const v = $l('v'); if (v) v.pause(); } catch (e) { }

        lanCleanup();

        mode = 'lanbr';
        NP = 1; two = 0; ch = 0;
        mi = NET.map;

        const oldR = R;
        R = mulberry32(NET.seed);
        try { begin(); } finally { R = oldR; }

        if (!p) return;
        p.hp = 100; p.dead = 0; p.ar = 0; p.veh = null; p.vy = 0;
        p.x = -170 + ((NET.me * 7) % 20); p.y = 110; p.z = spawnZ(NET.me); p.st = 'plane';
        p.yaw = -Math.PI / 2; p.pit = -.5;
        p.body.position.set(p.x, p.y, p.z);
        NET.st[NET.me].hp = 100;

        NET.roster.forEach(r => { if (r.id !== NET.me) makeRemote(r); });

        $l('lanBoardCode').textContent = NET.code;
        updateHud(true);
        $l('lanMenuBtn').style.display = 'block';
        $l('pz').style.display = 'block';

        try {
            const pr = ren.domElement.requestPointerLock();
            if (pr && pr.catch) pr.catch(() => { });
        } catch (e) { }
    }

    const spawnZ = id => Math.max(-70, Math.min(70, (id - 5.5) * 7.5));

    /* ---------------- MODELOS REMOTOS ---------------- */
    function makeTag(name, color) {
        const c = document.createElement('canvas');
        c.width = 256; c.height = 64;
        const g = c.getContext('2d');
        g.fillStyle = 'rgba(0,0,0,.55)';
        g.fillRect(0, 0, 256, 64);
        g.strokeStyle = color; g.lineWidth = 4;
        g.strokeRect(2, 2, 252, 60);
        g.font = 'bold 30px "Courier New",monospace';
        g.textAlign = 'center'; g.textBaseline = 'middle';
        g.fillStyle = '#fff';
        g.fillText(name, 128, 34, 236);
        const t = new THREE.CanvasTexture(c);
        t.minFilter = THREE.LinearFilter;
        const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false }));
        s.scale.set(2.4, .6, 1);
        return s;
    }

    function makeRemote(entry) {
        const col = PC[(entry.id - 1) % 10];
        const body = hum(col, '#d9a982', 1);
        const z0 = spawnZ(entry.id);
        body.position.set(-ISLAND_R - 45, 110, z0);
        sc.add(body);
        const canopy = makeParachute();
        canopy.position.set(-ISLAND_R - 45, 110, z0);
        const tag = makeTag(entry.name, col);
        tag.position.set(-ISLAND_R - 45, 113, z0);
        sc.add(tag);
        const r = {
            id: entry.id, name: entry.name, color: col, body, canopy, tag,
            x: -ISLAND_R - 45, y: 110, z: z0, tx: -ISLAND_R - 45, ty: 110, tz: z0,
            yaw: 0, tyaw: 0, code: 3, dead: false, vehicle: -1, vehicleType: '', bob: 0, lx: 0, lz: 0
        };
        body.rotation.y = Math.PI;
        NET.remotes.set(entry.id, r);
        return r;
    }

    function removeRemote(id) {
        const r = NET.remotes.get(id);
        if (!r) return;
        try { if (sc) { sc.remove(r.body); sc.remove(r.canopy); sc.remove(r.tag); } } catch (e) { }
        NET.remotes.delete(id);
    }

    function applyRemote(a) {
        const r = NET.remotes.get(a[0]);
        if (!r) return;
        r.tx = +a[1]; r.ty = +a[2]; r.tz = +a[3]; r.tyaw = +a[4];
        r.code = +a[6] || 0;
        r.dead = !!+a[7];
        r.vehicle = Number.isFinite(+a[10]) ? +a[10] : -1;
        r.vehicleType = a[11] || '';
        if (r.vehicle >= 0) syncRemoteVehicle(a);
    }

    function syncRemoteVehicle(a) {
        if (typeof VH === 'undefined') return;
        const v = VH.find(x => x.nid === +a[10]);
        if (!v || !v.g || (p && p.veh === v)) return;
        // Todos os mapas são construídos com a mesma seed; o nid aponta para
        // o mesmo modelo local de carro, tanque ou avião em cada navegador.
        if (a[11] && v.k !== a[11]) return;
        v.g.position.set(+a[12] || 0, +a[13] || 0, +a[14] || 0);
        v.g.rotation.y = +a[15] || 0;
        if (v.k === 'plane') v.g.rotation.x = +a[16] || 0;
        v.h = +a[15] || 0; v.y = +a[13] || 0; v.sp = +a[17] || 0; v.pt = +a[16] || 0;
    }

    function updateRemote(r, dt) {
        const k = Math.min(1, dt * 12);
        r.x += (r.tx - r.x) * k;
        r.y += (r.ty - r.y) * k;
        r.z += (r.tz - r.z) * k;
        let dy = r.tyaw - r.yaw;
        while (dy > Math.PI) dy -= Math.PI * 2;
        while (dy < -Math.PI) dy += Math.PI * 2;
        r.yaw += dy * k;
        const moved = Math.hypot(r.x - r.lx, r.z - r.lz);
        r.lx = r.x; r.lz = r.z;
        r.bob += Math.min(moved, 1) * 2.4;
        const inPlane = r.code === 3;
        const inVehicle = r.vehicle >= 0 && !inPlane;
        r.body.visible = !r.dead && !inPlane && !inVehicle;
        r.body.position.set(r.x, r.y, r.z);
        r.body.rotation.y = r.yaw + Math.PI;
        if (r.body.L) {
            const sw = Math.sin(r.bob) * .6 * Math.min(1, moved * 25);
            r.body.L.rotation.x = sw;
            r.body.Rr.rotation.x = -sw;
        }
        r.canopy.visible = !r.dead && !inPlane && !inVehicle && r.code === 1;
        r.canopy.position.set(r.x, r.y, r.z);
        r.tag.visible = !r.dead && !inPlane && !inVehicle;
        r.tag.position.set(r.x, r.y + 3.05, r.z);
    }

    /* ---------------- ESTADO / DANO ---------------- */
    function myState() {
        const code = p.dead ? 4 : p.st === 'plane' ? 3 : p.st === 'fall' ? (p.vy > -8 ? 1 : 2) : 0;
        const v = p.veh;
        const vp = v && v.g ? v.g.position : null;
        return [NET.me, r2(p.x), r2(p.y), r2(p.z), r2(p.yaw), r2(p.pit), code, p.dead ? 1 : 0,
            Math.round(p.ar || 0), Math.round(p.hp), v ? (v.nid == null ? -1 : v.nid) : -1,
            v ? v.k : '', vp ? r2(vp.x) : 0, vp ? r2(vp.y) : 0, vp ? r2(vp.z) : 0,
            v ? r2(v.h != null ? v.h : v.g.rotation.y) : 0, v ? r2(v.pt || 0) : 0, v ? r2(v.sp || 0) : 0];
    }

    function relayStates() {
        const arr = [];
        NET.roster.forEach(r => { const s = NET.st[r.id] && NET.st[r.id].last; if (s) arr.push(s); });
        if (arr.length) broadcast({ t: 'rs', a: arr });
    }

    function hostDamage(v, dmg, k) {
        if (NET.role !== 'host' || !NET.active || NET.over) return;
        const s = NET.st[v];
        if (!s || s.dead) return;
        if (!isFinite(dmg) || dmg <= 0) return;
        const real = dmg * (s.ar > 0 ? .62 : 1);
        s.hp = Math.max(0, s.hp - real);
        if (v === NET.me && p && !p.dead) {
            p.hp = s.hp; p.vgv = .7; NET.hpMe = s.hp;
            audio('hurt', .7);
        }
        if (s.hp <= 0) {
            s.dead = true;
            const ks = NET.st[k];
            if (ks && k !== v) ks.kills++;
            broadcast({ t: 'hp', v, hp: 0, dead: 1, k, ks: ks ? ks.kills : 0 });
            feed(k, v);
            if (v === NET.me) localDead(k);
            checkWin(k);
        } else {
            broadcast({ t: 'hp', v, hp: Math.round(s.hp) });
        }
    }

    function applyHp(d) {
        const s = NET.st[d.v];
        if (s) { s.hp = d.hp; if (d.dead) s.dead = true; }
        const rr = NET.remotes.get(d.v);
        if (rr && d.dead) {
            rr.dead = true;
            rr.body.visible = false; rr.canopy.visible = false; rr.tag.visible = false;
        }
        if (d.k != null && NET.st[d.k] && d.ks != null) NET.st[d.k].kills = d.ks;
        if (!p) return;
        if (d.v === NET.me) {
            if (!p.dead) {
                p.hp = d.hp;
                p.vgv = .35;
                NET.hpMe = d.hp;
                if (d.hp > 0) audio('hurt', .55);
            }
            if (d.dead) localDead(d.k);
        }
    }

    function localDead(k) {
        if (!NET.active || !p || NET.deadShown) return;
        NET.deadShown = true;
        p.dead = 1; p.hp = 0; p.vy = 0; p.veh = null;
        if (typeof gun !== 'undefined' && gun) gun.visible = false;
        NET.hpMe = 0;
        try { $l('st').textContent = '❤ 0'; } catch (e) { }
        audio('hurt', .9);
        const dl = $l('lanDead');
        if (dl) {
            dl.style.display = 'block';
            dl.innerHTML = 'ABATIDO' + (nameOf(k) ? '<span>POR ' + esc(nameOf(k)) + '</span>' : '') + '<small>AGUARDANDO O FIM DA PARTIDA</small>';
        }
    }

    function checkWin(killer) {
        if (NET.role !== 'host' || NET.over) return;
        const alive = NET.roster.filter(r => !NET.st[r.id].dead);
        if (alive.length <= 1) {
            NET.over = true;
            const w = alive.length ? alive[0].id : (killer || 0);
            const scores = NET.roster.map(r => [r.id, NET.st[r.id].kills, NET.st[r.id].dead ? 1 : 0]);
            broadcast({ t: 'over', w, scores });
            lanEnd(w);
        }
    }

    function lanEnd(w) {
        if (!NET.active || NET.menu === 'end') return;
        NET.menu = 'end';
        const wn = nameOf(w);
        const title = w && w === NET.me ? 'VOCÊ VENCEU!' : (wn ? esc(wn) + ' VENCEU!' : 'PARTIDA ENCERRADA');
        try { over(0, title); } catch (e) { }
        run = 0;
        $l('hud').style.display = 'none';
        $l('mm').style.display = 'none';
        $l('pz').style.display = 'none';
        $l('lanFeed').innerHTML = '';
        $l('lanDead').style.display = 'none';
        $l('lanBoard').style.display = 'none';
        $l('lanPause').style.display = 'none';
        $l('lanMenuBtn').style.display = 'none';
        const e = $l('end');
        e.innerHTML = '<h1>' + title + '</h1><p>CONTRA BR ONLINE · SALA ' + NET.code + ' · ' + mapName(NET.map) + '</p>' +
            boardHTML() +
            '<div class="lanBg"><button onclick="lanToRoom()">↻ VOLTAR À SALA</button>' +
            '<button onclick="lanLeave()" style="background:#333;border-color:#888">⏏ SAIR DA SALA</button></div>';
        e.style.display = 'flex';
        document.exitPointerLock && document.exitPointerLock();
    }

    /* ---------------- GÁS / ZONA ---------------- */
    window.lanGasDamage = function (dmg) {
        if (!(NET.on && NET.active)) {
            for (const q of PL) {
                if (!q.dead && Math.hypot(q.x - G.cx, q.z - G.cz) > G.r) hurt(dmg, q);
            }
            return;
        }
        if (NET.role !== 'host' || !G) return;
        if (p && !p.dead && p.st === 'gnd' && Math.hypot(p.x - G.cx, p.z - G.cz) > G.r) hurt(dmg, p);
        NET.roster.forEach(r => {
            if (r.id === NET.me) return;
            const s = NET.st[r.id];
            if (!s || s.dead || !s.last) return;
            const a = s.last;
            if (a[6] === 1 || a[6] === 2 || a[6] === 3) return;
            if (Math.hypot(a[1] - G.cx, a[3] - G.cz) > G.r) hostDamage(r.id, dmg, 0);
        });
    };

    window.lanSplash = function (x, y, z, r, d) {
        if (!(NET.on && NET.active)) {
            for (const q of PL) {
                if (q.veh) continue;
                const dp = Math.hypot(q.x - x, q.z - z, q.y + 1 - y);
                if (dp < r) hurt(d * .3 * (1 - dp / r), q);
            }
            return;
        }
        if (NET.role === 'host') applySplashHost(x, y, z, r, d);
        else sendHost({ t: 'splash', x: r2(x), y: r2(y), z: r2(z), r: r2(r), d: r2(d) });
    };

    function applySplashHost(x, y, z, r, d) {
        if (!(NET.active) || NET.role !== 'host') return;
        if (p && !p.dead) {
            const dp = Math.hypot(p.x - x, p.z - z, p.y + 1 - y);
            if (dp < r) hurt(d * .3 * (1 - dp / r), p);
        }
        NET.roster.forEach(rr => {
            if (rr.id === NET.me) return;
            const s = NET.st[rr.id];
            if (!s || s.dead || !s.last) return;
            const a = s.last;
            const dp = Math.hypot(a[1] - x, a[3] - z, a[2] + 1 - y);
            if (dp < r) hostDamage(rr.id, d * .3 * (1 - dp / r), 0);
        });
    }

    /* ---------------- TIRO CONTRA REMOTOS ---------------- */
    function lanTarget(o, d, bd) {
        let best = null;
        NET.remotes.forEach(r => {
            if (r.dead || r.code !== 0) return;
            const v = new THREE.Vector3(r.x - o.x, r.y + 1.3 - o.y, r.z - o.z);
            const t = v.dot(d);
            if (t <= 0 || t > bd) return;
            if (v.addScaledVector(d, -t).length() < .75 && (!best || t < best.t)) best = { id: r.id, t };
        });
        return best;
    }

    window.lanDamage = function (id, dmg) {
        if (!(NET.on && NET.active)) return;
        if (NET.role === 'host') hostDamage(id, dmg, NET.me);
        else sendHost({ t: 'hit', v: id, d: r2(dmg) });
    };

    /* ---------------- LOOP DE REDE ---------------- */
    window.LAN = {
        on: () => NET.on && NET.active,
        client: () => NET.on && NET.role === 'client',
        vehicleDamage: function (v, dmg) {
            if (!NET.on || !NET.active || !v || !Number.isInteger(+v.nid) || !isFinite(+dmg) || +dmg <= 0) return false;
            const id = +v.nid;
            if (NET.role === 'client') { sendHost({ t: 'vehhit', id, d: r2(Math.min(350, +dmg)) }); return true; }
            if (NET.role === 'host') {
                const state = window.applyVehicleDamageLocal && window.applyVehicleDamageLocal(id, Math.min(350, +dmg));
                if (state) broadcast({ t: 'veh', ...state });
                return true;
            }
            return false;
        },
        vehicleCrash: function (v) {
            if (!NET.on || !NET.active || !v || !Number.isInteger(+v.nid)) return false;
            const id = +v.nid;
            if (NET.role === 'client') { sendHost({ t: 'vehcrash', id }); return true; }
            if (NET.role === 'host') {
                const occupants = NET.roster.filter(r => r.id !== NET.me && NET.st[r.id] && NET.st[r.id].last && +NET.st[r.id].last[10] === id).map(r => r.id);
                const state = window.applyVehicleCrashLocal && window.applyVehicleCrashLocal(id);
                if (state) {
                    broadcast({ t: 'vehcrashstate', ...state });
                    if (state.k === 'plane') occupants.forEach(pid => hostDamage(pid, 300, 0));
                }
                return true;
            }
            return false;
        },
        blocked: () => NET.menu || (NET.on && !NET.active),
        spawnZ: () => spawnZ(NET.me || 1),
        target: (o, d, bd) => (NET.on && NET.active) ? lanTarget(o, d, bd) : null,
        objText: function () {
            const alive = NET.roster.filter(r => NET.st[r.id] && !NET.st[r.id].dead).length;
            const ping = NET.role === 'client' ? (NET.ping ? ' · ' + NET.ping + 'ms' : '') : '';
            return 'BR ONLINE · SALA ' + NET.code + ' · ' + alive + '/' + NET.roster.length + ' VIVOS' + ping;
        },
        mm: function (c, X) {
            if (!NET.on || !NET.active) return;
            NET.remotes.forEach(r => {
                if (r.dead) return;
                c.fillStyle = r.color;
                c.fillRect(X(r.x) - 3, X(r.z) - 3, 7, 7);
            });
        },
        localDead: function (k) { if (NET.active) localDead(k); },
        frame: function (dt) {
            if (!NET.on || !NET.active) return;
            if (!p) return;
            const t = now();
            if (NET.menu) { for (const k in keys) keys[k] = false; ms = 0; mr = 0; }

            // cura local (itens) sincronizada com o host
            if (!p.dead && p.hp > NET.hpMe + .6) {
                NET.hpMe = p.hp;
                if (NET.role === 'host') {
                    const s = NET.st[NET.me];
                    if (s && !s.dead) { s.hp = Math.min(100, p.hp); broadcast({ t: 'hp', v: NET.me, hp: Math.round(s.hp) }); }
                } else sendHost({ t: 'heal', hp: Math.round(p.hp) });
            }

            if (t - NET.lastSend > 60) {
                NET.lastSend = t;
                const a = myState();
                if (NET.role === 'host') {
                    const s = NET.st[NET.me];
                    if (s) { s.last = a; s.ar = a[8]; }
                } else sendHost({ t: 's', a });
            }

            if (NET.role === 'host') {
                if (t - NET.lastRelay > 55) {
                    NET.lastRelay = t;
                    relayStates();
                }
                if (G && t - NET.lastGas > 180) {
                    NET.lastGas = t;
                    broadcast({ t: 'gas', cx: r2(G.cx), cz: r2(G.cz), r: r2(G.r), ph: G.ph, st: G.st, tx: r2(G.tx), tz: r2(G.tz), tr: r2(G.tr) });
                }
                if (t - NET.lastHp > 900) {
                    NET.lastHp = t;
                    const arr = NET.roster.map(r => [r.id, Math.round(NET.st[r.id].hp), NET.st[r.id].dead ? 1 : 0]);
                    broadcast({ t: 'hps', a: arr });
                }
            } else if (NET.gas) {
                const g = NET.gas;
                if (!G) G = { t: 0, ph: 0, st: 'wait', cx: 0, cz: 0, r: 300, fx: 0, fz: 0, fr: 300, tx: 0, tz: 0, tr: 300 };
                G.cx = g.cx; G.cz = g.cz; G.r = g.r; G.ph = g.ph; G.st = g.st;
                G.tx = g.tx; G.tz = g.tz; G.tr = g.tr;
            }

            NET.remotes.forEach(r => updateRemote(r, dt));
            updateHud(false);
        }
    };

    function updateHud(force) {
        const t = now();
        if (!force && t - (NET._hud || 0) < 400) return;
        NET._hud = t;
        if ($l('lanBoard').style.display === 'block') $l('lanBoardBody').innerHTML = boardHTML();
        if ($l('lanMenuBtn')) $l('lanMenuBtn').style.display = NET.active ? 'block' : 'none';
    }

    /* ---------------- HUD: placar e feed ---------------- */
    function boardHTML() {
        const rows = NET.roster.slice().sort((a, b) => ((NET.st[b.id] || {}).kills || 0) - ((NET.st[a.id] || {}).kills || 0));
        return '<table class="lanTable"><thead><tr><th>JOGADOR</th><th>VIDA</th><th>ABATES</th><th>STATUS</th></tr></thead><tbody>' +
            rows.map(r => {
                const s = NET.st[r.id] || { hp: 100, dead: false, kills: 0 };
                return '<tr class="' + (r.id === NET.me ? 'me ' : '') + (s.dead ? 'dead' : '') + '">' +
                    '<td><span class="lanDot" style="background:' + PC[(r.id - 1) % 10] + '"></span>' + esc(r.name) + '</td>' +
                    '<td><span class="lanHp"><i style="width:' + Math.max(0, Math.min(100, s.hp)) + '%"></i></span></td>' +
                    '<td>' + (s.kills || 0) + '</td><td>' + (s.dead ? 'ABATIDO' : 'VIVO') + '</td></tr>';
            }).join('') + '</tbody></table>';
    }

    function feed(k, v, custom) {
        const el = $l('lanFeed');
        if (!el) return;
        const d = document.createElement('div');
        d.className = 'lanFeedRow';
        d.innerHTML = custom ? esc(custom)
            : '<b style="color:' + (PC[(k - 1) % 10] || '#9ca3af') + '">' + esc(nameOf(k) || 'GÁS') + '</b> ☠ <b style="color:' + (PC[(v - 1) % 10] || '#fff') + '">' + esc(nameOf(v)) + '</b>';
        el.appendChild(d);
        setTimeout(() => { d.classList.add('out'); setTimeout(() => d.remove(), 600); }, 4500);
        while (el.children.length > 6) el.firstChild.remove();
    }

    /* ---------------- MENU DE PAUSA ---------------- */
    const _tgp = window.tgp;
    window.tgp = function () {
        if (NET.on && NET.active) { openPause(!NET.menu); return; }
        if (_tgp) _tgp();
    };

    function openPause(on) {
        NET.menu = !!on && NET.menu !== 'end';
        $l('lanPause').style.display = on ? 'flex' : 'none';
        paused = on ? 1 : 0;
        if (on) {
            for (const k in keys) keys[k] = false;
            ms = 0; mr = 0;
            document.exitPointerLock && document.exitPointerLock();
        } else {
            try { const pr = ren.domElement.requestPointerLock(); if (pr && pr.catch) pr.catch(() => { }); } catch (e) { }
        }
    }
    window.pause = function (on) { if (NET.on && NET.active) { openPause(!!on); return; } };
    window.lanResume = function () { openPause(false); };

    /* ---------------- VOLTAR À SALA ---------------- */
    window.lanToRoom = function () { toLobby(); };

    function toLobby() {
        if (!NET.on) return;
        NET.active = false; NET.started = false; NET.over = false; NET.menu = false;
        lanCleanup();
        NET.remotes.clear();
        document.exitPointerLock && document.exitPointerLock();
        ['lanBoard', 'lanPause', 'lanDead', 'end', 'ps', 'hud', 'mm'].forEach(i => { const e = $l(i); if (e) e.style.display = 'none'; });
        $l('lanFeed').innerHTML = '';
        $l('lan').style.display = 'flex';
        showRoom();
        if (NET.role === 'host') broadcast({ t: 'room' });
    }

    function lanCleanup() {
        run = 0; paused = 0;
        try { stopBattleAudio(); } catch (e) { }
        try { ambience(false); } catch (e) { }
        try { footsteps(false); } catch (e) { }
        try { zombieAmbience(false); } catch (e) { }
        try { ['jeepMotor', 'tankMotor', 'tracks', 'plane', 'smoke'].forEach(audioStop); } catch (e) { }
        try { stopVehicleLoops(); } catch (e) { }
        PL = [];
        sc = null;
        p = null;
        G = null;
        try { const pz = $l('pz'); if (pz) pz.style.display = 'none'; } catch (e) { }
        try { showHUD(0); } catch (e) { }
    }

    window.quitToMenu = function () {
        if (NET.peer || NET.on) lanLeave(true);
        location.reload();
    };

    window.lanLeave = function (silent) {
        NET.reconnecting = false;
        closePeer();
        NET.on = false; NET.active = false; NET.started = false; NET.busy = false;
        NET.roster = []; NET.st = {}; NET.remotes.clear(); NET.me = 0;
        NET.menu = false;
        lanCleanup();
        document.exitPointerLock && document.exitPointerLock();
        ['lanBoard', 'lanPause', 'lanDead', 'end', 'ps', 'hud', 'mm', 'lanFeed', 'lanMenuBtn'].forEach(i => { const e = $l(i); if (e) e.style.display = 'none'; });
        if ($l('lanFeed')) $l('lanFeed').innerHTML = '';
        if (silent) return;
        $l('lan').style.display = 'flex';
        showHome();
        setBusy(false);
        lanMsg('VOCÊ SAIU DA SALA.');
    };

    function closePeer() {
        try { NET.conns.forEach(c => { try { c.close(); } catch (e) { } }); } catch (e) { }
        NET.conns.clear();
        try { if (NET.hostConn) NET.hostConn.close(); } catch (e) { }
        NET.hostConn = null;
        try { if (NET.peer) NET.peer.destroy(); } catch (e) { }
        NET.peer = null;
    }

    /* ---------------- TELAS ---------------- */
    function showHome() {
        $l('lanHome').style.display = 'block';
        $l('lanRoom').style.display = 'none';
        $l('lanMsg').textContent = '';
        const nm = lsGet().name;
        if (nm) $l('lanName').value = nm;
        $l('lanName').value = cleanName($l('lanName').value);
        $l('lanName').disabled = false;
        $l('lanCode').disabled = false;
        $l('lanCreateBtn').disabled = false;
        $l('lanJoinBtn').disabled = false;
    }

    function showRoom() {
        $l('lanHome').style.display = 'none';
        $l('lanRoom').style.display = 'block';
        $l('lanRoomCode').textContent = NET.code || '----';
        $l('lanHostActions').style.display = NET.role === 'host' ? 'flex' : 'none';
        $l('lanGuestActions').style.display = NET.role === 'host' ? 'none' : 'block';
        $l('lanMapHint').textContent = NET.role === 'host' ? 'ESCOLHA O MAPA DA PARTIDA.' : 'O HOST ESCOLHE O MAPA.';
        uiRoom();
    }

    function uiRoom() {
        if (!$l('lanPlayers')) return;
        const ul = $l('lanPlayers');
        ul.innerHTML = NET.roster.map(r =>
            '<li class="' + (r.id === NET.me ? 'me' : '') + '"><span class="lanDot" style="background:' + PC[(r.id - 1) % 10] + '"></span>' +
            '<span class="lanNm">' + esc(r.name) + '</span>' +
            (r.id === NET.me ? '<span class="lanTag">VOCÊ</span>' : '') +
            (r.host ? '<span class="lanTag host">HOST</span>' : '') +
            '<span class="lanId">P' + r.id + '</span></li>').join('') ||
            '<li class="lanEmpty">AGUARDANDO JOGADORES...</li>';
        $l('lanCount').textContent = NET.roster.length + '/10';
        const maps = $l('lanMaps');
        maps.innerHTML = (typeof MAPS !== 'undefined' ? MAPS : []).map((m, i) =>
            '<button class="' + (NET.map === i ? 'on' : '') + '" ' + (NET.role !== 'host' ? 'disabled' : '') +
            ' onclick="lanSetMap(' + i + ')">' + esc(m.n) + '</button>').join('');
        $l('lanRoomCode').textContent = NET.code || '----';
        if (NET.role === 'host') {
            $l('lanWait').innerHTML = 'AGUARDANDO INICIALIZAÇÃO DE JOGO<span class="lanDots"><i>.</i><i>.</i><i>.</i></span><small>INICIE QUANDO QUISER — NÃO HÁ MÍNIMO DE JOGADORES</small>';
        } else {
            $l('lanWait').innerHTML = 'AGUARDANDO INICIALIZAÇÃO DE JOGO<span class="lanDots"><i>.</i><i>.</i><i>.</i></span><small>O HOST INICIA A PARTIDA</small>';
        }
    }

    window.lanSetMap = function (i) {
        if (NET.role !== 'host' || typeof MAPS === 'undefined' || !MAPS[+i]) return;
        NET.map = +i;
        broadcastLobby();
        uiRoom();
    };

    function setBusy(b) {
        const a = $l('lanCreateBtn'), j = $l('lanJoinBtn');
        if (a) a.disabled = b;
        if (j) j.disabled = b;
        const nm = $l('lanName'), cd = $l('lanCode');
        if (nm) nm.disabled = b;
        if (cd) cd.disabled = b;
    }

    function lanMsg(t) {
        const m = $l('lanMsg'), r = $l('lanRoomMsg');
        if (m) m.textContent = t || '';
        if (r) r.textContent = t || '';
    }
    window.lanMsg = lanMsg;

    window.openLAN = function () {
        ['menu', 'vw', 'cut', 'end', 'ps'].forEach(i => { const e = $l(i); if (e) e.style.display = 'none'; });
        $l('lan').style.display = 'flex';
        if (NET.peer && NET.on) { showRoom(); return; }
        showHome();
        $l('lanCode').addEventListener('input', e => { e.target.value = e.target.value.toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4); });
        setTimeout(() => $l('lanName').focus(), 50);
    };

    window.lanClose = function () {
        if (NET.peer) lanLeave(true);
        $l('lan').style.display = 'none';
        $l('menu').style.display = 'flex';
    };

    window.lanCopy = function () {
        const c = NET.code || '';
        if (!c) return;
        const done = () => lanMsg('CÓDIGO ' + c + ' COPIADO.');
        if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(c).then(done).catch(() => prompt('CÓDIGO DA SALA:', c));
        else prompt('CÓDIGO DA SALA:', c);
    };

    /* ---------------- GANCHOS NO JOGO ---------------- */
    const _hurt = window.hurt;
    window.hurt = function (n, q) {
        _hurt(n, q);
        if (!(NET.on && NET.active)) return;
        if (!q || q !== p) return;
        if (NET.role !== 'host') {
            if (q.dead && NET.st[NET.me] && !NET.st[NET.me].dead) sendHost({ t: 'dead', k: 0 });
            return;
        }
        const s = NET.st[NET.me];
        if (!s) return;
        s.hp = Math.max(0, q.hp);
        NET.hpMe = s.hp;
        if (q.dead) {
            if (!s.dead) {
                s.dead = true;
                broadcast({ t: 'hp', v: NET.me, hp: 0, dead: 1, k: 0 });
                checkWin(0);
            }
        } else broadcast({ t: 'hp', v: NET.me, hp: Math.round(s.hp) });
    };

    /* ---------------- TECLADO ---------------- */
    addEventListener('keydown', e => {
        if (e.code === 'Tab' && NET.on && NET.active) {
            e.preventDefault();
            $l('lanBoard').style.display = 'block';
            $l('lanBoardBody').innerHTML = boardHTML();
        }
        if (e.code === 'Escape' && NET.on && NET.active && !NET.menu && !document.pointerLockElement) {
            openPause(true);
        }
    });
    addEventListener('keyup', e => { if (e.code === 'Tab' && NET.on) $l('lanBoard').style.display = 'none'; });
    document.addEventListener('pointerlockchange', () => {
        if (NET.on && NET.active && run && !NET.over && !document.pointerLockElement && !NET.menu) openPause(true);
    });
    addEventListener('blur', () => { if (NET.on) $l('lanBoard').style.display = 'none'; });

    // Mantém o DataChannel vivo também enquanto a sala aguarda o host.
    // Algumas redes/NAT encerram canais ociosos depois de alguns segundos.
    setInterval(() => { if (NET.on && NET.role === 'client') sendHost({ t: 'ping', ts: now() }); }, 3000);
    addEventListener('pagehide', () => { try { if (NET.peer) NET.peer.destroy(); } catch (e) { } });

    NET.debug = {
        hit: function (v, d, k) {
            if (NET.role === 'host') hostDamage(v, d, k || NET.me);
            else sendHost({ t: 'hit', v, d: r2(d) });
        },
        splash: function (x, y, z, r, d) { window.lanSplash(x, y, z, r, d); },
        land: function () { if (p) { p.y = .2; p.vy = -25; p.st = 'fall'; } },
        jump: function () { try { jump(); } catch (e) { } },
        state: function () { return NET.st; },
        remotes: function () { return [...NET.remotes.keys()]; },
        me: function () { return p ? { x: p.x, y: p.y, z: p.z, hp: p.hp, dead: p.dead, st: p.st, mode: mode } : null; }
    };

    const nm = lsGet().name;
    if (nm) { $l('lanName').value = nm; }
})();
