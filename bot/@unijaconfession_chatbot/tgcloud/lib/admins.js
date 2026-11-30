import { api } from 'sdk';
import { db } from 'sdk';
import { eq, sql } from 'sdk/db';
import { adminCodes } from '../schema.js';
import { ADMIN_GROUP_ID, ADMIN_IDS, SUPER_ADMIN_ID, SUPER_IDS } from './config.js';

// Bot-admin = anyone in ADMIN_IDS, or any admin/creator of the admin group.
// Group lookup is live (60s best-effort cache); ADMIN_IDS covers API hiccups
// and people removed from group admins. SUPER_ADMIN stays manual (privacy).

let cache = { at: 0, ids: [], members: [] };
const TTL_MS = 60000;

async function groupAdminMembers() {
  if (Date.now() - cache.at < TTL_MS) return cache.members;
  const list = await api.getChatAdministrators({ chat_id: ADMIN_GROUP_ID });
  const members = (list ?? [])
    .filter((m) => m?.user?.id && (m.status === 'administrator' || m.status === 'creator') && !m.user.is_bot)
    .map((m) => ({
      id: m.user.id,
      name: [m.user.first_name, m.user.last_name].filter(Boolean).join(' ') || 'admin',
      username: m.user.username ?? null,
      title: m.custom_title ?? null,
    }));
  cache = { at: Date.now(), ids: members.map((m) => m.id), members };
  return members;
}

// System-wide admin display: "<tag> - @username" (Name fallback).
// Owner always renders as owner regardless of group custom title.
export function adminDisplay(m) {
  const tag = m?.id === SUPER_ADMIN_ID ? '👑 owner' : (m?.title ? `🔰 ${m.title}` : '🔰 admin');
  const who = m?.username ? '@' + m.username : (m?.name || 'admin');
  return `${tag} - ${who}`;
}

// Cached member lookup by tg id (null when not a group admin).
export async function lookupAdmin(tgId) {
  const members = await groupAdmins().catch(() => []);
  return (members ?? []).find((m) => m.id === tgId) ?? null;
}
export async function groupAdmins() {
  try {
    return await groupAdminMembers();
  } catch (e) {
    console.error('getChatAdministrators failed:', e?.description ?? e?.message ?? e);
    return [];
  }
}

async function groupAdminIds() {
  try {
    if (Date.now() - cache.at < TTL_MS) return cache.ids;
    await groupAdminMembers();
    return cache.ids;
  } catch (e) {
    console.error('getChatAdministrators failed:', e?.description ?? e?.message ?? e);
    return cache.ids;
  }
}

export async function isAdmin(tgId) {
  if (!tgId) return false;
  if (ADMIN_IDS.includes(tgId)) return true;
  try {
    return (await groupAdminIds()).includes(tgId);
  } catch (e) {
    console.error('getChatAdministrators failed:', e?.description ?? e?.message ?? e);
    return false;
  }
}

