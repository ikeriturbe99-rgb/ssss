// API del torneo + Club de Creadores. Netlify Functions + Netlify Blobs.
// Usuario, contraseña y llave de sesión viven en variables de entorno de Netlify (nunca en el código).
import { getStore } from "@netlify/blobs";
import { createHmac, timingSafeEqual } from "node:crypto";

const DEF = {
  name: "TORNEO RELÁMPAGO SOLITARIO #01",
  date: "2026-12-05T20:00",
  prize: "1 SKIN DE FORTNITE A ELECCIÓN (Hasta 1,500 Pavos)",
  price: 50,
  limit: 50,
  open: true,
  rules:
    "Servidor: NA-Central\nProhibido el teaming y cualquier tipo de hack\nManda tu comprobante dentro de 30 minutos o se libera tu lugar\nEl código de la sala privada te llega por WhatsApp cuando tu pago esté confirmado",
  bank: "Mercado Pago\nTitular: (tu nombre)\nCLABE: (tu CLABE de 18 dígitos)",
  mp: "",
  wa: "524438391281",
  ig: "",
  tt: "",
  // Reparto (editable en el panel): 50% premios / 20% creadores / 30% organizador (lo que sobra)
  prizePct: 50,
  commMode: "pct", // "pct" = % del boleto, "fixed" = monto fijo por referido
  commPct: 20,
  commFixed: 10,
};
const SEED = [["Shadow_MX", 1], ["NovaKid77", 1], ["Aztec_Sniper", 1], ["LunaGG", 0], ["TacoBuilder", 0]];
const PLATFORMS = ["Twitch", "YouTube", "TikTok", "Kick"];

const store = () => getStore({ name: "torneo", consistency: "strong" });
const J = (d, s = 200) =>
  new Response(JSON.stringify(d), { status: s, headers: { "content-type": "application/json", "cache-control": "no-store" } });

// Carga el estado y lo "migra" sin borrar nada: datos viejos se conservan, campos nuevos se completan.
async function load() {
  const st = await store().get("state", { type: "json" });
  if (!st) {
    const fresh = {
      settings: { ...DEF },
      creators: [],
      players: SEED.map((s, i) => ({ id: "s" + (i + 1), slot: i + 1, epic: s[0], wa: "55123400" + (10 + i), paid: !!s[1], ref: "", t: Date.now() })),
    };
    await save(fresh);
    return fresh;
  }
  st.settings = { ...DEF, ...st.settings };
  st.creators = st.creators || [];
  st.players = (st.players || []).map((p) => ({ ref: "", ...p }));
  return st;
}
const save = (s) => store().setJSON("state", s);

// ---- cuentas del Club ----
const commPer = (s) => (s.commMode === "fixed" ? +s.commFixed || 0 : ((+s.price || 0) * (+s.commPct || 0)) / 100);
const confirmedBy = (st, code) => st.players.filter((p) => p.paid && p.ref === code).length;
const owed = (st, c) => Math.round(confirmedBy(st, c.code) * commPer(st.settings) * 100) / 100;

// ---- sesión de admin: token firmado con expiración de 8 horas ----
const secret = () => process.env.SESSION_SECRET || "";
const sign = (exp) => createHmac("sha256", secret()).update(String(exp)).digest("hex");
const mkToken = () => { const exp = Date.now() + 8 * 3600e3; return exp + "." + sign(exp); };
function authed(req) {
  const t = (req.headers.get("authorization") || "").replace("Bearer ", "");
  const [exp, sig] = t.split(".");
  if (!exp || !sig || !secret() || Date.now() > +exp) return false;
  const good = Buffer.from(sign(exp)), got = Buffer.from(sig);
  return good.length === got.length && timingSafeEqual(good, got);
}
const same = (a, b) => {
  const x = Buffer.from(String(a)), y = Buffer.from(String(b));
  return x.length === y.length && timingSafeEqual(x, y);
};

