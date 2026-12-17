# DEV_NOTES — telegram_bot

Latest: Checkpoint 26 — 17 Dec 2026 (button/menu UX pass + native `style` discovery).

## Checkpoint 26 — 17 Dec 2026 (button/menu UX pass + native `style` discovery)

Headspace: a long owner-feedback session on @unijaconfession_chatbot that kept
peeling: "too much wording" → menu layout → "why rich buttons at all" → a
probe that changed the whole design. The turning point was proving that
native inline buttons accept `style` (success/danger/primary) in the current
Bot API, which retired rich messages from every interactive path. Both bot
copies were re-synced by key (they had diverged before this session), all
deploys green, everything still uncommitted.

What shipped (UNCOMMITTED in git; LIVE-PUSHED to both bots + testing bot):
- @unijaconfession_chatbot V1.9.0 161226 and @Just_arobot V1.9.1 161226:
  two-level native menu (`grid_more`/`grid_info`/`grid_back`, edited in place),
  colored `style` buttons on key actions, preview convert page (Question/Lost/
  Found/Dana/Suggest/Info; Dana sub-type first), collapsible `/start` via rich
  HTML `<details>` with the UID line + quoted note, short acks with warnings
  folded into `<details>`, shortened gates, owner's tutorial copy, grouped
  `/help`.
- Testing bot: `/probecolor` probe (native inline `style` variants + rich ref).
- Undo past 48h fix (Checkpoint 25) deployed earlier in the session.

Bugs + lessons:
114. Rich-message buttons are content blocks, not `reply_markup` —
  `editMessageReplyMarkup` can never touch them. If buttons must change in
  place (pages, convert), send a native inline keyboard.
115. Escaping the assembled markup (`esc(headAid)`) turned intended tags into
  visible text. Escape leaf text only, never the composed HTML.
116. The rich-HTML pipe collapses raw newlines and didn't render
  `<blockquote>` in the escaped case — use explicit `<br/>`; re-test a tag
  before writing it off (the real culprit was the escaping).
117. Native inline buttons DO accept `style` (probed live): `success` green,
  `danger` red, `primary` blue; `link` is rejected. Colored buttons no longer
  require rich messages, and native stays editable.
118. A marker-to-marker splice swallowed `sendStart` because it sat between
  the markers. Check what lives inside a region before splicing; the deploy's
  module check caught it.

Open threads: commit the 14 modified files; `/maintenance off` on the
confession bot; optional `/cleanup` command for orphaned channel posts;
`adNudge` copy left unchanged on purpose; tutorial still says "1 media sehari"
while the real limit is 4/day.

## Checkpoint 25 — 16 Dec 2026 (undo past 48h: tombstone + honest state)

Headspace: a "why doesn't Undo delete the old post" question became a Telegram
limits archaeology session. Owner insisted the channel delete permission was
already set (it was), which forced the real answer out of the docs: the 48h
window applies to the bot's own posts no matter what `can_delete_messages`
says. Then a calm patch-and-deploy pass on both bot copies. Deploys ran
remotely from tokens in `bot\.env` — no TTY needed.

What shipped (UNCOMMITTED in git — `git status` shows the 2 files modified;
LIVE-PUSHED to both bots via `tgcloud push`):
- Undo (`callback_query.js` in @unijaconfession_chatbot + @Just_arobot):
  accepts `approved`/`warned`/`approved-undone`; per-id del/tomb/stuck tally;
  "not found" = gone, "not modified" = already tombstoned; tombstone via
  `editMessageText` (text) / `editMessageCaption` (media); status flips only
  when stuck=0, else card keeps Undo retry and reports N/M live; audit reason
  now carries `del:/tomb:/stuck:`.
- Republish (accept) MERGES `channelMessageIds` (newest first, deduped)
  instead of overwriting → over-48h ids stay reachable for Undo.
- /delete apply: same tombstone fallback; the deletes row stays pending with
  Apply again / Dismiss when stuck; author DM only on clean completion.
- One root `.env` with per-bot token keys (gitignored); owner keeps it at
  `bot\.env` for copy-paste to other PCs.

Bugs + lessons:
109. Undo wrote `approved-undone` unconditionally even when deleteMessage
  failed → channel/DB desync; the next republish overwrote the id and the old
  post was orphaned forever. Never flip state before checking the side effect;
  merge ids, never overwrite.
110. Tombstone used `editMessageText` for every media kind → always fails on
  photo/video/voice/album. Text edit for text, caption edit for media; count
  "not modified" as already tombstoned or retries wedge as stuck.
