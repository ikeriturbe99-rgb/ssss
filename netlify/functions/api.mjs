// ELITE BATTLE — API. Netlify Functions + Netlify Blobs.
// ADMIN_USER, ADMIN_PASS y SESSION_SECRET viven en variables de entorno de Netlify (nunca en el código).
import { getStore } from "@netlify/blobs";
import { createHmac, timingSafeEqual } from "node:crypto";

const DEF = {
  brand: "ELITE BATTLE", slogan: "La arena oficial de Fortnite en México", logoUrl: "", logoVer: 0,
  name: "TORNEO RELÁMPAGO SOLITARIO #01", mode: "Battle Royale Solitario", date: "2026-12-05T20:00",
  prize: "1 SKIN DE FORTNITE A ELECCIÓN (Hasta 1,500 Pavos)", prizeExtra: "", price: 50, limit: 50, open: true,
  rules: "Servidor: NA-Central\nProhibido el teaming y cualquier tipo de hack\nManda tu comprobante dentro de 30 minutos o se libera tu lugar\nEl código de la sala privada te llega por WhatsApp cuando tu pago esté confirmado",
  bank: "Mercado Pago\nTitular: (tu nombre)\nCLABE: (tu CLABE de 18 dígitos)", mp: "", wa: "524438391281", host: "", payBank: "Mercado Pago", payHolder: "", payClabe: "",
  liveOn: false, liveName: "", liveUrl: "", bountyOn: false, bountyEpic: "", bountyReward: "",
  prizePct: 50, commMode: "pct", commPct: 20, proPct: 20, elitePct: 20, commFixed: 10, rankPro: 10, rankElite: 30, minFollowers: 1500,
  pWin: 60, p2: 53, p3: 49, p410: 35, p1125: 20, pKill: 2,
  clubReq: "Necesitas mínimo 1,500 seguidores en TikTok, Twitch, YouTube o Kick. Sin entrevistas: llenas tu solicitud, la revisamos y te avisamos por WhatsApp.\n• Código de Creador propio\n• Pagos directos por depósito por cada jugador que use tu código en cualquier torneo\n• Tráfico en vivo hacia tu canal desde nuestra web oficial",
  hostBenefits: "Si tienes Código de Apoya a un Creador de Epic Games y nos ayudas a abrir partidas privadas de 50 a 100 jugadores:\n• Insignia dorada 👑 HOST OFICIAL\n• Bono negociable desde $100 MXN fijos o +5% de comisión extra en adelante (según acuerdo directo con la directiva)\n• Tráfico en directo hacia tu canal\n• Entrada gratuita",
  coachesDesc: "Los coaches del club entrenan gratis a la comunidad a cambio de apoyo en sus redes: sigue su canal, pide tu clase y listo.",
  faq: "¿Cómo me inscribo?\nVe a Torneo Actual, escribe tu Epic ID y tu WhatsApp, y recibe tu ticket con los datos de pago.\n\n¿Cómo cobro si gano?\nEl premio se entrega por el medio acordado (skin, pavos o depósito). Te contactamos por WhatsApp con tu Epic ID.\n\n¿Cómo gano comisiones como creador?\nÚnete al Club, recibe tu Código de Creador y gana por cada jugador confirmado que se inscriba con él.\n\n¿Cómo pido coaching gratis?\nEn la pestaña Coaches elige un coach, sigue su canal y pulsa Solicitar Clase Gratis.\n\n¿Qué pasa si hago trampa?\nHay 3 strikes: el 1 y el 2 suspenden un torneo y quedan exhibidos; el 3 es expulsión de por vida.",
  phr1: "Todos cometemos errores, pero los verdaderos campeones se levantan jugando limpio. La comunidad olvida un tropiezo si vuelves demostrando quién eres.\nUn error no define tu carrera; cumple tu suspensión y regresa a la arena con honor.\nTienes una segunda oportunidad para demostrar tu verdadero nivel sin atajos. ¡Redímete!",
  phr2: "Desperdiciaste tu oportunidad de redención; quedas exhibido frente al Club antes de tu expulsión definitiva.\nEl talento real no necesita trampas. Estás a un solo error de perder tu lugar para siempre.\nSegunda falta registrada: la comunidad ya sabe cómo juegas. Última advertencia.",
  phr3: "Sin honor ni segundas oportunidades: expulsado del Club para siempre.\nQuedas vetado de por vida de toda competencia oficial por hacer trampa.",
  sponsors: [], lw: "", tt: "", ig: "", dc: "", yt: "",
};
// tipo: s=texto, u=https, n=número, i=entero, p=porcentaje, d=dígitos, b=sí/no, m=modo comisión
const SCH = {
  brand: ["s", 30], slogan: ["s", 120], logoUrl: ["u"], name: ["s", 80], mode: ["s", 50], date: ["s", 25], prize: ["s", 160], prizeExtra: ["s", 600],
  price: ["n"], limit: ["i"], open: ["b"], rules: ["s", 1500], bank: ["s", 400], payBank: ["s", 60], payHolder: ["s", 80], payClabe: ["s", 40], mp: ["u"], wa: ["d"], host: ["s", 60],
  liveOn: ["b"], liveName: ["s", 60], liveUrl: ["u"], bountyOn: ["b"], bountyEpic: ["s", 30], bountyReward: ["s", 100],
  prizePct: ["p"], commMode: ["m"], commPct: ["p"], proPct: ["p"], elitePct: ["p"], commFixed: ["n"], rankPro: ["i"], rankElite: ["i"], minFollowers: ["i"],
  pWin: ["n"], p2: ["n"], p3: ["n"], p410: ["n"], p1125: ["n"], pKill: ["n"],
  clubReq: ["s", 1500], hostBenefits: ["s", 1500], coachesDesc: ["s", 900], faq: ["s", 5000], phr1: ["s", 3000], phr2: ["s", 3000], phr3: ["s", 3000],
  lw: ["u"], tt: ["u"], ig: ["u"], dc: ["u"], yt: ["u"],
};
const SEED = [["Shadow_MX", 1], ["NovaKid77", 1], ["Aztec_Sniper", 1], ["LunaGG", 0], ["TacoBuilder", 0]];
const PLATFORMS = ["TikTok", "Twitch", "YouTube", "Kick"];
const RANKS = ["Unreal", "Champion", "Elite", "Diamond", "Platinum", "Gold", "Silver", "Bronze"];
const SPECS = ["Boxfights", "Rotaciones", "Aim", "Construcción", "General"];