// ---- límites por IP (anti fuerza bruta y anti spam) ----
async function hit(key, max, windowMs) {
  const s = store(), now = Date.now();
  const r = (await s.get(key, { type: "json" })) || { n: 0, t: now };
  if (now - r.t > windowMs) { r.n = 0; r.t = now; }
  if (r.n >= max) return false;
  r.n++; await s.setJSON(key, r); return true;
}

const clean = (v, n) => String(v ?? "").replace(/[\u0000-\u001f<>]/g, "").trim().slice(0, n);
const num = (v, d) => (v === undefined || v === "" || !Number.isFinite(+v) || +v < 0 ? d : +v);
const pct = (v, d) => Math.min(100, num(v, d));
const url = (v) => { const s = clean(v, 300); return /^https:\/\//.test(s) ? s : ""; };
const normCode = (v) => String(v || "").toUpperCase().replace(/[^A-Z0-9_-]/g, "").slice(0, 16);

export default async (req, ctx) => {
  const path = new URL(req.url).pathname.replace(/^\/api\/?/, "").replace(/\/$/, "");
  const ip = ctx?.ip || req.headers.get("x-nf-client-connection-ip") || "x";
  try {
    // Público: nada de WhatsApp, ni reparto interno, ni solicitudes pendientes
    if (req.method === "GET" && path === "public") {
      const { settings, players, creators } = await load();
      const { prizePct, ...pub } = settings;
      return J({
        settings: pub,
        players: players.map(({ slot, epic, paid }) => ({ slot, epic, paid })),
        creators: creators.filter((c) => c.status === "approved").map(({ name, platform, url, code }) => ({ name, platform, url, code })),
      });
    }

    if (req.method === "POST" && path === "register") {
      if (!(await hit("reg:" + ip, 3, 10 * 60e3))) return J({ error: "Demasiados intentos. Espera unos minutos." }, 429);
      const b = await req.json().catch(() => ({}));
      const epic = clean(b.epic, 16), wa = String(b.wa || "").replace(/\D/g, ""), ref = normCode(b.ref);
      if (epic.length < 3) return J({ error: "Escribe tu Epic ID (mínimo 3 caracteres)." }, 400);
      if (!/^\d{10}$/.test(wa)) return J({ error: "El WhatsApp debe tener 10 dígitos." }, 400);
      const st = await load();
      if (ref && !st.creators.some((c) => c.status === "approved" && c.code === ref))
        return J({ error: "Ese Código de Creador no existe. Revísalo o déjalo en blanco." }, 400);
      if (!st.settings.open || st.players.length >= st.settings.limit) return J({ error: "Las inscripciones están cerradas." }, 409);
      if (st.players.some((p) => p.epic.toLowerCase() === epic.toLowerCase())) return J({ error: "Ese Epic ID ya está registrado." }, 409);
      const used = new Set(st.players.map((p) => p.slot));
      let slot = 1; while (used.has(slot)) slot++;
      st.players.push({ id: crypto.randomUUID(), slot, epic, wa, paid: false, ref, t: Date.now() });
      await save(st);
      return J({ slot, epic, ref });
    }

    if (req.method === "POST" && path === "creator-request") {
      if (!(await hit("cr:" + ip, 3, 30 * 60e3))) return J({ error: "Demasiadas solicitudes. Intenta más tarde." }, 429);
      const b = await req.json().catch(() => ({}));
      const name = clean(b.name, 40), platform = PLATFORMS.includes(b.platform) ? b.platform : "";
      const link = url(b.url), followers = clean(b.followers, 20), wa = String(b.wa || "").replace(/\D/g, "");
      if (name.length < 3) return J({ error: "Escribe tu nombre o Epic ID." }, 400);
      if (!platform) return J({ error: "Elige tu plataforma principal." }, 400);
      if (!link) return J({ error: "El enlace a tu canal debe empezar con https://" }, 400);
      if (!followers) return J({ error: "Indica tus seguidores aproximados." }, 400);
      if (!/^\d{10}$/.test(wa)) return J({ error: "El WhatsApp debe tener 10 dígitos." }, 400);
      const st = await load();
      if (st.creators.length >= 300) return J({ error: "Solicitudes saturadas, intenta más tarde." }, 409);
      if (st.creators.some((c) => c.name.toLowerCase() === name.toLowerCase())) return J({ error: "Ya recibimos una solicitud con ese nombre." }, 409);
      st.creators.push({ id: crypto.randomUUID(), name, platform, url: link, followers, wa, code: "", status: "pending", paidOut: 0, t: Date.now() });
      await save(st);
      return J({ ok: true });
    }

    if (req.method === "POST" && path === "login") {
      if (!(await hit("login:" + ip, 5, 15 * 60e3))) return J({ error: "Demasiados intentos. Intenta en 15 minutos." }, 429);
      const b = await req.json().catch(() => ({}));
      const u = process.env.ADMIN_USER || "", p = process.env.ADMIN_PASS || "";
      if (!u || !p || !secret()) return J({ error: "Faltan las variables de entorno en Netlify." }, 500);
      if (same(b.user, u) & same(b.pass, p)) return J({ token: mkToken() });
      return J({ error: "Usuario o contraseña incorrectos." }, 401);
    }

    // Todo lo de abajo exige sesión de admin
    if (!authed(req)) return J({ error: "Sesión no válida." }, 401);

    if (req.method === "GET" && path === "admin-state") return J(await load());

    if (req.method === "POST" && path === "admin") {
      const b = await req.json().catch(() => ({}));
      const st = await load(), cur = st.settings;
      if (b.action === "settings") {
        const s = b.settings || {};
        const has = (k) => s[k] !== undefined;
        st.settings = {
          ...cur,
          name: has("name") ? clean(s.name, 80) || cur.name : cur.name,
          date: has("date") ? clean(s.date, 25) || cur.date : cur.date,
          prize: has("prize") ? clean(s.prize, 160) : cur.prize,
          price: num(s.price, cur.price),
          limit: Math.max(1, Math.floor(num(s.limit, cur.limit))),
          rules: has("rules") ? clean(s.rules, 1500) : cur.rules,
          bank: has("bank") ? clean(s.bank, 400) : cur.bank,
          mp: has("mp") ? url(s.mp) : cur.mp,
          wa: has("wa") ? String(s.wa || "").replace(/\D/g, "").slice(0, 15) : cur.wa,
          ig: has("ig") ? url(s.ig) : cur.ig,
          tt: has("tt") ? url(s.tt) : cur.tt,
          prizePct: pct(s.prizePct, cur.prizePct),
          commMode: s.commMode === "fixed" ? "fixed" : s.commMode === "pct" ? "pct" : cur.commMode,
          commPct: pct(s.commPct, cur.commPct),
          commFixed: num(s.commFixed, cur.commFixed),
        };
      } else if (b.action === "toggle") st.settings.open = !st.settings.open;
      else if (b.action === "pay") { const p = st.players.find((x) => x.id === b.id); if (p) p.paid = !!b.paid; }
      else if (b.action === "del") st.players = st.players.filter((x) => x.id !== b.id);
      else if (b.action === "reset") { st.players = []; st.creators.forEach((c) => (c.paidOut = 0)); }
      else if (b.action === "creatorApprove") {
        const c = st.creators.find((x) => x.id === b.id), code = normCode(b.code);
        if (!c) return J({ error: "Solicitud no encontrada." }, 404);
        if (code.length < 3) return J({ error: "El código debe tener al menos 3 letras o números." }, 400);
        if (st.creators.some((x) => x.id !== c.id && x.code === code)) return J({ error: "Ese código ya lo usa otro creador." }, 409);
        c.code = code; c.status = "approved";
      } else if (b.action === "creatorRemove") st.creators = st.creators.filter((x) => x.id !== b.id);
      else if (b.action === "creatorPay") { const c = st.creators.find((x) => x.id === b.id); if (c) c.paidOut = owed(st, c); }
      else return J({ error: "Acción desconocida." }, 400);
      await save(st);
      return J(st);
    }
    return J({ error: "No encontrado." }, 404);
  } catch (e) {
    return J({ error: "Error del servidor." }, 500);
  }
};

export const config = { path: "/api/*" };
