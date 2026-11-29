// API del torneo. Corre en Netlify Functions y guarda todo en Netlify Blobs.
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
};
const SEED = [["Shadow_MX", 1], ["NovaKid77", 1], ["Aztec_Sniper", 1], ["LunaGG", 0], ["TacoBuilder", 0]];

const store = () => getStore({ name: "torneo", consistency: "strong" });
const J = (d, s = 200) =>
  new Response(JSON.stringify(d), { status: s, headers: { "content-type": "application/json", "cache-control": "no-store" } });

async function load() {
  const st = await store().get("state", { type: "json" });
  if (st) return st;
  const fresh = {
    settings: DEF,
    players: SEED.map((s, i) => ({ id: "s" + (i + 1), slot: i + 1, epic: s[0], wa: "55123400" + (10 + i), paid: !!s[1], t: Date.now() })),
  };
  await save(fresh);
  return fresh;
}
const save = (s) => store().setJSON("state", s);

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
const num = (v, d) => (Number.isFinite(+v) && +v >= 0 ? +v : d);
const url = (v) => { const s = clean(v, 300); return /^https:\/\//.test(s) ? s : ""; };

export default async (req, ctx) => {
  const path = new URL(req.url).pathname.replace(/^\/api\/?/, "").replace(/\/$/, "");
  const ip = ctx?.ip || req.headers.get("x-nf-client-connection-ip") || "x";
  try {
    // Público: sin WhatsApp de jugadores
    if (req.method === "GET" && path === "public") {
      const { settings, players } = await load();
      return J({ settings, players: players.map(({ slot, epic, paid }) => ({ slot, epic, paid })) });
    }

    if (req.method === "POST" && path === "register") {
      if (!(await hit("reg:" + ip, 3, 10 * 60e3))) return J({ error: "Demasiados intentos. Espera unos minutos." }, 429);
      const b = await req.json().catch(() => ({}));
      const epic = clean(b.epic, 16), wa = String(b.wa || "").replace(/\D/g, "");
      if (epic.length < 3) return J({ error: "Escribe tu Epic ID (mínimo 3 caracteres)." }, 400);
      if (!/^\d{10}$/.test(wa)) return J({ error: "El WhatsApp debe tener 10 dígitos." }, 400);
      const st = await load();
      if (!st.settings.open || st.players.length >= st.settings.limit) return J({ error: "Las inscripciones están cerradas." }, 409);
      if (st.players.some((p) => p.epic.toLowerCase() === epic.toLowerCase())) return J({ error: "Ese Epic ID ya está registrado." }, 409);
      const used = new Set(st.players.map((p) => p.slot));
      let slot = 1; while (used.has(slot)) slot++;
      st.players.push({ id: crypto.randomUUID(), slot, epic, wa, paid: false, t: Date.now() });
      await save(st);
      return J({ slot, epic });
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
      const st = await load();
      if (b.action === "settings") {
        const s = b.settings || {};
        st.settings = {
          ...st.settings,
          name: clean(s.name, 80) || st.settings.name,
          date: clean(s.date, 25) || st.settings.date,
          prize: clean(s.prize, 160),
          price: num(s.price, st.settings.price),
          limit: Math.max(1, Math.floor(num(s.limit, st.settings.limit))),
          rules: clean(s.rules, 1500),
          bank: clean(s.bank, 400),
          mp: url(s.mp),
          wa: String(s.wa || "").replace(/\D/g, "").slice(0, 15),
          ig: url(s.ig),
          tt: url(s.tt),
        };
      } else if (b.action === "toggle") st.settings.open = !st.settings.open;
      else if (b.action === "pay") { const p = st.players.find((x) => x.id === b.id); if (p) p.paid = !!b.paid; }
      else if (b.action === "del") st.players = st.players.filter((x) => x.id !== b.id);
      else if (b.action === "reset") st.players = [];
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