const store = () => getStore({ name: "torneo", consistency: "strong" });
const J = (d, s = 200) => new Response(JSON.stringify(d), { status: s, headers: { "content-type": "application/json", "cache-control": "no-store" } });
const uid = () => crypto.randomUUID();
const R2 = (x) => Math.round(x * 100) / 100;

// Carga y "migra" sin borrar nada: datos viejos se conservan, campos nuevos se completan.
async function load() {
  const st = await store().get("state", { type: "json" });
  if (!st) {
    const fresh = { settings: { ...DEF }, creators: [], coaches: [], hall: [], strikes: [], streaks: {}, scores: [],
      players: SEED.map((s, i) => ({ id: "s" + (i + 1), slot: i + 1, epic: s[0], wa: "55123400" + (10 + i), paid: !!s[1], ref: "", discount: 0, t: Date.now() })) };
    await save(fresh);
    return fresh;
  }
  st.settings = { ...DEF, ...st.settings };
  for (const k of ["creators", "coaches", "hall", "strikes", "scores"]) st[k] = st[k] || [];
  st.streaks = st.streaks || {};
  st.players = (st.players || []).map((p) => ({ ref: "", discount: 0, ...p }));
  return st;
}
const save = (s) => store().setJSON("state", s);

// ---------- cuentas ----------
const paidAmt = (p, s) => Math.max(0, (+s.price || 0) - (+p.discount || 0));
const refPlayers = (st, c) => st.players.filter((p) => p.paid && p.ref === c.code);
const total = (st, c) => (c.lifetime || 0) + refPlayers(st, c).length;
const rankIdx = (st, c) => { const n = total(st, c); return n >= st.settings.rankElite ? 2 : n >= st.settings.rankPro ? 1 : 0; };
function owedParts(st, c) {
  const s = st.settings, ps = refPlayers(st, c), rate = [s.commPct, s.proPct, s.elitePct][rankIdx(st, c)];
  const base = ps.reduce((a, p) => a + (s.commMode === "fixed" ? +s.commFixed || 0 : (paidAmt(p, s) * rate) / 100), 0);
  const isHost = s.host === c.id && c.host;
  const bonus = isHost ? (c.bonusMode === "pct" ? (ps.reduce((a, p) => a + paidAmt(p, s), 0) * (+c.bonusVal || 0)) / 100 : +c.bonusVal || 0) : 0;
  return { base: R2(base), bonus: R2(bonus), owed: R2(base + bonus), refs: ps.length };
}
const placePts = (s, t) => (t === 1 ? s.pWin : t === 2 ? s.p2 : t === 3 ? s.p3 : t <= 10 ? s.p410 : t <= 25 ? s.p1125 : 0);
function warLeader(st) {
  const m = {}; st.scores.forEach((r) => { if (r.ref) m[r.ref] = (m[r.ref] || 0) + r.pts; });
  const top = Object.entries(m).sort((a, b) => b[1] - a[1])[0];
  if (!top) return "";
  const c = st.creators.find((x) => x.code === top[0]);
  return c ? c.name : top[0];
}
const streakOf = (st, epic) => (st.streaks[epic.toLowerCase()] || {}).count || 0;
const strikeOf = (st, epic) => st.strikes.find((x) => x.epic.toLowerCase() === epic.toLowerCase());