// Admin ID codes (001, 002…): stable user-facing identity for admin→user
// DMs and the !all wall. Raw tg ids never leave the group; users only ever
// see the code. Owner (SUPER_ADMIN_ID) is always 000. Never throws — falls
// back to null so callers can render a plain "Admin".
const CODE_RE = /^\d{3}$/;
const CHAN_RE = /^[A-Za-z][A-Za-z0-9_]{4,31}$/;
export function normChannel(h) {
  const bare = String(h ?? '').trim().replace(/^@/, '');
  return CHAN_RE.test(bare) ? '@' + bare : null;
}
async function maxCodeNum() {
  const r = await db.get(sql`SELECT MAX(CAST(code AS INTEGER)) AS m FROM admin_codes`).catch(() => ({ m: 0 }));
  return r?.m ?? 0;
}
export async function adminCode(tgId, nameHint = null) {
  const id = Number(tgId);
  if (!id) return null;
  try {
    // Owner reservation: always 000, never consumes the sequence.
    if (id === SUPER_ADMIN_ID) {
      const own = await db.select().from(adminCodes).where(eq(adminCodes.tgId, id)).get().catch(() => null);
      if (own?.code) return own.code;
      await db.insert(adminCodes).values({ tgId: id, code: '000', name: nameHint ? String(nameHint).slice(0, 80) : null }).run().catch(() => {});
      return '000';
    }
    const hit = await db.select().from(adminCodes).where(eq(adminCodes.tgId, id)).get().catch(() => null);
    if (hit?.code) {
      if (nameHint && nameHint !== hit.name) {
        await db.update(adminCodes).set({ name: String(nameHint).slice(0, 80) }).where(eq(adminCodes.tgId, id)).run().catch(() => {});
      }
      return hit.code;
    }
    for (let i = 0; i < 8; i++) {
      const next = String((await maxCodeNum()) + 1).padStart(3, '0');
      if (next.length > 3) return null; // pool exhausted (000–999)
      try {
        await db.insert(adminCodes).values({ tgId: id, code: next, name: nameHint ? String(nameHint).slice(0, 80) : null }).run();
        return next;
      } catch {} // collision → retry with a fresh MAX
    }
    return null;
  } catch {
    return null;
  }
}
// User-facing signature line. Owner signs "— Admin 000"; co-owners sign
// their live group title ("— Admin Adming", resolved at send time, never
// stored); everyone else signs their number. Falls back to plain "— Admin"
// (anonymous send, DB hiccup — never the raw id).
export async function adminTag(tgId, nameHint = null) {
  try {
    const id = Number(tgId);
    if (id === SUPER_ADMIN_ID) {
      await adminCode(id, nameHint).catch(() => null); // ensure the 000 row
      return '— Admin 000';
    }
    if (SUPER_IDS.includes(id)) {
      const m = await lookupAdmin(id).catch(() => null);
      const t = m?.title?.trim();
      return t ? `— Admin ${t.slice(0, 40)}` : '— Admin';
    }
    const c = await adminCode(tgId, nameHint);
    return c ? `— Admin ${c}` : '— Admin';
  } catch {
    return '— Admin';
  }
}
export async function listAdminCodes() {
  const rows = await db.all(sql`SELECT tg_id AS tgId, code, channel, name FROM admin_codes ORDER BY CAST(code AS INTEGER)`).catch(() => []);
  return rows ?? [];
}
// Owner remap: validate first (caller checks clashes), then upsert. Channel
// must be @handle form; pass null to leave it unchanged.
export async function setAdminCode(tgId, code, channel = null, nameHint = null) {
  const id = Number(tgId);
  const c = String(code ?? '').trim();
  if (!id) return { error: 'Bad id.' };
  if (!CODE_RE.test(c)) return { error: `Bad code "${code}" — use 000…999.` };
  if (c === '000' && id !== SUPER_ADMIN_ID) return { error: '000 is the owner’s.' };
  if (id === SUPER_ADMIN_ID && c !== '000') return { error: 'Owner stays 000.' };
  let ch = null;
  if (channel != null) {
    ch = normChannel(channel);
    if (!ch) return { error: `Bad channel "${channel}" — use @handle form.` };
  }
  try {
    const clash = await db.select().from(adminCodes).where(eq(adminCodes.code, c)).get().catch(() => null);
    if (clash && Number(clash.tgId) !== id) return { error: `${c} is taken.` };
    const hit = await db.select().from(adminCodes).where(eq(adminCodes.tgId, id)).get().catch(() => null);
    const patch = { code: c, ...(ch ? { channel: ch } : {}), ...(nameHint ? { name: String(nameHint).slice(0, 80) } : {}) };
    if (hit) await db.update(adminCodes).set(patch).where(eq(adminCodes.tgId, id)).run();
    else await db.insert(adminCodes).values({ tgId: id, code: c, channel: ch, name: nameHint ? String(nameHint).slice(0, 80) : null }).run();
    return { code: c, channel: ch };
  } catch (e) {
    return { error: String(e?.message ?? e).slice(0, 120) };
  }
}
// Match a /admincode identity ref against live group admins: raw tg id,
// @username (case-insensitive), or first name (case-insensitive).
export function resolveAdminRef(members, ref) {
  const r = String(ref ?? '').trim().replace(/^@/, '');
  if (!r) return null;
  if (/^\d+$/.test(r)) return (members ?? []).find((m) => m.id === Number(r)) ?? null;
  const low = r.toLowerCase();
  return (members ?? []).find((m) => (m.username ?? '').toLowerCase() === low)
    ?? (members ?? []).find((m) => (m.name ?? '').toLowerCase() === low)
    ?? null;
}
// Bulk fill: every live admin without a code gets the next free one,
// tg-id-sorted so day-one assignment is deterministic. Returns { fresh, failed }
// so callers can tell "nothing to do" apart from "writes failed".
export async function syncAdminCodes(members) {
  const sorted = [...(members ?? [])].filter((m) => m?.id).sort((a, b) => a.id - b.id);
  const fresh = [];
  let failed = 0;
  for (const m of sorted) {
    try {
      const hit = await db.select().from(adminCodes).where(eq(adminCodes.tgId, m.id)).get().catch(() => null);
      if (hit?.code) continue;
      const code = await adminCode(m.id, m.username ? '@' + m.username : m.name);
      if (code) fresh.push({ id: m.id, code, name: m.username ? '@' + m.username : (m.name ?? '') });
      else failed++;
    } catch { failed++; }
  }
  return { fresh, failed };
}