111. `can_delete_messages` does NOT extend the 48h delete window for the bot's
  own posts (it only covers other people's messages). Don't promise deletion
  past 48h; design the fallback (tombstone) from the start.
112. A shared `ok` flag across a loop reports the last id's fate, not all of
  them. Track per-item outcomes.
113. Native inline buttons DO accept a color (probed live on the testing bot,
  16 Dec 2026): `style: 'success'` = green, `'danger'` = red, `'primary'` =
  blue; `'link'` is rejected. So colored buttons no longer require rich
  messages, and native stays editable (editMessageReplyMarkup) where rich
  buttons can't be edited at all. Never reach for rich just to get color.

Open threads: `/cleanup` command to rescan orphaned approved rows (offered,
not built); polls/stickers can only be removed by a human admin; both bot
files still need a git commit + push by the owner.

## Checkpoint 24 — 30 Nov 2026 (admin codes + !all in-topic)

Headspace: the NEXT SESSION item from Ch23 (name the acting admin to the
user) became a full identity scheme, plus !all grew out of General.

What shipped (UNCOMMITTED — same 8 files + admins.js; live-pushed via owner's
terminal; migrate --yes REQUIRED once for admin_codes):
- Admin codes: new `admin_codes` table (tg_id unique, 3-digit code, personal
  channel, name snapshot). Numbers 001–999, owner pinned 000, co-owner
  codeless (live title as id). `/admincode` (list) · `sync` (bulk fill,
  tg-id-sorted) · `set <000> <@channel> <@user|id> [triplets…]` (atomic,
  chain-aware swaps: evict-movers-then-insert) · `clear <@user|id>`.
- User-DM signatures on all 5 paths: preset rejects, /reject, /msg,
  swipe-reply relay, warn/ban notices → `— Admin 00X`; owner `— Admin 000`;
  co-owner live title (`— Admin Adming`, read at send time, never stored).
  Plain text, no tappable mention; raw tg ids never leave the group.
- !all wall: `🔰 <code> <@channel> - <@user>`; owner/co-owner keep title
  display; unmapped fall back to title display. Trigger anywhere in the
  message, note = message minus token. In-origin blast + reply-threaded,
  except Topic 2 → General + quiet pointer.
- /reject confirm quotes the reason: `❌ Rejected #C52 (custom): "<text>"`.

Bugs + lessons:
104. Chain remaps can't validate OR apply against live rows one-by-one —
  swaps always read as clashes. Validate against the post-command map
  (movers exempt), then evict-all-movers + insert-fresh in one pass.
105. setAdminCode's solo clash check re-broke what the handler allowed —
  when validation lives in the caller, the writer must not re-litigate it
  (or must know the chain). Single validation point per command.
106. "Already coded" lied when writes failed silently (missing table pre-
  migrate). Sync now reports { fresh, failed } and names migrate. Never
  let a bulk command report success on zero writes.
107. Owner-000 needs guarding BOTH ways (others can't take it, owner can't
  leave it) — I shipped only one direction first.
108. Co-owner signature from live custom title: empty title → bare "— Admin".
  Tell the human to set the title in group settings; no code involved.

Open threads: /tpl + /dmreply DMs still unsigned (flagged, owner to say);
Friday Zohor Jumaat watch; empty autosent scaffold dir (Explorer-delete).

## Checkpoint 23 — 24 Nov 2026 (channel-DM autopilot live + admin UX batch)

Headspace: the evening pivoted off autosent (wrong host — it's GAS-only) onto
@unijaconfession_chatbot (the bot that actually owns the confess flow), then
became an admin-UX batch driven by live screenshots.

What shipped (UNCOMMITTED — verify `git status` before commit; all live-pushed
via owner's terminal, `TGCLOUD_TOKEN` per-command env):
- Channel-DM autopilot ported test→live: `dm_topics` table, monoforum
  `-2071779734656` wired (found via `getUpdates?offset=-1`), redirect card
  (self DM + FAQ links), `dm_admin` tap → admin-General receipt + in-thread ack,
  `/dmreply|/dmreplyto|/dmreset`. Receipts intentionally to admin General, not
  the public chat group.
- `/start` welcome: 4 hyperlinks (61294/44339/66437/46470 + announcement
  @mention) via `START_LINKS` linkify (rich `{type:'url'}` + HTML `<a>`),
  ban list wrapped in `blockquote` via `§quote§` markers, event line reworded,
  `MASK_CONTACTS=false` (owner allows emails/links; group-link gate untouched).
- Reply-threading ack: staging title now `Pratonton Balasan Confession kepada
  <ref> (#C)` with post link (`titleBits`/`replyRef`; plain/convert/rebuild
  paths consistent); admin card ref number hyperlinked (`text_link` entity).
- Admin safety: Warn/BAN merged into one `⚖️ Warn / Ban` (`mod:` menu,
  `cardButtons` exported + reused by queued/undone/back rebuilds); reason
  pickers reordered ringan→sederhana→berat (both warn + ban).
- Bug: `replyId` TDZ in `handleAdminGroup` — `/msg` and `/tpl` threw
  ReferenceError (swallowed by `guarded`, total silence). Fixed by moving the
  declaration to function top. This was the "custom reject not working" root
  cause, not identity/macro.
- Custom reject: new `/reject <reason>` command (full standard close-out,
  `rejcustom:` instruction threaded under the card with owner's exact wording);
  verdict DM framed as `❌ <rejectUser> / Sebab|Reason: <text>` (locale-aware).
- Wording: user-side verdicts `mod`/`mods` → `admin` (8 strings, BM+EN).

Bugs + lessons:
100. `const` used before declaration in a long handler = silent total failure
  (guarded swallows ReferenceError). When an admin command dies with zero
  feedback, check declaration order before anything else.
101. Anonymous/send-as-channel admin messages have `from.is_bot` → intentionally
  dropped; tell testers to send as themselves before debugging further.
102. Rich-block plain strings don't auto-link — bare URLs render dead. Linkify
  at send time (`{type:'url'}` / `<a>`), don't trust raw URLs in rich text.
103. `proof` for reply flows: staging preview never shows threading — the card
  after Sahkan is the verdict, or `/debuginfo #C` for the ref fields.

NEXT SESSION (owner-flagged): show WHICH admin acted in admin→user DMs and
rejects (identity in verdict/relay messages so users know who acted).
Design tension to resolve: anonymity model (A-id on group surfaces, raw tg_id
never leaves DB except owner /who) vs. naming the acting admin to the user.
Candidates: admin's display name/username, A-id-style admin tag, or opt-in
per-admin. Touches: verdictDM, /msg + /reject DMs, warn/ban DMs, relay DMs.

## Checkpoint 22 — 19 Nov 2026 (daily-reminder live + solat Jumaat merge)

Headspace: port-then-prove evening. Daily-reminder went from "ported except audio" to fully live; solat Jumaat gates crossed test→live as a clean 3-block merge. getUpdates archaeology (offset=-1 vs backlog) was the one real puzzle.

What shipped (UNCOMMITTED — origin still `4a93d5c`):
- Live daily-reminder `code.gs`: `chatId` ReferenceError fix (every run was throwing into catch), `allow_sending_without_reply`, `richIklanButton()` probe ported, Al-Mulk `title` dropped (per-95), real live `audioFileId` (`Bacaan Al-Mulk .m4a`, 532s, seeded via @autosent_robot DM + `getUpdates?offset=-1`), `OWNER_DM` in script_properties template. Pasted to live GAS, `setup()` + `alMulk()` + `richIklanButton()` all green.
- Live `SolatRich.gs`: Jumaat merge (constants + `isFriday`, on-time head/body swap in `edits()`, rich pre-card + pull quote in `pre()`), header comment fixed TEST→LIVE. Diff vs test = header line only. Pasted; `probeJumaat()` render green. Real proof = Friday Zohor.
- Pre-existing dirt untouched: test `SolatRich.gs` Jumaat blocks, `ground.json` users, `jumaat-reminder/`, `OLD/`, test daily-reminder folder.

Bugs + lessons:
96. `getUpdates` returns oldest-first — a DM buried past the visible page looks "missing". `offset=-1&limit=1` shows the latest update id; if it hasn't moved past your send, the message never arrived (wrong bot/token), else fetch `limit=100` and Ctrl+F.
97. File-id echo only helps within the same bot — test-bot `file_id` won't play on the live bot. Seed live `file_id` via the live bot's own DM.
98. Probe temp functions must not write state: a forced Jumaat `pre` would set `PRE.dhuhr` and make Friday's real pre skip itself. Render-only probes (post + delete) for gated paths.
99. Live GAS `code.gs` vs `SolatRich.gs` paste separately — triggers bind to `Code.gs` entry points, so a `SolatRich.gs`-only paste needs no `setup()` re-run.

Open threads: Friday Zohor Jumaat watch (pre-card + on-time head); commit (explicit ask).

## Checkpoint 21 — 18 Nov 2026 (wrap-up: commit + push session work)

Headspace: end of a long multi-repo session. Skills cleanup already pushed
earlier today; this window was all telegram_bot — thread-test probes, live
verdicts, park-as-knowledge, now wrap-up on explicit "commit and push".
Next-you: tree below is intentionally partial — only session files committed,
other people's dirt left untouched (listed, not swept in).

What shipped (this commit):
- `bot/@Just_arobot/tgcloud/handlers/message.js` — owner-only `/threadtest`
  (open/say/close/reopen/del), pushed live to app1232472975.
- `bot/TESTING-ROBOT-@justfortesting_tgbot/tgcloud-serverless/tgcloud/handlers/message.js`
  — same probe adapted to that bot's style, pushed live to app9294438713
  via `TGCLOUD_TOKEN` env (token cleared from session after).
- `bot/@Just_arobot/plan.md §9` — parked threaded-topics line.
- `DEV_NOTES.md` — Checkpoint 20 (thread verdicts) + this checkpoint.
- Live proof: topic 398119 opened/said/deleted on `@justfortesting_tgbot`;
  close/reopen fail forum-only (expected). Webhooks in sync, pending 0.
- Earlier today (other repos, already pushed): agents_skills slim to
  `session-handoff` only (`b6d929f`), haji `opencode.json` (`f7c9b34`),
  marketer skills wiring mixed commit (`bb98404`).

Bugs + lessons:
98. Wrap-up commits stay scoped: `git add` the 4 session files only — this
    tree holds other authors' GAS/ground work; never `git add -A` a shared
    tree on "commit and push" without checking `status` first.
99. Notion mirror skipped: `eymdvz/telegram_bot` has no Todos pair in the
    notion-mcp-todolist mapping table (marketer/MAMTJ6/unija only). Pair
    creation is owner call — parked, not silently created.

Open threads (owners): threaded rename probe + `ForumTopicCreated` listener
+ per-case flow (parked, Checkpoint 20); Notion pair for telegram_bot (owner);
`/threadtest` changelog entry deferred (test-only probe, no user-visible
change — owner bumps on next slice); live `@unijaconfession_chatbot`
promotion still needs serverless access; uncommitted others' work below
stays theirs: GAS `code.gs`/`script_properties.json`/`SolatRich.gs`,
root `ground.json`, `OLD/`, `jumaat-reminder/`, `GAS/daily-reminder/`;
agents_skills (AGENTS/DEV_NOTES/SKILLS-MAP/session-handoff modifications),
marketer WIP pile, haji `skills/session-handoff` deletion — all untouched.

## Checkpoint 20 — 18 Nov 2026 (threaded DM topics tested, parked)

Headspace: quick verify-then-park loop. User drove with Bot API doc links + a
BotFather screenshot, then called park. Keep replies terse, never commit unless
asked.

What shipped (UNCOMMITTED — `bot/@Just_arobot/tgcloud/handlers/message.js`,
`bot/TESTING-ROBOT-@justfortesting_tgbot/tgcloud-serverless/tgcloud/handlers/message.js`;
both pushed live to their test bots):
- Owner-only `/threadtest` probe in both bots (open/say/close/reopen/del,
  stateless, no schema change). Syntax `node --check` clean on both.
- Live proof on `@justfortesting_tgbot`: `open` → topic 398119 created,
  `say` landed inside it, `del` worked. `close`/`reopen` FAILED with
  "Bad Request: the chat is not a supergroup forum" — forum-only methods.
- Rule learned: private-topic lifecycle is open → talk → delete. No closed
  state; follow-ups get a fresh topic (new id). `rename` via `editForumTopic`
  still untested.
- Toggles confirmed via user screenshot: Threaded Mode ON + users can't create
  threads (bot-only creation — matches per-case design).
- Docs read: `ForumTopicCreated` (confirm + `is_name_implicit` rename flag —
  only one that matters); `ForumTopicClosed` / `GeneralForumTopicHidden`
  are group-only, irrelevant to DMs.

Bugs + lessons:
96. Sandbox folder `tgcloud-serverless/` was NOT linked (rev 73, no bot) despite
   `.tgcloud/` existing — user pasted the app token, `TGCLOUD_TOKEN` env push
   worked, token cleared from session after. Never write tokens to files.
97. `npx --prefix <dir> tgcloud` runs in the wrong cwd — always set workdir to
   the bot folder instead.

Parked: `ForumTopicCreated` listener as safety net + `rename` probe + per-case
topics in `@Just_arobot/plan.md §4`. See that plan's §9 open-items line.

## Checkpoint 19 — 14 Nov 2026 (live solat fix + Jumaat Friday gates + live rich port)

Headspace: verification-heavy closeout. Screenshots as verdicts continued (H04/H11 probes, mulk single-message proof, comment-UI A/B). Two "prove it on the box" loops: live Zohor miss → pasted-code forensics → FN-map restore; rich-vs-keyboard comment UI → mulkrich wins. Mood: tidying toward commit, but commit still needs explicit ask.

What shipped (UNCOMMITTED — telegram_bot origin still `3c43fa3`):
- Live solat rescue: GAS-pasted repo copy had lost the FN map (raw-key triggers vs Malay fns → all renamed prayers dead, dhuha survived). Restored map in live `SolatRich.gs`; user re-pasted + `setup()` + manual `zohor()` green on live.
- Friday Jumaat: `/specialprobe zohorj markuppre|zohormasuk` probes green; test GAS `pre()` (rich pullquote + plain fallback) and `edits()` (Jumaat head/body) gated on MYT Friday; user-verified wording (`Kaum Adam…`, Khutbah lines).
- Live daily-reminder port: `sendIklanRich` (blocks + reply_markup, no comment UI), `sendAlMulkRich` (single message, `Bacaan Al-Mulk`), owner-DM alerts, `CHANNEL2` cleanup, audio `PASTE_LIVE_FILE_ID` placeholder (live bot needs own upload + getUpdates).
- `/probe` menu + `/specialprobe` now explicit-subcommand-only (no silent iklan default); usage line on mismatch.
- `jumaat-reminder/plan.md` (new), `ground.json` users, `OLD/` backup (owner-made).

Bugs + lessons:
92. Pasted-code drift: GAS→repo paste overwrote the fixed file with the stale GAS version. After any paste, grep the load-bearing lines (`FN\[`, `newTrigger(fn`) before trusting the tree.
93. `editMessageReplyMarkup` replaces the whole keyboard — re-send survivors, and verify byte-level (`U+200B` vs `U+2060` both invisible, only one kills mentions).
94. Reply_markup keyboards don't raise the discussion comment UI; rich button blocks do. Probe the shape, don't assume.
95. `title` on file_id resends is ignored — identity is baked at upload; retag + re-upload + new file_id.

Open threads: commit (explicit ask); live `audioFileId` via getUpdates; live GAS re-paste (Jumaat gates are test-only); live rich iklan/mulk debut; `?start=confess` lang-picker edge; channel counter parked; widgets parked (prod = DM-only); suggested-post flow unexplored.


## Checkpoint 18 — 12 Nov 2026 (DM kit done + daily-reminder rich iklan/mulk + token scare)

Headspace: long build day, screenshots as verdicts throughout. Arc: DM autopilot finished (cooldown, header, jump-links, FAQ/deep-link buttons), then a detour into GAS daily-reminder that turned into its own project (test copy, failure alerts, rich iklan with collapsibles, Al-Mulk single-message audio card), plus one security scare (live token in repo — revoked, scrubbed). Next-you: uncommitted pile is large again; commit needs explicit ask.

What shipped (UNCOMMITTED — origin still `3c43fa3`; trial pushes live on `app9294438713`, confession saved-login still good):
- DM: card cooldown (`dm_topics` + migrate + `/dmreset`), superscript header, stripped-to-Send+FAQ on tap, 819 `🙋` note with in-thread jump link + `by user` line, FAQ URL button, `?start=confess` deep link, offline-hours ack, `/probe` menu, `/specialprobe` (+`mulk`/`mulkrich`).
- `@Just_arobot`: `/start confess` mirrors `send_conf` tap (pushed).
- Test daily-reminder copy (new folder): failure alerts to owner DM, hardwired test targets, `sendIklanRich` rich card (rule caption, 2 collapsibles, buttons via reply_markup — no comment UI), `sendAlMulkRich` single message (title/photo/caption/audio `Bacaan Al-Mulk`), `richIklanButton` manual probe fn, test script_properties.
- `ground.json`: `users` (owner/co-owner).
- Live daily-reminder: revoked token scrubbed from `code.gs:4`, json trimmed to runtime truth.
- `jumaat-reminder/plan.md`: fix+improve plan (alerts, HTML, test path, random-masjid button, rotation).

Bugs + lessons:
86. `/start` deep links should mirror an existing button tap, not invent a landing (confess → send_conf guidance).
87. `file_id` resends ignore `title` — the displayed name is baked at upload. Retag (ffmpeg `-metadata title=`) + re-upload + new id; per-bot ids as ever.
88. Reply_markup keyboards vs rich button blocks render differently on discussion UI (former: clean; latter: comment bar). Post shape is load-bearing — probe, don't assume.
89. Invisible chars (ZWSP) must be source escapes (`\u200B`) + byte-verified (`U+200B`) — editors silently swap them (caught U+2060 twice).
90. `node --check` can't parse `.gs` — copy to `.mjs` first (same ritual as tgcloud handlers).
91. Tokens in repo: revoke first (BotFather), scrub second, never rewrite history for a dead secret (re-clone cost, zero regained security).

Open threads: commit (explicit ask); GAS test re-paste (daily-reminder rich iklan + mulk); port rich iklan + Al-Mulk to live; `?start=confess` lang-picker edge; jumaat batches; channel counter parked; widgets parked (DM-only in prod); FAQ keyword engine parked; suggested-post flow unexplored.

## Checkpoint 17 — 12 Nov 2026 (DM full loop + live solat cutover proven)

Headspace: breakthrough day. Morning was rule-hunting (mouse-follow user pasting docs, me fetching), afternoon was build-and-verify sprints with screenshots as verdicts. Two "impossible" things fell: DM outbound (wrong id + missing param, both ours) and DM inbound (was arriving all along, handler dropped it). Evening: live solat survived its first overnight on the new code. Next-you: tree is big and entirely uncommitted — commit is the obvious next ask.

What shipped (ALL UNCOMMITTED — origin still `582a239`; trial pushes live on `app9294438713`, confession on its saved login):
- DM breakthrough: real monoforum id `-2071267775431` (was `-107…`), `direct_messages_topic_id` on every DM send; plain `message` updates carry guests (guest_message never fires for us); monoforum carve-out before admin gate in `message.js`; receipt→819 dropped per-message (tap-only now).
- DM kit: redirect card (header `ᴮᴼᵀ ᴬᵁᵀᴼᴹᴬᵀᴱᴰ ᴹᴱˢˢᴬᴳᴱ`, Hi {Name}, identity notes, italic EN, Send-to-Bot `?start=confess` + FAQ `t.me/unijaconfession/66437` + Chat Admin buttons), Chat Admin ack + 819 `🙋` note with in-thread jump link, 1h card cooldown (`dm_topics` + migrate), `/dmreply|to|reset`, strip-to-Send+FAQ on tap, offline-hours line 12–7am MYT.
- `/start confess` in `@Just_arobot`: mirrors `send_conf` tap (guidance + Tutup), pushed.
- Solat: borderless/`is_header` table + plain-string quotes + Malay triggers (`subuh/zohor/asar/isyak`, `preZohor/preAsar/preIsyak`, `FN` map in `daily()`) in test AND live GAS copies; live pasted + `setup()` + overnight `daily` posted clean (user-verified).

Bugs + lessons:
81. `t.me/c/` shows the MTProto id — for monoforums add 10¹² (`-207…`), never strip `-100` (`-107…` is fiction). Validate against the bots/ids monoforum range before assuming access errors.
82. `direct_messages_topic_id` is REQUIRED for DM-topic sends; bare chat_id 400s even with access.
83. Delivered-but-ignored looks exactly like non-delivery ("0 pending" proves nothing). Check handler early-returns before declaring Telegram silent — our `message.js` dropped every non-`/` text.
84. `editMessageReplyMarkup` replaces the whole keyboard — re-send surviving buttons, don't send empty unless you mean it.
85. Deep links should mirror an existing tap destination (`?start=confess` = `send_conf`), send text only, whitelist the param.

Open threads: commit + push (needs explicit ask — tree is 13 modified + 5 untracked); live solat continued watch; `TGCLOUD_TOKEN` Actions secret; retire-or-keep `cronProbeDM.js`/`cronProbeCombo.js`; Feb 2027 Ramadan; suggested-post approve/decline unwired; `?start=confess` new-user lang-picker edge; ephemeral parked; guest flow on other channels.

## Checkpoint 16 — 11 Nov 2026 (Malay trigger names + live restore)

Headspace: short-burst finish loop, user driving renames and catching the stale `pre*` names mid-flight. One real incident: live repo `SolatRich.gs` got overwritten with TEST `Code.gs` content — diagnosed from the `SolatRich is not defined / daily @ SolatRich.gs:40` stack plus a 69-line tail check, fixed by byte-sync. Next-you: test paste + `setup()` is the gate before live paste.

What shipped (ALL UNCOMMITTED — origin still `582a239`): test `Code.gs` + `SolatRich.gs` — `fajr→subuh, dhuhr→zohor, asr→asar, isha→isyak`, `preDhuhr→preZohor, preAsr→preAsar, preIsha→preIsyak`, `daily()` arms via `FN` key→Malay map (main + pre). Live `Code.gs` — same 7 renames, live CONFIG untouched. Live `SolatRich.gs` — synced byte-identical to test (18,106 chars). Table-format port (borderless/`is_header`/plain-string quotes) still in both.

Bugs + lessons:
79. Paste-target check before running: `SolatRich is not defined` + `daily @ wrongfile` = library file holds entry-point content. Verify head (`var SolatRich = (function`) and tail after every paste. Never paste `Code.gs` into `SolatRich.gs`.
80. Renaming trigger fns requires the arming side too — `newTrigger(name)` must match a real function. Keep one map (`FN`) feeding both main and pre creation.

Open threads: user pastes both files into GAS test project + runs `setup()` (flush old trigger names), manual `asar()` proof tonight, `daily` 4:45am full-day proof; then same paste + `setup()` in live; commit + push (needs explicit ask); phone alarm instead of bot-DM reminder (no clock here); guest-DM flow still parked.

## Checkpoint 15 — 11 Nov 2026 (probes: blocks/HTML/ephemeral/guest-DM + table restyle)

Headspace: probe-verdict loop, screenshots as truth. User drove short ("ok go"), pasted Bot API ephemeral/guest docs, tested on-device (mobile vs desktop split caught twice). Mood: close things out — park what's unfixable, note what's proven. Next-you: trial app only, nothing here touches live GAS except a 1-line unwrap; commit still needs explicit ask.

What shipped (ALL DEPLOYED-BUT-UNCOMMITTED — origin still `582a239`; trial pushes live on `app9294438713`):
- Probe registry: `tgcloud/lib/probe.js` (~30 blocks probes, official Bot API names, `#01–#34`), `tgcloud/lib/probehtml.js` (10 HTML groups `#H01–#H10`); `/probetopic [from] [to]`, `/proberichhtml [from] [to]`, `/probelist` (both sets); thread-aware `replyParams` throughout.
- Prayer table restyle (trial `prayer.js` `buildBlocks`): borderless + headerless + compact, names right/time left, current row via `is_header` highlight (replaces `marked` white-on-white); `postDaily(currentKey)` + `cronDaily` `{ current }` passthrough for highlight previews. GAS `SolatRich.gs`: 1-line unwrap (blockquote around table removed, bordered kept).
- Ephemeral probe: `/probeephemeral` + `handlers/callback_query.js` (toast diagnostics → tap-gated `ephemeral_message_parameters`, `reply_parameters` anchor attempt, placement note in prompt + whisper).
- Guest/DM probes: `handlers/guest_message.js` (topic-819 receipt + `answerGuestQuery` echo) + `endpoints/cronProbeDM.js` (direct-write probe → `400 chat not found`).
- Ground files: root `ground.json` + `testing-ground/ground.json` (channel/discussion links, 3 group types basic/plain/forum, supergroup ids).

Bugs + lessons:
73. Collage grids only when ALL tiles square; mixed rectangle/video stacks — client layout, not params. Square+square proof pinned in H07 caption.
74. Expandable blockquote needs ~10+ lines to collapse; 2-line probe renders open (threshold, not broken). H04 now 12 lines.
75. Ephemeral placement splits by client: mobile respects `message_thread_id`, desktop pins to General. Reply anchor accepted but doesn't fix desktop — mobile is the reference client; note it in the probe text.
76. file_id is per-bot and untransferable — photo/video probes stay URL-based.
77. `guest_message` never emitted (0 pending, no error, seconds after guest send) despite webhook `message,callback_query,guest_message` in sync + "Manage direct messages" on. Synthetic handler run clears code (receipt landed). Parked: channel-side bot-attach missing, not fixable from deploys.
78. Direct send to channel DM chat `-1071267775431` → `400 chat not found`. And "Unija Admin" chat is a human — invisible to the bot; guest test needs a non-admin account via channel profile → Message button.

Open threads: commit + push (needs explicit ask); port trial table restyle into GAS fully if user approves (only unwrap done); retire-or-keep `cronProbeCombo.js` + `cronProbeDM.js`; live watch one full prayer cycle; `TGCLOUD_TOKEN` Actions secret; Feb 2027 Ramadan auto-fire (keep `testHijri` commented); ephemeral use-cases parked (status receipts, mod output, admin lookups).

## Checkpoint 14 — 11 Nov 2026 (live cutover prep + root ground.json + Ramadan v2.4)

Headspace: owner-driven finish — live cutover, shared IDs file, Ramadan before Feb 2027. Short loops, screenshots as verdicts throughout.

What shipped (ALL UNCOMMITTED): root `ground.json` (live + testing mirror; TESTING-ROBOT copy stays master for testing); GAS `waktu-solat-rich` v2.4 Ramadan mode (auto by hijri-09 + Gregorian backup window 2027-02-08→09, terawih-vs-Raya by tomorrow's hijri, `TEST_HIJRI` hook — verified via override); live `Code.gs` value map (channelId/channelLink/`BOT_TOKEN`, zone unchanged); owner created `bot/Autobot-@autosent_robot/GAS/waktu-solat-rich/` (their live port copy); live `@autosent_robot` upgrade confirmed working.

Bugs + lessons:
71. `TEST_HIJRI` uses camelCase in-code — searching `TEST_HIJRI` finds nothing. Match the file's convention before claiming a line is missing.
72. Two ID files drift — root `ground.json` is the single truth; TESTING-ROBOT copy stays master for testing only.

Open threads: commit + push (needs explicit ask); live watch one full prayer cycle; `TGCLOUD_TOKEN` Actions secret; retire-or-keep `cronProbeCombo.js`; fancy extras parked (rotating zikir, weather, countdown, qibla map, custom emoji, adhan voice).

## Checkpoint 13 — 11 Nov 2026 (custom bodies + pre-ticks + rich reminders + combo)

Headspace: user-directed sprint, screenshots as verdicts. "Explain like im5" held; my repeated changelog-header-eats (4×, same anchor bug as lesson 51) need the fix: always include the following header in oldString.

What shipped (ALL UNCOMMITTED): GAS `waktu-solat-rich` v1.3→v2.3 — custom heads/bodies (Imsak sahur line, Dhuha hadith blockquote, Syuruk manual text), on-time ticks (trigger −60s + sleep-until-time, cap 120s), Syuruk silent row (`noTick`, skipped by next-buttons), manual `syuruk()`, 10-min pre-ticks (`pre*`, skips Syuruk+Imsak+Fajr+Dhuha; pre auto-deleted on full post), custom pre texts (Zohor istiwa' line, default template with prev-prayer), full-rich reminders (paragraph + blockquote + green timetable row; plain 2-row fallback), combo split (next-prayer moved to inline row, card jump). tgcloud trial mirrors GAS (pushed through rev 11; `pre_json` migrated; probe endpoints retired except `cronProbeCombo.js`). Verified live on test channel throughout (cards 373→474); test bot admin in `-1001267775431`.

Bugs + lessons:
66. `SolatRich.pre is not a function` = function exists but missing from the IIFE's `return` — export list is a second source of truth; check it on every new function.
67. Rich quote must mirror the card's CURRENT formatting (plain → `{bold}` → `{marked:{bold}}` as the card edit evolves); edit-first-then-quote is the ordering rule.
68. GAS `UrlFetchApp` form posts need `JSON.stringify` for nested objects (`rich_message`, `reply_parameters`, `reply_markup`) — same pattern as the old `reply_markup` code.
69. tgcloud `run` arg quoting: outer double + inner single JSON5 (`"{ key: 'asr' }"`); PowerShell eats the reverse.
70. Changelog `edit` anchor bug (self-inflicted ×4): never anchor on the header line being replaced — include the following header in oldString.

Open threads: commit + push (needs explicit ask); retire-or-keep `cronProbeCombo.js`; Ramadan mode + 5-button rework parked (user call); live GAS cutover (user call); `TGCLOUD_TOKEN` Actions secret still pending.

## Checkpoint 12 — 10 Nov 2026 (solat rich trial → GAS wins → reorg + docs)

Headspace: probe-driven loop with docs as weapons — user pasted Bot API screenshots (`quote`, `quote_rich_texts`, `RichText`, `RichTextMarked`) and each one turned into a green probe within minutes. Plan mode on/off 4×; "explain like im5" held for the cron/VPS/quota stretch. Trial lived in `bot/TESTING-ROBOT-@justfortesting_tgbot` throughout; live GAS untouched.

What shipped (ALL UNCOMMITTED except agents_skills): tgcloud trial on `app9294438713` (`tgcloud-serverless/`: `prayer_days`, `cronDaily/cronTick/cronReset`, test channel `-1001267775431` card `376` rich + `fajr` reminder quoted); GAS `waktu-solat-rich` v1.0→v1.2 (`SolatRich.gs`: rich card, rich card-edit, `quote_rich_texts` mirrored, marked+bold current row — all user-verified live in test channel); reorg (`GAS/` vs `tgcloud-serverless/`, `testing-ground/ground.json` + `channel_name`, workflows repointed, stale root `tgcloud/` + `node_modules/` + `.tgcloud/` removed after hash check); `.github/workflows/solat-trial-{daily,tick}.yml` (needs `TGCLOUD_TOKEN` secret + commit); `docs/chat-ids-and-links.md` (+helper bots); session-handoff SKILL.md patched (docs/ check + placement ask) and PUSHED to agents_skills (`07afc41`).

Bugs + lessons:
58. Rich cards reject plain `quote` (`QUOTE_TEXT_INVALID` x2 — full-line and cell-exact both fail). `quote_rich_texts` with exact cell texts passes. Quote index covers regular text only.
59. Quote must mirror card formatting AND nesting exactly (bolded row → `{bold}` objects; marked+bold → `{marked:{bold}}`). Always edit card first, then quote mirrors the edit.
60. `editMessageText` with `rich_message` edits rich cards in place (was unverified; now green in GAS). Delete+repost stays fallback.
61. Bot API ids are integers — GAS PropertiesService strings need `parseInt` before `deleteMessages`.
62. `daily()` trigger wipe must spare `setup`+`daily` handlers or the schedule dies the first morning.
63. `t.me/c/` strips `-100` (`t.me/c/100...` = nonexistent chat). Same for web `#-...` form.
64. `tgcloud pull` with a stale snapshot duplicates the tree at the wrong root — verify with `status` + file hashes after moving project folders.
65. tgcloud has no clock — no internal scheduler. External GitHub Actions can't hit endpoints directly (401, initData verified) — must run `npx tgcloud run` with `TGCLOUD_TOKEN`. Cron-job.org-style pingers don't work.

Open threads: live GAS cutover (user call; keep old files 1 day backup); `TGCLOUD_TOKEN` secret for Actions (user); quota watch (10-min tick ≈4300 vs 2000 free min on private repos).

## Checkpoint 11 — 08 Nov 2026 (filters → polls → live promotion)

Headspace: marathon verification-driven loop, user testing live on-device between pushes (screenshots as bug reports: fallback ack, faqNudge-on-gibberish, reply-guide demo, dead Inbox). Plan mode toggled 4× (filters, reply-ack fit, delete flow, disable-wiring) — "explain like im5" for the parked four worked well. Terse held. Two folders now: `bot/@Just_arobot` (test bed) + `bot/@unijaconfession_chatbot` (live copy, diverged: live ids + co-owner only).

What shipped (ALL UNCOMMITTED — origin still `96857a0`; `bot/Just_arobot/` delete + `bot/@*/` untracked): V1.4.0 reject reasons + `/msg` + ⚠️-on-warn; ack outage saga (fallback fired → `tag()` exonerated by probe → E1/E2 diag → **shadow**: local `const tag` hid the helper → `cardTag` rename → user-confirmed green); V1.5.0 auto-filters (`isLowQuality` hard block uncounted, `censorProfanity` verbatim-4 + first-last fallback, `kesat` card flag, `LOWQ_BLOCK`/`PROFANITY_MASK`); curse staging notice; V1.5.1 direct-reply intercept (`replyDirect`); V1.5.2 short guides (`ackMsgId`, reply-to-ack/preview one-liners); gibberish-vs-FAQ probe (`detectIntent` null — gate state, not classification); V1.6.0 native polls (`poll_data`, `pollRender`/`pollCensor`, `sendPoll` anonymous-enforced, quiz ✓ on card, `/edit` refused, user-confirmed live post); pollNote + tutorial-poll copy; EN-locale translation pass (rej*/lowQ/curse; `tpl*` stay verbatim); V1.7.0 single live draft (`superseded`, bubbles deleted, burst/text ignore it) + fixed polls-bypass-limits bug; V1.7.1 reply-first refusals (shared `replyGuide`); V1.7.2 discussion wiring (built, tested, then **disabled** to 0 per owner — group replies stay plain chatter); V1.8.0 `/delete` flow (`deletes` table, Apply/Dismiss, `approved-undone`, user-confirmed); V1.8.1 group-safe tutorial (`dismiss`/`tut:` bypass DM lock). LIVE: `bot/@unijaconfession_chatbot` folder copy, token via `TGCLOUD_TOKEN` (login needs TTY), full push (11 modules) + fresh migrate (23 tables) + webhook in sync; live ids (channel `-1001779734656`, group `-1003996987649` after stale basic-id `chat not found`); co-owner `7154716451` full parity (`SUPER_IDS`/`isSuper`, 👑 stays owner). Migrated: `submissions.{ack_msg_id,poll_data}`, `deletes`. Parity 217/217.

Bugs + lessons:
50. Cloud flakes hit compiles too — identical-content push failed then passed byte-identical. Always retry once before bisecting; flake-check is step zero.
51. The edit tool consumes its anchor: using a line as oldString to "prepend before it" deletes it. Never anchor-insert on the target line itself — anchor on the following line or re-add it (burned 4× this session: moderation comment, `verdictDM` sig, `editMasked` dup, `postChatMessage` head).
52. Helper-vs-local name collision (`const tag` card label shadowed imported `tag()`) survives probes and reads — grep every new helper name against locals in scope before first use.
53. New media kinds must join every enumeration: polls bypassed text limits (`media_kind='text'` filter) until patched. Arm-switch lists, cancels, guards, imports — same rule as ever.
54. `TGCLOUD_TOKEN` env per-command works when `login` demands a TTY; fresh folder = full first push, no snapshot needed.
55. Basic→supergroup upgrade kills the old id (`chat not found`); a topic id on a basic-looking id is the tell. Forward from the group to @userinfobot for the live id.
56. DM-locked button families break group-posted surfaces (`/tutorial` close → "Bukan untuk anda") — carve stateless callbacks (`dismiss`, static pagers) out of the lock.
57. Gate-state vs classification: gibberish got `faqNudge` from a pre-armed `awaiting_faq`, not from `detectIntent` (probed null on all three). Probe the classifier before "fixing" detection.
58. Discussion wiring anonymity boundary: group replies stay public under the author's name — only channel re-posts are anonymous. Say it before building, not after.

Open threads: COMMIT (still everything since `96857a0`, rename + 2 folders — needs explicit ask); live guide URLs still point at test-channel posts (FAQ 66437, reply 46470, reject list, terms); live Topic-2 `11009` unverified (chat sessions untested on live); parked: per-category hashtag serials (dropped for now), minta-link phrases, announce batching; `feature.md` stale at V1.4.0 (refresh debt); test/live drift discipline (live-only: ids, co-owner). Test debt: EN paths translated but live-tested BM-first; poll quiz + `/delete` dismiss paths user-verified apply-only.

## Checkpoint 10 — 05 Nov 2026 (soft gates + crown + teaser)

Headspace: user drove via question-tool picks ("what next" → options → Tutorial links → Group-link refuse → crown), screenshots as bug reports (admin-rights panel, @just_arobot profile, /crown announcements with raw errors). Typo-hunt on the old bot name (`@unijacofession_chatbot`) turned into a posted new-bot teaser (I reviewed copy: caught truncated bullet, "Adming", "usefull"). Terse replies held; webfetch used once to settle a platform dispute with docs.

What shipped (ALL UNCOMMITTED — origin still `96857a0`; webhook in sync +`edited_message`, 0 pending; `V 1.0.5` → `V 1.0.11`): categorized ask (L1 8 cats + Servis/Tempat/Bas L2, MAP/BUS_URL self-serves, guided prompts, `ask_cat`/`ask_sub` on card + `#ask` lead + edits, back-to-categories everywhere after a guard bug briefly showed "hantar soalan anda"); reply-prefix soft gate (`rpl_cleared`; colon-or-dash line-start, clear-or-cancel notice, preview kept on blocked Confirm, Batal reuses `cancelconf`); tutorial step 3 links (46470 + 46990, both locales); group-link soft gate (`grp_cleared` default 1; raw-text detect pre-mask, flag-only Confirm, edits re-hold-never-release, own-channel excluded, `grpclear_`); monthly crown (`/crown` owner-only silent; 30d most-actions + fastest-median ≥5, double-win → overall; title saga → bot-side honor with `crowns` table + 👑/⚡ markers in `/adminstats` all windows); `feature.md` full refresh to V 1.0.11. Migrated clean: `submissions.{ask_cat,ask_sub,rpl_cleared,grp_cleared}`, `crowns`.

Bugs + lessons:
37. Owner must be excluded from leaderboards (title set on group owner fails; owner already 👑) — `crownLeaders(ownerId)` skips SUPER_ADMIN_ID.
38. `setChatAdministratorCustomTitle` only works for bot-promoted admins (docs-verified: "promoted by the bot"); `setChatMemberTag` is regular-members-only + no emoji. Owner-promoted admins are untouchable → bot-side honors (announce + stats markers), no title code.
39. Never auto-release a hold on edit (stale buttoned notices outlive the flag; Batal would discard a clean submission) — group-link edits re-hold only, one clear tap after link-out.
40. Group-link Confirm is flag-only (masking destroys URLs) — staging + edits own detection; reply-prefix re-detects (markers survive masking).
41. `return { sub, error: null };` appears twice in message.js (staging + confirm) — anchor gate edits with surrounding context.
42. A wrong-edit attempt is cheap if caught immediately (abandon + redo the right one in the next call); never stack edits on a mistaken base.

Open threads: live promotion (token still needed; teaser live, users on old bot); minta-link + ad-keyword nudge (need owner's BM phrasing lists — asked, paused); `/faqsync` (Sheet seeded 27 rows, unbuilt); announce batching at scale; ban/warn Malay voice; commit pending explicit ask. Test debt: EN-locale paths light; /crown title path deleted (nothing to test); media-rich previews live-tested BM-first.

### Addendum — V 1.0.12/1.0.13 (maintenance + midnight)

Maintenance (`/maintenance [on|off]`, `meta` switch, EXEMPT bypass) and midnight (`midnightActive` + `/midnight [on|off|auto]`, 🌙 on preview + ack) shipped with the `meta` table; tutorial step 3 carries the maintenance/midnight line; `feature.md` refreshed to V 1.0.13; strings at 162 keys parity. Lesson 43: never gut a table in a "small" edit — one wrong-oldString emptied `crowns` and needed a restore (caught by immediate re-read).

### Addendum 2 — V 1.0.14→1.0.24 (nudge → feedback → everywhere)

Ad-nudge (word lists + price+goods, preview-only; copy tuned to student sellers, `usefull`/`Adming`-class typos caught pre-push); threaded verdicts (`verdictDM`, appeals plain for lack of link); contacts unmasked (usernames+phones, `MASK_MENTIONS`/`MASK_PHONES`); iklan/event/dana grid module (dana L2 program/kilat, `#dermakilat` split after a "still shows #cariandana" screenshot, back-buttons); suggest/info bare-tag kinds (+nudge-skip); main-menu relayout (5→6 rows, centered header cell, split `/start` bubbles, `§§` section dividers); cancel→menu everywhere; public post numbers (message-id footer, second-pass stamp); feedback module (`feedback` table, `#F` cards); chat-commands-everywhere (the `/startchat` saga: reply-context trap → A-id fallthrough → card resolution → shared cmds + slash firewall + close button + opener instructions).

Bugs + lessons:
44. `replaceAll:true` across locales contaminates (EN text landed in ms block; duplicate keys resolve last-wins so it "worked" — caught by grep, not by tests). Never replaceAll across locale blocks; anchor with neighbors.
45. Single-line edits that "succeed" can still clobber (dropped `return`/`if` twice, ate `closeSession` body once) — every structural edit gets a re-read of the region before push, no exceptions.
46. Reply-context is sticky: topic quotes + accidental swipe-replies set `reply_to_message` on commands. Design command handlers to honor explicit args DESPITE reply context (fallthrough), not instead of it.
47. `/startchat` lived only in Topic 2 while the comment said "commands live in General" (neither was true) — audit handler placement, not comments, when users report "nothing happen".
48. Onboarding strings are load-bearing layout: `§§` split-markers give dividers without new keys; `maskLine`/`startBody` copy must track mask-policy changes (stale "contacts hidden" caught during dana slice).
49. Tgcloud `push` compiles server-side — `node --check` green is necessary but not sufficient (the missing-comma push failure). Always check `strings.js` explicitly; parity script is regex, not a parser.

Open threads: live promotion (token; `bot/@BotName` convention); minta-link (paused, needs phrases); `/faqsync` (unbuilt); announce batching; ban/warn Malay voice; commit pending explicit ask (origin still `96857a0`). Test debt: EN paths light; feedback `#F` flow live-tested BM-first.

## Checkpoint 9 — 04 Nov 2026 (Just_arobot: Malay + kinds + flow discipline)

Headspace: same short-burst loop, heavier Plan-mode use (user now says "discuss" or "dont edit" to force it). Screenshots as bug reports continued (typo'd commands, double Queued stamps, claim spin, dead-button leftover). Live-verify + `run`-smoke adopted after a silent-/start incident. Terse replies held.

What shipped (ALL UNCOMMITTED — `?? bot/Just_arobot/`, `?? package-lock.json`, origin still `3d623b9`; webhook in sync, 0 pending): safety trio (contact auto-mask, 5/hr+20/day text limits, drip-feed → parked OFF as hand-approval paces enough) with `MASK_CONTACTS/TEXT_LIMITS/DRIP_FEED` kill switches; text rate limits; role-aware `/help` + `/synccommands` autocomplete scopes (+`/list`, `/changelanguage`, `/dbstatus`, `/unbutton` later); `/mystats`; rich `/start` (Malay 5-section from owner's screenshots, personalized greeting, 2×3 grid, first-run BM/EN picker, `/changelanguage`, `sendMenu` on Cancel/Confirm-ack); `lib/strings.js` dict (128 keys ms+en, parity-checked, per-user `L(row)` threading; admin side + ban/warn voice stay English); question/lost/found kinds (`kind` + `kind_seq` unique, `#ask1/#lost1/#found1`, kind cards/tags, arm intents, `/cancel*`); claim flow built then CUT as overcomplicated (manual brokering; `claims` table retired unused; `/unbutton` strips the dead #C78 button); intent nudge (heuristics + always-on convert row + `convert_` owner-only kind flip); preview split (buttonless content + labeled action, `preview_msg_id`) then content/action inversion; interactive hygiene (previews/arms die on completion); flow discipline (session lock, arm switching, honest cancels, `chatOpenFor`); abuse control (3/min burst at staging, 10/min taps via `hits`, owner+admin bypass, slow-mode removed); A-id-only group revert (raw id DM-only) + `/who #C` + paged `/list` (status sections, 30/page, stateless cursor); opener markers mapped into `chatMap` (reply-to-opener routes; unlinked replies get guidance); 👎-on-Reject; green/red preview buttons + divider + centered-table hint (rich-first, plain fallbacks); `/dbstatus`; `stress_test.md`. Migrated clean throughout: `users.lang`, `submissions.{kind,kind_seq,is_question,preview_msg_id}`, `claims`, `hits`, `uidx_sub_kind_seq`.

Bugs + lessons:
17. Missing import (`TEXT_HOURLY_LIMIT`) killed `/start` with total silence — `node --check` can't catch it. New ritual: after pushes touching new identifiers, server-smoke via `npx tgcloud run handlers/message` with a synthetic payload (single-quote JSON5 — PowerShell strips inner double quotes).
18. `run` with fake ids: `chat not found` = handler ran fine; fake callback ids die at `answerCallbackQuery` AFTER new code executes — both are valid verification signals, not failures.
19. Callback TDZ: `cid` declared post-admin-gate; pre-gate blocks (claim) must use `Number()` — audit declaration order when adding early blocks.
20. Raw `db.all/get(sql...)` rows are snake_case (`src_msg_id`); builder rows are camelCase. Never mix assumptions.
21. `edit` with identical old/new is a no-op error (not silent); multi-match needs `replaceAll:true`; after any whole-block rewrite, re-read the region (two clobbers this session: `whoOf` deletion, `sendStart` opener) — verify structure, don't assume.
22. Shell python one-liners mangle backslash-heavy JS (a whole line got corrupted) — prefer `edit`, reserve shell for reads/counts. PowerShell has no heredoc, no `head`.
23. Typo'd slash commands die silently in group (`/snyccommands` vs `/synccommands`) — autocomplete (now synced) is the prevention.
24. Anonymous-admin sends arrive as GroupAnonymousBot (1087968824) → not admin → silence. Tell the user to send as themselves.
25. Removing a button handler orphans live keyboards (taps spin) — ship the strip path (`/unbutton`) with the removal.
26. Rich `editMessageReplyMarkup` left unverified — sidestepped by the preview split (markup edits only touch plain action messages) instead of tested. Debt if rich actions ever need edits.

Open threads: FAQ content (owner's soalan/jawapan); 5 parked rule-link URLs; ack copy corrections (owner to supply verbatim); live promotion (needs live token pasted here — BotFather transfer doesn't exist); ban/warn Malay voice; mass announcement; dupe guard + `/delete`; arm TTL (15 min) + two-way convert-back (both spec'd, unbuilt); stray root `package-lock.json`; commit pending explicit ask. Test debt: EN-locale paths lightly covered (owner tests BM-first); media-rich preview shapes unconfirmed (fallbacks hold).

## Checkpoint 8 — 02 Nov 2026 (Just_arobot confession queue, live rev 41)

Headspace: marathon builder session with Plan-mode interludes. User drove in short bursts ("ok go"), pasted getUpdates JSON + channel screenshots as bug reports, decided scope via quick questions. Live-verify-everything held all day: every push followed by user-run live tests. Keep replies terse, verify with shell, never git-commit unless asked. Plan mode flipped on/off 3× — when active, discuss only, plans go to `C:\Users\darkv\.opencode\plan`.

What shipped (ALL UNCOMMITTED — `?? bot/Just_arobot/`, `?? package-lock.json`, origin still `3d623b9`): full confession-to-channel bot on `@Just_arobot`, linked `app1232472975`, local rev 41, webhook in sync (`message, callback_query, message_reaction`, 0 pending). Arc: topic-per-user stub → single-queue `#C` inbox in General → timed bans (3d/7d/14d/30d/forever+custom) with duration→reason→confirm pickers → warn tiers from channel terms (flood/other→ringan warn→7d→forever; spam/abuse→sederhana warn+20d→forever; nsfw/scam→berat instant forever) → 60d rolling window (audit-derived) → appeals (`/appeal`, berat auto-rejected) → swipe-reply relay + threaded channel replies + forward disambiguation (Reply two-step/Report) → bidirectional reaction relay (bot-mirrored) → A-id cutover (`A0001…`, display `<tgId>-<A-id>`) → confirm-before-send (unconfirmed staging + preview) → edit flow (`/edit` → ✏️ card → in-place channel edit) → user-admin chat sessions (shared Topic 2 id 387, slow-mode 2min, 30min idle, cap 5, `/startchat` admin-initiated) → spoiler A-id tags on channel posts → Reject button → `see the post` hyperlinks (URL form auto-resolved). Schema (all migrated clean): users(+alias/anum/banned_until/warn_light/warn_medium), submissions(+ref/user_msg/topic/card/channel_ids), parts, appeals, pending_intents(+state), reply_map, sessions, chat_map, edits (+ legacy tickets/messages/topic_map). Docs: `bot/Just_arobot/plan.md §10` todo ladder, `bot/Just_arobot/feature.md`, `.opencode/plan/just_arobot-{confession-v1,batch2,promote,future}.md` (outside repo).

Bugs + lessons:
9. General topic (id 1) rejects `message_thread_id` (`400 message thread not found`) — omit the param for General (`inboxThread`/`threadOrInbox`/`chatThread` helpers). Never assume thread 1 is valid.
10. Builder `Date`-object WHERE params don't match unix-seconds timestamp columns (limit never tripped) — use raw SQL on `unixepoch()` (`mediaAllowed`, `warnCounts`). Never trust mode conversion in WHERE.
11. SQLite ALTER can't add UNIQUE columns — add plain column, then a separate unique index (`aliasIdx`, `anumsIdx` pattern).
12. Albums arrive as N separate webhook hits; lazy-flush needs a later hit to fire — retired albums entirely (1 photo/message + 1 media/day cap) instead of fighting serverless timing.
13. Cross-chat "Reply in…" arrives as `external_reply`, not `reply_to_message` — parse both.
14. Spoiler entity offset must skip the `\n\n` separator (off-by-two left `01` exposed while `A00` dotted). Compute offsets in code, verify visually.
15. PowerShell has no `head` — use `Select-Object -First` or plain output.
16. `edit` oldString spanning duplicated blocks confuses the matcher ("already in file") — anchor with unique surrounding context; prefer small sequential edits over whole-block rewrites.

Open threads: FAQ menu (needs soalan/jawapan content); live promotion to `@unijaconfession_chatbot` (blocked on account serverless access); exempt-list additions (paste ids); warn window parked at 60d lifetime-fallback; promote cron belongs to other bot, paid-messages future; show-my-profile KIV; stray root `package-lock.json` (91B, from wrong-cwd `npm install` — delete or ignore); `?? bot/Just_arobot/` commit pending explicit ask. Test debt: none open — last full pass green (confirm/A-id/edit + replies + chat sessions).

## Checkpoint 1 — 01 Nov 2026 (ask_the_robot live + shared rich docs)

Headspace: fast builder loop, live-verify-everything. User drives via short commands, expects push-and-test. Keep replies terse, verify with shell, never git-commit unless asked.

What shipped (all UNCOMMITTED — `?? bot/`, `?? docs/`, only `082ec89` on origin):
- `bot/ask_the_robot/` scaffolded (`npm create @tgcloud/bot`), linked `app6616621599`, rev 1+, webhook in sync. Handlers: `/start` split, `/list` last-10, `/clear`, unknown `/` → "Command not set yet", `callback_query` list/clear buttons, `/rich` html `tg-button-row` test, `/message1` prayer-table rich + green URL button to TRG01, `/dump` reply-to-JSON (remove before sharing). Schema: `messages` table + migrate applied.
- `bot/ask_the_robot/deploy.py` (`python deploy.py[--migrate]`, cwd-safe), `ONBOARDING.md` (new-device + handoff).
- `docs/rich-messages.md` curated from gmvmax-auto 04 Oct 2026 + buttons verified live 01 Nov 2026.
- Live proof: `/start` echo, counts 1→2, `/rich` buttons ok, `/message1` table ok.

Bugs + lessons:
1. Wrong-cwd `npx tgcloud` fetched `tgcloud@0.1.0-canary.0` (no `login`) — always run in `bot/ask_the_robot/` (`@tgcloud/cli 0.2.0`).
2. PowerShell `>>` is redirect — run lines separately or join with `;`.
3. `run` args: outer double + inner single JSON5.
4. `run` fake `id:1` → `BotApiError 400 chat not found` = handler ran fine; verify live.
5. Never invent rich type strings — spec anchor first, probe second.

- `/dump` removed 01 Nov 2026 (was: remove before sharing). Open threads: git add/commit pending explicit ask; second bot unplanned; MCP parked as knowledge only.

## Checkpoint 7 — 01 Nov 2026 (wrap-up, unpushed)

Headspace: long builder session, user driving in short bursts ("ok go"), live-verify-everything on private chat. Keep replies terse, verify with shell, never commit unless asked.

What shipped (ALL UNCOMMITTED — `?? DEV_NOTES.md`, `?? bot/`, `?? docs/`, origin still only `082ec89`): reliability port (guarded/errors.js+telegram.js lib, thread-aware sends, rich→plain fallback, Retry), `/probe` 32/32 ✅ live, `/probeone` 2-bubble ✅ live (verified-only version), All-Types dump → 14 new Works rows, batch-2 graduated into `/probeone` (unpushed, untested), `/dump` removed + ONBOARDING scrubbed.

Bugs + lessons:
6. `/dump` silence: old code dumped itself without a reply + swallowed sends in `guarded`. Fix pattern: no-reply guard message + header line + chunking, so silence becomes diagnosable. Never let a debug command fail silently.
7. Prefix commands: `/probeone` matches `startsWith('/probe')` — order `/probeone` block FIRST. Never add a command that is a prefix-extension without checking order.
8. PowerShell quoting broke the `node --check` loop (`\"` passed literally) — use single-quoted strings, `Join-Path $env:TEMP`. Retry with clean quoting before assuming syntax errors.

Open threads: `python deploy.py` (graduated probeone untested) → confirm 2 bigger bubbles; git add/commit `bot/`+`docs/`+`DEV_NOTES.md` pending explicit ask; next feature on user call.

## Checkpoint 2 — 01 Nov 2026 (reliability port from reference agent)

What shipped (UNCOMMITTED):
- New `tgcloud/lib/errors.js` (`guarded` wrapper) + `tgcloud/lib/telegram.js` (`replyParams` thread-aware, `sendRichFallback`, `saveEchoAndReply`, `alreadySaved`, `sendRetryPrompt`, `RETRY_DATA`). Both handlers wrapped; all sends thread-aware; `/message1`+`/rich` fall back to real plain text on 400 (no more "Rich send failed"); echo failures send Retry prompt; Retry re-runs via `reply_to_message` with double-save dedupe + button strip.
- Reference added: `https://github.com/megatzackry/Telegram-Serverless-Agent` linked in `docs/rich-messages.md` + `ONBOARDING.md` (adapted, not copied).
- Syntax verified: `node --check` on all 5 `tgcloud/*.js` (via `.mjs` copies) — clean. Not yet pushed; needs `python deploy.py` + live test.

## Checkpoint 3 — 01 Nov 2026 (/probe catalog + /dump hardening, unpushed)

- New `tgcloud/lib/probe.js`: 16 solo probes, all shapes copied from gmvmax-auto tg-probe/hourly.ts (heading, pre, list, blockquote, expandable_blockquote, pullquote, math, map, photo, table-striped-compact, details×2, divider, buttons-url, html-buttons-row, marked). `/probe` sends one msg each + ✅/❌ summary.
- `/dump` fixed: requires a real swipe-reply (else tells you), prints `msg <id> · <n> chars · rich: yes/no` header, chunks long JSON into 3500-char parts.
- Why old `/dump` went silent: undiagnosable from here — likely no reply attached, transient send swallowed by `guarded`, or webhook/revision drift. New header + `npx tgcloud webhook` check close that gap.
- Pending: `python deploy.py`, run `/probe`, record verdicts into `docs/rich-messages.md`.

## Checkpoint 4 — 01 Nov 2026 (All Types Demo dump → probe batch 2, unpushed)

- User dumped the full demo (msg 76, 8887 chars, rich:yes) — all shapes extracted into `docs/rich-messages.md` "Received-side shapes" section.
- `tgcloud/lib/probe.js` batch 2 (+16 = 32 probes): inline-format, anchor-pair, footnote, custom-emoji, date-time, inline-math, list-checkbox/ordered, pre-lang, details-open, pullquote-credit, map-full, link-inline, photo-file-id (dumped id), video-file-id (guessed mirror shape).
- Received≠sendable noted: photo/video arrays, collage, audio unprobed or experimental.
- Pending: `python deploy.py`, run `/probe` (∼34 msgs, private chat), paste ✅/❌ summary.

## Checkpoint 5 — 01 Nov 2026 (/probeone added, unpushed)

- `tgcloud/lib/probe.js`: batch tags (1 = first 16 verified, 2 = experimental).
- `/probeone` in `handlers/message.js` (placed BEFORE `/probe` — prefix match): bubble 1 = 13 batch-1 text shapes in one send, bubble 2 = map+photo, then ✅/❌ report. HTML pipe excluded (see `/rich`). No bisect.
- Pending: `python deploy.py`, run `/probe` + `/probeone`, paste summaries.

## Checkpoint 6 — 01 Nov 2026 (32/32 ✅, probeone graduated, unpushed)

- User ran both: `/probeone` ✅ text (13) + ✅ media; `/probe` 32/32 ✅ incl. anchor-pair, footnote, custom-emoji, photo-file-id (cross-bot reuse works), video-file-id (mirror guess confirmed).
- Batch concept removed from `probe.js`; `/probeone` now bundles ALL text shapes (25) + ALL media (map, photo, map-full, photo-file-id, video-file-id).
- `docs/rich-messages.md`: 14 new Works rows + batch-2 verdict header.
- Pending: `python deploy.py`, re-run `/probeone` (now 2 bigger bubbles), confirm.
  - Confirmed: `/probeone` returns 2 big bubbles ✅.