function publicView(st) {
  const { prizePct, ...pub } = st.settings;
  const hc = st.creators.find((c) => c.id === st.settings.host && c.status === "approved");
  pub.hostName = hc ? hc.name : "";
  pub.logo = st.settings.logoVer ? "/api/logo?v=" + st.settings.logoVer : st.settings.logoUrl;
  return {
    settings: pub,
    players: st.players.map((p) => ({ slot: p.slot, epic: p.epic, paid: p.paid, ref: p.ref, streak: streakOf(st, p.epic), t: p.t })),
    creators: st.creators.filter((c) => c.status === "approved").map((c) => ({ id: c.id, name: c.name, platform: c.platform, url: c.url, code: c.code, host: !!c.host, refs: total(st, c), votes: c.votes || 0, rank: rankIdx(st, c), since: c.approvedAt || c.t || 0 })),
    coaches: st.coaches.filter((c) => c.status === "approved").map((c) => ({ id: c.id, name: c.name, platform: c.platform, url: c.url, rank: c.rank, specialty: c.specialty, schedule: c.schedule, wa: c.showWa ? c.wa : "" })),
    hall: st.hall.slice(0, 10),
    strikes: st.strikes.map((x) => ({ id: x.id, epic: x.epic, level: x.level, reason: x.reason, proof: x.level >= 2 ? x.proof : "", active: x.active })),
    scores: st.scores.map((r) => ({ epic: r.epic, ref: r.ref, games: r.games, wins: r.wins, kills: r.kills, pts: r.pts })),
  };
}
function adminView(st) {
  const s = st.settings;
  const creators = st.creators.map((c) => ({ ...c, ...(c.status === "approved" ? owedParts(st, c) : {}), total: total(st, c), rankIdx: rankIdx(st, c) }));
  const gross = st.players.filter((p) => p.paid).reduce((a, p) => a + paidAmt(p, s), 0);
  const prizes = (gross * s.prizePct) / 100, comm = creators.reduce((a, c) => a + (c.owed || 0), 0);
  const paidOut = creators.reduce((a, c) => a + (+c.paidOut || 0), 0);
  return { ...st, creators, players: st.players.map((p) => ({ ...p, streak: streakOf(st, p.epic), pay: paidAmt(p, s) })),
    calc: { gross: R2(gross), prizes: R2(prizes), comm: R2(comm), paidOut: R2(paidOut), net: R2(gross - prizes - comm), pendingPay: st.players.filter((p) => !p.paid).length, newReq: st.creators.filter((c) => c.status === "pending").length + st.coaches.filter((c) => c.status === "pending").length, leader: warLeader(st) } };
}

// ---------- sesión admin: token firmado, 8 h ----------
const secret = () => process.env.SESSION_SECRET || "";
const sign = (exp) => createHmac("sha256", secret()).update(String(exp)).digest("hex");
const mkToken = () => { const exp = Date.now() + 8 * 3600e3; return exp + "." + sign(exp); };
function authed(req) {
  const [exp, sig] = (req.headers.get("authorization") || "").replace("Bearer ", "").split(".");
  if (!exp || !sig || !secret() || Date.now() > +exp) return false;
  const g = Buffer.from(sign(exp)), h = Buffer.from(sig);
  return g.length === h.length && timingSafeEqual(g, h);
}
const same = (a, b) => { const x = Buffer.from(String(a)), y = Buffer.from(String(b)); return x.length === y.length && timingSafeEqual(x, y); };
async function hit(key, max, ms) {
  const s = store(), now = Date.now(), r = (await s.get(key, { type: "json" })) || { n: 0, t: now };
  if (now - r.t > ms) { r.n = 0; r.t = now; }
  if (r.n >= max) return false;
  r.n++; await s.setJSON(key, r); return true;
}

const clean = (v, n) => String(v ?? "").replace(/[\u0000-\u0009\u000b-\u001f<>]/g, "").trim().slice(0, n);
const num = (v, d) => (v === undefined || v === "" || !Number.isFinite(+v) || +v < 0 ? d : +v);
const url = (v) => { const s = clean(v, 400); return /^https:\/\//.test(s) ? s : ""; };
const normCode = (v) => String(v || "").toUpperCase().replace(/[^A-Z0-9_-]/g, "").slice(0, 16);
function followersNum(v) {
  const m = String(v).toLowerCase().replace(/[,\s]/g, "").match(/^(\d+(?:\.\d+)?)([km])?$/);
  return m ? Math.round(+m[1] * (m[2] === "k" ? 1e3 : m[2] === "m" ? 1e6 : 1)) : 0;
}
function applySettings(cur, s) {
  const o = { ...cur };
  for (const [k, [t, m]] of Object.entries(SCH)) {
    if (s[k] === undefined) continue;
    const v = s[k];
    o[k] = t === "s" ? clean(v, m) : t === "u" ? url(v) : t === "n" ? num(v, cur[k]) : t === "i" ? Math.floor(num(v, cur[k])) : t === "p" ? Math.min(100, num(v, cur[k]))
      : t === "d" ? String(v).replace(/\D/g, "").slice(0, 15) : t === "b" ? !!v : v === "fixed" ? "fixed" : "pct";
  }
  for (const k of ["name", "brand"]) if (!o[k]) o[k] = cur[k];
  if (["payBank", "payHolder", "payClabe"].some((k) => s[k] !== undefined) && s.bank === undefined) {
    const b = [o.payBank && "Banco: " + o.payBank, o.payHolder && "Titular: " + o.payHolder, o.payClabe && "CLABE: " + o.payClabe].filter(Boolean).join("\n");
    if (b) o.bank = b;
  }
  o.limit = Math.max(1, o.limit); o.rankPro = Math.max(1, o.rankPro); o.rankElite = Math.max(1, o.rankElite);
  if (Array.isArray(s.sponsors)) o.sponsors = s.sponsors.slice(0, 24).map((x) => ({ name: clean(x.name, 40), offer: clean(x.offer, 140), url: url(x.url) })).filter((x) => x.name);
  return o;
}

export default async (req, ctx) => {
  const path = new URL(req.url).pathname.replace(/^\/api\/?/, "").replace(/\/$/, "");
  const ip = ctx?.ip || req.headers.get("x-nf-client-connection-ip") || "x";
  const body = async () => req.json().catch(() => ({}));
  try {
    if (req.method === "GET" && path === "public") return J(publicView(await load()));

    if (req.method === "GET" && path === "logo") {
      const d = (await store().get("logo")) || "", m = d.match(/^data:(image\/[a-z]+);base64,(.+)$/);
      if (!m) return new Response("", { status: 404 });
      return new Response(Buffer.from(m[2], "base64"), { headers: { "content-type": m[1], "cache-control": "public, max-age=86400" } });
    }

    if (req.method === "GET" && path === "player") {
      if (!(await hit("lk:" + ip, 120, 10 * 60e3))) return J({ error: "Demasiadas consultas. Espera unos minutos." }, 429);
      const epic = clean(new URL(req.url).searchParams.get("epic"), 30);
      if (epic.length < 3) return J({ error: "Escribe tu Epic ID." }, 400);
      const st = await load(), p = st.players.find((x) => x.epic.toLowerCase() === epic.toLowerCase()), sk = strikeOf(st, epic);
      const streak = streakOf(st, epic);
      return J({ epic: p ? p.epic : sk ? sk.epic : (st.streaks[epic.toLowerCase()] || {}).epic || epic, known: !!(p || sk || streak), streak,
        strike: sk ? { level: sk.level, reason: sk.reason, proof: sk.level >= 2 ? sk.proof : "", active: sk.active } : null,
        ticket: p ? { slot: p.slot, paid: p.paid, ref: p.ref, price: paidAmt(p, st.settings), discount: p.discount || 0 } : null });
    }

    if (req.method === "POST" && path === "register") {
      if (!(await hit("reg:" + ip, 3, 10 * 60e3))) return J({ error: "Demasiados intentos. Espera unos minutos." }, 429);
      const b = await body(), epic = clean(b.epic, 30), wa = String(b.wa || "").replace(/\D/g, ""), ref = normCode(b.ref);
      if (epic.length < 3) return J({ error: "Escribe tu Epic ID (mínimo 3 caracteres)." }, 400);
      if (!/^\d{10}$/.test(wa)) return J({ error: "El WhatsApp debe tener 10 dígitos." }, 400);
      const st = await load(), sk = strikeOf(st, epic);
      if (sk && sk.level === 3) return J({ error: "EXPULSADO DE POR VIDA POR TRAMPAS — ACCESO DENEGADO PARA SIEMPRE.", strike: 3, epic: sk.epic }, 403);
      if (sk && sk.active) return J({ error: `Tienes Strike ${sk.level} con suspensión activa para este torneo. Motivo: ${sk.reason || "falta registrada"}. Podrás volver en el siguiente torneo.`, strike: sk.level }, 403);
      if (ref && !st.creators.some((c) => c.status === "approved" && c.code === ref)) return J({ error: "Ese Código de Creador no existe. Revísalo o déjalo en blanco." }, 400);
      if (!st.settings.open || st.players.length >= st.settings.limit) return J({ error: "Las inscripciones están cerradas." }, 409);
      if (st.players.some((p) => p.epic.toLowerCase() === epic.toLowerCase())) return J({ error: "Ese Epic ID ya está registrado." }, 409);
      const used = new Set(st.players.map((p) => p.slot)); let slot = 1; while (used.has(slot)) slot++;
      st.players.push({ id: uid(), slot, epic, wa, paid: false, ref, discount: 0, t: Date.now() });
      await save(st);
      return J({ slot, epic, ref });
    }

    if (req.method === "POST" && path === "vote") {
      const b = await body(), code = normCode(b.code), st = await load(), c = st.creators.find((x) => x.status === "approved" && x.code === code);
      if (!c) return J({ error: "Creador no encontrado." }, 404);
      if (!(await hit(`vote:${ip}:${code}`, 1, 24 * 3600e3))) return J({ error: "Ya apoyaste a este creador hoy. ¡Gracias!" }, 429);
      c.votes = (c.votes || 0) + 1; await save(st);
      return J({ votes: c.votes });
    }

    if (req.method === "POST" && path === "join") {
      if (!(await hit("join:" + ip, 4, 30 * 60e3))) return J({ error: "Demasiadas solicitudes. Intenta más tarde." }, 429);
      const b = await body(), coach = b.type === "coach";
      const name = clean(b.name, 40), platform = PLATFORMS.includes(b.platform) ? b.platform : "", link = url(b.url), followers = clean(b.followers, 20), wa = String(b.wa || "").replace(/\D/g, "");
      if (name.length < 3) return J({ error: "Escribe tu nombre o Epic ID." }, 400);
      if (!platform) return J({ error: "Elige tu plataforma principal." }, 400);
      if (!link) return J({ error: "El enlace debe empezar con https://" }, 400);
      if (!/^\d{10}$/.test(wa)) return J({ error: "El WhatsApp debe tener 10 dígitos." }, 400);
      const st = await load(), list = coach ? st.coaches : st.creators;
      if (list.length >= 300) return J({ error: "Solicitudes saturadas, intenta más tarde." }, 409);
      if (list.some((c) => c.name.toLowerCase() === name.toLowerCase())) return J({ error: "Ya recibimos una solicitud con ese nombre." }, 409);
      if (coach) {
        const rank = RANKS.includes(b.rank) ? b.rank : "", specialty = SPECS.includes(b.specialty) ? b.specialty : "";
        if (!rank) return J({ error: "Elige tu rango en Fortnite." }, 400);
        if (!specialty) return J({ error: "Elige tu especialidad." }, 400);
        st.coaches.push({ id: uid(), name, platform, url: link, rank, specialty, followers, wa, schedule: clean(b.schedule, 120), showWa: false, status: "pending", t: Date.now() });
      } else {
        const f = followersNum(followers), min = st.settings.minFollowers;
        if (!f) return J({ error: "Indica tus seguidores aproximados (ej. 2500 o 2.5k)." }, 400);
        if (f < min) return J({ error: `Para el Club necesitas mínimo ${min.toLocaleString("es-MX")} seguidores. ¡Vuelve cuando los tengas!` }, 400);
        st.creators.push({ id: uid(), name, platform, url: link, followers, followersNum: f, wa, hasEpicCode: !!b.epicCode, code: "", status: "pending", paidOut: 0, votes: 0, lifetime: 0, host: false, bonusMode: "fixed", bonusVal: 0, t: Date.now() });
      }
      await save(st);
      return J({ ok: true });
    }

    if (req.method === "POST" && path === "login") {
      if (!(await hit("login:" + ip, 5, 15 * 60e3))) return J({ error: "Demasiados intentos. Intenta en 15 minutos." }, 429);
      const b = await body(), u = process.env.ADMIN_USER || "", p = process.env.ADMIN_PASS || "";
      if (!u || !p || !secret()) return J({ error: "Faltan las variables de entorno en Netlify." }, 500);
      if (same(b.user, u) & same(b.pass, p)) return J({ token: mkToken() });
      return J({ error: "Usuario o contraseña incorrectos." }, 401);
    }

    if (!authed(req)) return J({ error: "Sesión no válida." }, 401);
    if (req.method === "GET" && path === "admin-state") return J(adminView(await load()));

    if (req.method === "POST" && path === "admin") {
      const b = await body(), a = b.action, st = await load(), s = st.settings;
      const find = (arr) => arr.find((x) => x.id === b.id);
      if (a === "settings") st.settings = applySettings(s, b.settings || {});
      else if (a === "toggle") s.open = !s.open;
      else if (a === "pay") { const p = find(st.players); if (p) p.paid = !!b.paid; }
      else if (a === "discount") { const p = find(st.players); if (p) p.discount = Math.min(+s.price || 0, num(b.amount, 0)); }
      else if (a === "del") st.players = st.players.filter((x) => x.id !== b.id);
      else if (a === "strike") {
        const epic = clean(b.epic, 30), lv = [1, 2, 3].includes(+b.level) ? +b.level : 0;
        if (epic.length < 3 || !lv) return J({ error: "Escribe el Epic ID y elige el nivel de falta." }, 400);
        let x = strikeOf(st, epic); if (!x) { x = { id: uid(), epic }; st.strikes.push(x); }
        Object.assign(x, { epic, level: lv, reason: clean(b.reason, 200), proof: url(b.proof), active: true, t: Date.now() });
      } else if (a === "strikeUp") { const x = find(st.strikes); if (x) { x.level = Math.min(3, x.level + 1); x.active = true; } }
      else if (a === "strikeDel") st.strikes = st.strikes.filter((x) => x.id !== b.id);
      else if (a === "scoreAdd") {
        const p = find(st.players), top = Math.floor(num(b.top, 0)), kills = Math.floor(num(b.kills, 0));
        if (!p || top < 1) return J({ error: "Elige un jugador e indica en qué Top quedó." }, 400);
        const pts = placePts(s, top) + kills * s.pKill, k = p.epic.toLowerCase();
        let r = st.scores.find((x) => x.key === k); if (!r) { r = { key: k, epic: p.epic, ref: p.ref, games: 0, wins: 0, kills: 0, pts: 0 }; st.scores.push(r); }
        r.ref = p.ref || r.ref; r.games++; r.wins += top === 1 ? 1 : 0; r.kills += kills; r.pts += pts;
      } else if (a === "scoreSet") {
        const p = find(st.players), g = Math.floor(num(b.games, 0)), w = Math.floor(num(b.wins, 0)), kl = Math.floor(num(b.kills, 0));
        if (!p) return J({ error: "Jugador no encontrado." }, 404);
        const k = p.epic.toLowerCase();
        let r = st.scores.find((x) => x.key === k); if (!r) { r = { key: k, epic: p.epic, ref: p.ref, games: 0, wins: 0, kills: 0, pts: 0 }; st.scores.push(r); }
        if (r.extra === undefined) r.extra = r.pts - (r.wins * s.pWin + r.kills * s.pKill);
        r.ref = p.ref || r.ref; r.games = Math.max(g, w); r.wins = w; r.kills = kl; r.pts = w * s.pWin + kl * s.pKill + r.extra;
      } else if (a === "scoreReset") st.scores = [];
      else if (a === "crown") {
        const w = (v) => clean(v, 30), tid = s.name + "|" + s.date;
        const e = { id: uid(), tid, date: Date.now(), name: s.name, first: w(b.first), second: w(b.second), third: w(b.third), community: warLeader(st) };
        if (st.hall[0] && st.hall[0].tid === tid) st.hall[0] = e; else st.hall.unshift(e);
        st.hall = st.hall.slice(0, 30);
      } else if (a === "coachAdd") {
        const name = clean(b.name, 40), link = url(b.url), wa = String(b.wa || "").replace(/\D/g, "");
        if (name.length < 3 || !PLATFORMS.includes(b.platform) || !link || !RANKS.includes(b.rank) || !SPECS.includes(b.specialty)) return J({ error: "Completa nombre, plataforma, link (https), rango y especialidad." }, 400);
        if (wa && wa.length !== 10) return J({ error: "El WhatsApp debe tener 10 dígitos (o déjalo vacío)." }, 400);
        st.coaches.push({ id: uid(), name, platform: b.platform, url: link, rank: b.rank, specialty: b.specialty, followers: "", wa, schedule: clean(b.schedule, 120), showWa: !!b.showWa && !!wa, status: "approved", t: Date.now() });
      }
      else if (a === "finish") {
        st.players.filter((p) => p.paid).forEach((p) => { const k = p.epic.toLowerCase(); const x = st.streaks[k] || { epic: p.epic, count: 0 }; x.count++; st.streaks[k] = x; });
        st.creators.forEach((c) => { c.lifetime = (c.lifetime || 0) + refPlayers(st, c).length; c.paidOut = 0; });
        st.strikes.forEach((x) => { if (x.level < 3) x.active = false; });
        st.players = []; st.scores = [];
      } else if (a === "creatorApprove") {
        const c = find(st.creators), code = normCode(b.code);
        if (!c) return J({ error: "Solicitud no encontrada." }, 404);
        if (code.length < 3) return J({ error: "El código debe tener al menos 3 letras o números." }, 400);
        if (st.creators.some((x) => x.id !== c.id && x.code === code)) return J({ error: "Ese código ya lo usa otro creador." }, 409);
        c.code = code; c.status = "approved"; c.approvedAt = Date.now();
      } else if (a === "creatorRemove") { st.creators = st.creators.filter((x) => x.id !== b.id); if (s.host === b.id) s.host = ""; }
      else if (a === "creatorSave") { const c = find(st.creators); if (c) { c.host = !!b.host; c.bonusMode = b.bonusMode === "pct" ? "pct" : "fixed"; c.bonusVal = num(b.bonusVal, 0); if (!c.host && s.host === c.id) s.host = ""; } }
      else if (a === "creatorPay") { const c = find(st.creators); if (c) c.paidOut = owedParts(st, c).owed; }
      else if (a === "coachSave") {
        const c = find(st.coaches); if (!c) return J({ error: "Coach no encontrado." }, 404);
        if (RANKS.includes(b.rank)) c.rank = b.rank; if (SPECS.includes(b.specialty)) c.specialty = b.specialty;
        c.schedule = clean(b.schedule, 120); c.showWa = !!b.showWa; if (b.approve) c.status = "approved";
      } else if (a === "coachRemove") st.coaches = st.coaches.filter((x) => x.id !== b.id);
      else if (a === "logo") {
        const d = String(b.dataUrl || "");
        if (!/^data:image\/(png|jpeg|webp|gif);base64,[A-Za-z0-9+/=]+$/.test(d) || d.length > 450000) return J({ error: "Imagen no válida o muy pesada." }, 400);
        await store().set("logo", d); s.logoVer = Date.now();
      } else if (a === "logoClear") { await store().delete("logo"); s.logoVer = 0; }
      else return J({ error: "Acción desconocida." }, 400);
      await save(st);
      return J(adminView(st));
    }
    return J({ error: "No encontrado." }, 404);
  } catch (e) {
    return J({ error: "Error del servidor." }, 500);
  }
};

export const config = { path: "/api/*" };
