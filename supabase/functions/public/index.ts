// Supabase Edge Function: public  (liitä KOKO tiedosto Supabasen editoriin, funktion nimi: public)
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.4";
import * as E from "./email.ts";
const OWNER_PHONE = Deno.env.get("OWNER_PHONE") ?? "+358456057475";
const OWNER_EMAIL = "hardi7fateh@hotmail.com"; // tilaukset ja varaukset tulevat aina tähän osoitteeseen
const SENDER_EMAIL = "tilaukset@malakairavintola.fi"; // Brevossa vahvistettu domain (DKIM + DMARC 1.12.2026)
const SITE = "https://malakairavintola.fi";
const REVIEW = "https://search.google.com/local/writereview?placeid=ChIJ-5aOe3_fjkYRQ_Anq7PATkc";
const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "content-type, authorization, apikey, x-client-info" };
const j = (o: unknown, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { ...cors, "Content-Type": "application/json" } });
const norm = (p: string) => { p = p.replace(/[^\d+]/g, ""); if (p.startsWith("00")) return "+" + p.slice(2); if (p.startsWith("0")) return "+358" + p.slice(1); if (p.startsWith("358")) return "+" + p; return p; };
const fd = (d: string) => d.split("-").reverse().join(".");
const hasMail = () => !!Deno.env.get("BREVO_KEY");
const hasSms = () => !!(Deno.env.get("ELKS_USER") && Deno.env.get("ELKS_PASS"));
// Tekstiviesti (46elks). Ohitetaan, jos ELKS_USER/ELKS_PASS puuttuvat.
async function sms(to: string, message: string) {
  if (!hasSms()) return false;
  const r = await fetch("https://api.46elks.com/a1/sms", { method: "POST",
    headers: { Authorization: "Basic " + btoa(`${Deno.env.get("ELKS_USER")}:${Deno.env.get("ELKS_PASS")}`), "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ from: "Malakai", to: norm(to), message }) });
  if (!r.ok) throw new Error("Tekstiviestin lähetys epäonnistui");
  return true;
}
// Sähköposti (Brevo). Ohitetaan, jos BREVO_KEY puuttuu.
async function mail(to: string, subject: string, text: string, replyTo?: string, html?: string) {
  if (!hasMail()) return false;
  const r = await fetch("https://api.brevo.com/v3/smtp/email", { method: "POST",
    headers: { "api-key": Deno.env.get("BREVO_KEY")!, "Content-Type": "application/json" },
    body: JSON.stringify({ sender: { name: "Malakai Ravintola", email: SENDER_EMAIL }, to: [{ email: to }], subject, textContent: text, ...(html ? { htmlContent: html } : {}),
      replyTo: { email: replyTo ?? OWNER_EMAIL } }) });
  if (!r.ok) { const t = (await r.text()).slice(0, 300); console.error("MAIL FAIL", r.status, to, subject.slice(0, 60), t); throw new Error("Sähköpostin lähetys epäonnistui: " + t); }
  console.log("MAIL OK", to, subject.slice(0, 60));
  return true;
}
// ---------- Stripe (avaimet Supabasen salaisuuksissa: STRIPE_SECRET_KEY, STRIPE_WEBHOOK_SECRET)
const SK = () => (Deno.env.get("STRIPE_SECRET_KEY") ?? "").trim();
const payMode = () => /^(sk|rk)_live_/.test(SK()) ? "live" : /^(sk|rk)_test_/.test(SK()) ? "test" : "";
// Nettitilausten verkkomaksu (Stripe). false = asiakas maksaa paikan päällä kortilla tai käteisellä.
// Stripe-avaimet ja koodi säilyvät; laita true, kun verkkomaksu otetaan taas käyttöön. Lahjakorttien osto käyttää Stripeä aina.
const ORDER_PAY_ONLINE = true;
const orderPay = () => ORDER_PAY_ONLINE ? payMode() : "";
async function stripe(path: string, params?: Record<string, string>, idem?: string) {
  const r = await fetch("https://api.stripe.com/v1/" + path, { method: params ? "POST" : "GET",
    headers: { Authorization: "Bearer " + SK(), ...(params ? { "Content-Type": "application/x-www-form-urlencoded" } : {}), ...(idem ? { "Idempotency-Key": idem } : {}) },
    body: params ? new URLSearchParams(params) : undefined });
  const d = await r.json();
  if (!r.ok) throw new Error(d?.error?.message || "Stripe " + r.status);
  return d;
}
async function hookOk(raw: string, sig: string) {
  const sec = (Deno.env.get("STRIPE_WEBHOOK_SECRET") ?? "").trim();
  if (!sec || !sig) return false;
  const parts = Object.fromEntries(sig.split(",").map((p) => p.split("=")).filter((p) => p.length === 2 && p[0] === "t")) as Record<string, string>;
  const t = parts.t, v1 = sig.split(",").filter((p) => p.startsWith("v1=")).map((p) => p.slice(3));
  if (!t || !v1.length || Math.abs(Date.now() / 1000 - +t) > 600) return false;
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(sec), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const mac = Array.from(new Uint8Array(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(`${t}.${raw}`))), (b) => b.toString(16).padStart(2, "0")).join("");
  return v1.some((x) => x.length === mac.length && [...x].every((c, i) => c === mac[i]));
}
// Maksamaton tilaus poistetaan (kuponki palautuu peruttu-triggerin kautta)
async function dropUnpaid(id: string) {
  const { data } = await db.from("orders").update({ status: "peruttu", reason: "Maksu keskeytyi" }).eq("id", id).eq("status", "maksu").select("id");
  if (data?.length) await db.from("orders").delete().eq("id", id).eq("status", "peruttu").is("paid_at", null);
}
async function markPaid(id: string, pi: string) {
  const { data } = await db.from("orders").update({ status: "uusi", pay_status: "maksettu", paid_at: new Date().toISOString(), stripe_pi: pi || null }).eq("id", id).eq("status", "maksu").select("*");
  if (data?.length) await afterPlaced(data[0]);
  return !!data?.length;
}
async function stripeHook(raw: string, sig: string) {
  if (!(await hookOk(raw, sig))) return j({ error: "bad signature" }, 400);
  const ev = JSON.parse(raw), o = ev.data?.object ?? {};
  if (o.metadata?.kind === "buffet" && o.metadata?.buf_id) {
    if ((ev.type === "checkout.session.completed" || ev.type === "checkout.session.async_payment_succeeded") && o.payment_status === "paid") await markBufGroup(o.metadata.buf_id, o.payment_intent);
    else if (ev.type === "checkout.session.expired") await dropBuf(o.metadata.buf_id);
    return j({ received: true });
  }
  if (o.metadata?.kind === "gift" && o.metadata?.gift_id) {
    if ((ev.type === "checkout.session.completed" || ev.type === "checkout.session.async_payment_succeeded") && o.payment_status === "paid") await markGiftPaid(o.metadata.gift_id, o.payment_intent);
    else if (ev.type === "checkout.session.expired") await dropGift(o.metadata.gift_id);
    return j({ received: true });
  }
  if (ev.type === "checkout.session.completed" || ev.type === "checkout.session.async_payment_succeeded") {
    const id = o.metadata?.order_id;
    if (id && o.payment_status === "paid" && !(await markPaid(id, o.payment_intent))) {
      const { data: ex } = await db.from("orders").select("id,paid_at").eq("id", id).maybeSingle();
      if (!ex && o.payment_intent) await stripe("refunds", { payment_intent: o.payment_intent, "metadata[syy]": "tilaus poistettu ennen maksua" }, "orphan-" + o.payment_intent).catch(() => {});
    }
  } else if (ev.type === "checkout.session.expired") {
    if (o.metadata?.order_id) await dropUnpaid(o.metadata.order_id);
  } else if (ev.type === "charge.refunded") {
    if (o.payment_intent) await db.from("orders").update({ pay_status: o.refunded ? "palautettu" : "osapalautus", refunded_at: new Date().toISOString() }).eq("stripe_pi", o.payment_intent);
  }
  return j({ received: true });
}
// ---------- Lahjakortit
const GIFT_MIN = 20, GIFT_MAX = 500, GIFT_MONTHS = 12;
const giftCode = () => { const A = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789", r = crypto.getRandomValues(new Uint8Array(8)); const c = Array.from(r, (b) => A[b % A.length]).join(""); return `MALA-${c.slice(0, 4)}-${c.slice(4)}`; };
const fdt = (d: string | Date) => new Date(d).toLocaleDateString("fi-FI", { timeZone: "Europe/Helsinki" });
async function dropGift(id: string) { await db.from("gift_cards").delete().eq("id", id).eq("status", "maksu"); }
// Joulukuun lahjakorttietu: ostaja saa itselleen 5 € kupongin, kun lahjakortti on vähintään 50 €
const GIFT_BONUS = { min: 50, eur: 5, to: "2026-12-31", days: 90 };
async function giftBonus(g: any) {
  if (+g.amount < GIFT_BONUS.min || today() > GIFT_BONUS.to || !g.buyer_email) return;
  const em = String(g.buyer_email).toLowerCase(), exp = new Date(Date.now() + GIFT_BONUS.days * 864e5);
  const { error } = await db.from("bonus_coupons").insert({ email: em, round: -1, tier: Math.floor(Date.now() / 1000) % 2000000000, eur: GIFT_BONUS.eur, kind: "lahja", note: `Lahjakorttiostos ${g.code}`, expires_at: exp.toISOString(), mailed_at: new Date().toISOString() });
  if (error) return;
  await db.from("bonus_log").insert({ email: em, order_no: null, delta: 0, note: `Lahjakorttibonus: −${GIFT_BONUS.eur} € kuponki (${g.code})` });
  const fn = String(g.buyer_name || "").split(" ")[0] || "Hei", until = fdt(exp), ce = eur(GIFT_BONUS.eur), mn = eur(GIFT_BONUS.eur * BONUS.minMul);
  await mail(em, `Kiitos lahjakorttiostoksesta – sait ${ce} kupongin itsellesi!`,
    `Hei ${fn}!\n\nKiitos, että ostit Malakain lahjakortin. Kiitokseksi omalle tilillesi on lisätty −${ce} kuponki seuraavaan nettitilaukseesi (tilaus vähintään ${mn}).\n\nKuponki on voimassa ${until} asti.\n\nNäin käytät sen: kirjaudu omalle tilille samalla sähköpostilla (${em}) ja valitse kuponki ostoskorissa.\n\nTilaa: ${SITE}/tilaa.html\n\nMalakai Ravintola\nTampereentie 414, 33880 Lempäälä`, undefined,
    E.shell({ pre: `Kiitos lahjakorttiostoksesta – ${ce} kuponki odottaa sinua.`, tag: "Lahjakorttietu", title: `Kiitos, ${E.esc(fn)}!`,
      body: E.p("Kiitos, että ostit Malakain lahjakortin. Kiitokseksi saat itsellesi kupongin.") + E.big(`−${ce}`, "Kuponki omalla tililläsi") +
        E.p(`Käytä kuponki seuraavassa nettitilauksessa (vähintään ${mn}): kirjaudu omalle tilille samalla sähköpostilla ja valitse kuponki ostoskorissa. Kuponki on voimassa <b>${until}</b> asti.`),
      foot: E.btn(`${SITE}/tilaa.html`, "Tilaa ja käytä kuponki") })).catch(() => {});
}
async function markGiftPaid(id: string, pi: string) {
  for (let i = 0; i < 5; i++) {
    const exp = new Date(); exp.setMonth(exp.getMonth() + GIFT_MONTHS);
    const { data, error } = await db.from("gift_cards").update({ code: giftCode(), status: "aktiivinen", paid_at: new Date().toISOString(), expires_at: exp.toISOString(), stripe_pi: pi || null }).eq("id", id).eq("status", "maksu").select("*");
    if (error && /duplicate|unique/i.test(error.message)) continue;
    if (data?.length) { await db.from("gift_cards").update({ balance: data[0].amount }).eq("id", id); await giftMails({ ...data[0], balance: data[0].amount }); try { await giftBonus(data[0]); } catch (_e) { /* bonus ei saa kaataa maksua */ } return true; }
    return false;
  }
  return false;
}
async function giftMails(g: any, test = false) {
  const gift = g.mode === "gift" && g.recipient_email, to = gift ? g.recipient_email : g.buyer_email, toName = (gift ? g.recipient_name : g.buyer_name) || "";
  const fn = (x: string) => String(x || "").split(" ")[0], exp = fdt(g.expires_at), amt = eur(+g.amount);
  const howTxt = `Näin käytät lahjakortin:\n- Nettitilaus: malakairavintola.fi/tilaa.html – kirjoita koodi kohtaan "Lahjakortti".\n- Ravintolassa: näytä QR-koodi kassalla: ${E.SITE}/lahjakortti.html?qr=${encodeURIComponent(g.code)}\nLahjakortin voi käyttää useassa osassa, ja jäljellä oleva saldo säilyy voimassaoloajan loppuun.`;
  const txt = `Hei ${fn(toName)}!\n\n${gift ? `${g.buyer_name || "Ystäväsi"} lähetti sinulle Malakai Ravintolan lahjakortin!` : "Kiitos ostoksesta! Tässä lahjakorttisi."}${g.message ? `\n\nViesti: "${g.message}"` : ""}\n\nArvo: ${amt}\nKoodi: ${g.code}\nVoimassa: ${exp} asti\n\n${howTxt}\n\nMalakai Ravintola\nTampereentie 414, 33880 Lempäälä\n045 353 7000`;
  const html = E.shell({ pre: `${amt} lahjakortti – koodi ${g.code}`, tag: "Lahjakortti", title: gift ? `${E.esc(fn(toName) || "Hei")}, sait lahjakortin!` : `Lahjakorttisi on valmis, ${E.esc(fn(toName))}!`,
    body: (gift ? E.p(`<b>${E.esc(g.buyer_name || "Ystäväsi")}</b> lähetti sinulle Malakai Ravintolan lahjakortin.`) : E.p("Kiitos ostoksesta! Tässä lahjakorttisi – säilytä koodi.")) + E.giftCard(amt, g.code, exp, g.message || "", gift ? (g.buyer_name || "") : "", g.theme || "klassinen", gift ? (g.recipient_name || "") : "") +
      E.infoBox([["Nettitilaus", "Kirjoita koodi tilaussivulla kohtaan Lahjakortti"], ["Ravintolassa", "Näytä QR-koodi kassalla"], ["Saldo", "Voi käyttää useassa osassa"], ["Voimassa", exp + " asti"]]),
    foot: E.btn(`${E.SITE}/lahjakortti.html?qr=${encodeURIComponent(g.code)}`, "Näytä QR-koodi kassalla") + E.btn(`${E.SITE}/tilaa.html?lahjakortti=${encodeURIComponent(g.code)}`, "Tilaa ja käytä lahjakortti", true) });
  const jobs: Promise<unknown>[] = [mail(to, (test ? "[TESTI] " : "") + (gift ? `${g.buyer_name || "Ystäväsi"} lähetti sinulle lahjakortin – Malakai Ravintola` : `Lahjakorttisi ${amt} – Malakai Ravintola`), txt, undefined, html)];
  if (test) { await Promise.allSettled(jobs); return; }
  if (gift) jobs.push(mail(g.buyer_email, `Kuitti: lahjakortti ${amt} lähetetty – Malakai Ravintola`,
    `Hei ${fn(g.buyer_name)}!\n\nKiitos ostoksesta! Lähetimme ${amt} lahjakortin osoitteeseen ${g.recipient_email}${g.recipient_name ? ` (${g.recipient_name})` : ""}.\n\nKoodi: ${g.code}\nVoimassa: ${exp} asti\n\nMalakai Ravintola · Y-tunnus 3305891-1\nTampereentie 414, 33880 Lempäälä`, undefined,
    E.shell({ pre: `Lahjakortti lähetetty: ${g.recipient_email}`, tag: "Kuitti", title: `Kiitos, ${E.esc(fn(g.buyer_name))}!`,
      body: E.p(`Lähetimme lahjakortin osoitteeseen <b>${E.esc(g.recipient_email)}</b>${g.recipient_name ? ` (${E.esc(g.recipient_name)})` : ""}.`) + E.infoBox([["Arvo", amt], ["Koodi", g.code], ["Voimassa", exp + " asti"], ["Maksettu", fdt(g.paid_at || new Date()) + " · netissä"], ["Myyjä", "Malakai Ravintola, Y-tunnus 3305891-1"]]) + E.p("Jos lahjan saaja ei löydä viestiä, pyydä häntä tarkistamaan roskaposti – tai anna koodi hänelle itse.") })));
  jobs.push(mail(OWNER_EMAIL, `LAHJAKORTTI MYYTY: ${amt} (${g.code})`, `Lahjakortti myyty ja maksettu netissä.\n\nArvo: ${amt}\nKoodi: ${g.code}\nOstaja: ${g.buyer_name} <${g.buyer_email}>${gift ? `\nSaaja: ${g.recipient_name || ""} <${g.recipient_email}>` : ""}\nVoimassa: ${exp} asti`));
  await Promise.allSettled(jobs);
  await db.from("gift_cards").update({ sent_at: new Date().toISOString() }).eq("id", g.id);
}
async function giftBuy(b: any) {
  const PM = payMode(); if (!PM) return j({ error: "Lahjakortin osto ei ole juuri nyt käytössä. Soita 045 353 7000." }, 400);
  const amount = Math.round(+b.amount), mode = b.mode === "gift" ? "gift" : "self";
  if (!(amount >= GIFT_MIN && amount <= GIFT_MAX)) return j({ error: `Valitse summa ${GIFT_MIN}–${GIFT_MAX} €` }, 400);
  const g: any = { amount, mode, buyer_name: s(b.n, 80), buyer_email: s(b.e, 120).toLowerCase(), recipient_name: mode === "gift" ? s(b.rn, 80) || null : null, recipient_email: mode === "gift" ? s(b.re, 120).toLowerCase() : null, message: mode === "gift" ? s(b.msg, 300) || null : null, theme: E.GIFT_THEMES[String(b.theme)] ? String(b.theme) : "klassinen" };
  if (!g.buyer_name) return j({ error: "Kirjoita nimesi" }, 400);
  { const bad = await emailOk(g.buyer_email); if (bad) return j({ error: bad }, 400); }
  if (mode === "gift") { if (!g.recipient_email) return j({ error: "Kirjoita lahjan saajan sähköposti" }, 400); const bad = await emailOk(g.recipient_email); if (bad) return j({ error: "Lahjan saaja: " + bad }, 400); }
  const { data: row, error } = await db.from("gift_cards").insert(g).select("id").single();
  if (error) throw error;
  const ret = `${SITE}/lahjakortti.html?g=${row.id}&maksu=`;
  try {
    const ses = await stripe("checkout/sessions", { mode: "payment", locale: "fi", customer_email: g.buyer_email, client_reference_id: row.id,
      "line_items[0][quantity]": "1", "line_items[0][price_data][currency]": "eur", "line_items[0][price_data][unit_amount]": String(amount * 100),
      "line_items[0][price_data][product_data][name]": `Malakai Ravintola – lahjakortti ${amount} €`,
      "line_items[0][price_data][product_data][description]": mode === "gift" ? `Lähetetään sähköpostilla: ${g.recipient_email}` : `Lähetetään sähköpostilla: ${g.buyer_email}`,
      "metadata[kind]": "gift", "metadata[gift_id]": row.id, "payment_intent_data[metadata][kind]": "gift", "payment_intent_data[metadata][gift_id]": row.id, "payment_intent_data[description]": `Malakai lahjakortti ${amount} €`,
      expires_at: String(Math.floor(Date.now() / 1000) + 31 * 60), success_url: ret + "ok", cancel_url: ret + "peruttu" }, "gift-" + row.id);
    await db.from("gift_cards").update({ stripe_session: ses.id }).eq("id", row.id);
    return j({ ok: true, pay_url: ses.url, g: row.id });
  } catch (_e) { await dropGift(row.id); return j({ error: "Maksun avaaminen epäonnistui. Yritä hetken päästä uudelleen." }, 502); }
}
// ---------- Pizzabuffet netistä: buffetliput ja lounaspassit (leimat ja bonukset vain netistä ostetuista)
const BUF: any = { pass: { "5": { price: 60, uses: 5, months: 3 }, "10": { price: 120, uses: 10, months: 6 } }, ticketDays: 30, reward: 0.3 };
const bufCode = (k: string) => { const A = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789", r = crypto.getRandomValues(new Uint8Array(6)); return (k === "passi" ? "P" : "B") + Array.from(r, (x) => A[x % A.length]).join(""); };
const bufName = (it: any) => it.kind === "passi" ? `Lounaspassi ${it.variant} buffetia` : `Pizzabuffet ${it.variant === "vkl" ? "(viikonloppu)" : "(arki)"}${it.reward ? " −30 %" : ""}`;
async function dropBuf(id: string) {
  const { data: r } = await db.from("buffet_items").select("grp").eq("id", id).maybeSingle();
  if (r?.grp) await db.from("buffet_items").delete().eq("grp", r.grp).eq("status", "maksu"); else await db.from("buffet_items").delete().eq("id", id).eq("status", "maksu");
}
// Usean passin osto kerralla (esim. yritys): kaikki saman maksun passit merkitään maksetuiksi ja lähetetään yksi yhteenvetoviesti
async function markBufGroup(id: string, pi: string) {
  const { data: r0 } = await db.from("buffet_items").select("grp").eq("id", id).maybeSingle();
  if (!r0?.grp) return await markBufPaid(id, pi);
  const { data: rows } = await db.from("buffet_items").select("id").eq("grp", r0.grp).eq("status", "maksu");
  if ((rows?.length ?? 0) === 1 && !(await db.from("buffet_items").select("id", { count: "exact", head: true }).eq("grp", r0.grp).neq("id", rows![0].id)).count) return await markBufPaid(rows![0].id, pi);
  let n = 0;
  for (const r of rows ?? []) if (await markBufPaid(r.id, pi, true)) n++;
  if (n) await bufGroupMail(r0.grp);
  return n > 0;
}
async function bufGroupMail(grp: string) {
  const { data: its } = await db.from("buffet_items").select("*").eq("grp", grp).eq("status", "aktiivinen").order("code");
  if (!its?.length) return;
  if (its[0].gift) return await bufGiftMails(its);
  const mix = new Set(its.map((x: any) => x.kind + x.variant)).size > 1;
  const f = its[0], n = its.length, nm = mix ? "Lounaspassit ja buffetliput" : bufName(f), passi = mix || f.kind === "passi", fn = String(f.name || "").split(" ")[0] || "Hei", tot = its.reduce((a: number, x: any) => a + +x.price, 0), until = fdt(f.expires_at);
  const link = `${SITE}/passi.html?g=${grp}`, codes = its.map((x: any) => mix ? `${x.code} (${bufName(x)})` : x.code);
  await Promise.allSettled([
    mail(f.email, `${n} × ${nm} – koodit`, `${fn}!\n\nKiitos ostoksesta! ${n} × ${nm}, yhteensä ${eur(tot)}.\n\nKoodit:\n${codes.join("\n")}\n\nVoimassa ${until} asti. ${passi ? "Passit käyvät arkisin ma–pe buffetaikana." : ""}\n\nNäytä ja tulosta ${passi ? "passit" : "liput"} QR-koodeineen: ${link}\n\nMalakai Ravintola · Y-tunnus 3305891-1\nTampereentie 414, 33880 Lempäälä`, undefined,
      E.shell({ pre: `${n} × ${nm} – koodit ja tulostettavat ${passi ? "passit" : "liput"}`, tag: passi ? "Lounaspassit" : "Buffetliput", title: `Kiitos, ${E.esc(fn)}!`,
        body: E.p(`Kiitos ostoksesta! Tässä ${passi ? "lounaspassit" : "buffetliput"}: <b>${n} × ${E.esc(nm)}</b>.`) + E.big(codes.length > 6 || mix ? `${n} kpl` : codes.join("  "), nm) +
          E.infoBox([["Yhteensä", eur(tot)], ["Määrä", `${n} kpl`], [mix ? "Sisältö" : passi ? "Käyttökerrat / passi" : "Käy", mix ? Object.entries(its.reduce((m: any, x: any) => (m[bufName(x)] = (m[bufName(x)] || 0) + 1, m), {})).map(([k, v]) => `${v} × ${k}`).join(", ") : passi ? `${f.uses_total} × arkibuffet ma–pe` : (f.variant === "arki" ? "Arkibuffet ma–pe" : "Buffet kaikkina päivinä")], ["Voimassa", until + " asti"]]) +
          E.p(`Jokaisella ${passi ? "passilla" : "lipulla"} on oma koodi ja QR-koodi. Avaa alla olevasta painikkeesta – voit <b>tulostaa</b> ne tai jakaa linkit eteenpäin.`) +
          (f.acct ? E.p(`<b>Lisätty Oma tilillesi:</b> sähköpostiosoitteellasi ${E.esc(f.email)} on Oma tili, joten ${passi ? "passit" : "liput"} löytyvät myös sieltä (Oma tili → Pizzabuffet).`) : "") +
          (codes.length > 6 || mix ? E.p("Koodit: " + codes.map((c: string) => `<b>${c}</b>`).join(", ")) : ""),
        foot: E.btn(link, `Näytä ja tulosta ${passi ? "passit" : "liput"}`) })),
    mail(OWNER_EMAIL, `${n} × ${passi ? "LOUNASPASSI" : "BUFFETLIPPU"} MYYTY: ${nm} ${eur(tot)}`, `${n} × ${nm} myyty ja maksettu netissä.\n\nYhteensä: ${eur(tot)}\nKoodit: ${codes.join(", ")}\nOstaja: ${f.name || ""} <${f.email}>\nVoimassa: ${until} asti`),
  ]);
}
async function bufPrices(S: any) {
  const B = S.buffet || {};
  return { arki: +(B.arki?.pizza || 13.7), vkl: +(B.vkl?.pizza || 14.9), p5: BUF.pass["5"].price, p10: BUF.pass["10"].price, n5: BUF.pass["5"].uses, n10: BUF.pass["10"].uses, m5: BUF.pass["5"].months, m10: BUF.pass["10"].months, days: BUF.ticketDays, reward: BUF.reward };
}
async function markBufPaid(id: string, pi: string, silent = false) {
  for (let i = 0; i < 5; i++) {
    const { data: it0 } = await db.from("buffet_items").select("*").eq("id", id).maybeSingle();
    if (!it0 || it0.status !== "maksu") return false;
    const exp = new Date(); if (it0.kind === "passi") exp.setMonth(exp.getMonth() + (BUF.pass[it0.variant]?.months || 6)); else exp.setDate(exp.getDate() + BUF.ticketDays);
    const pts = Math.floor(+it0.price);
    const { data, error } = await db.from("buffet_items").update({ status: "aktiivinen", code: bufCode(it0.kind), paid_at: new Date().toISOString(), expires_at: exp.toISOString(), stripe_pi: pi || null, points: pts }).eq("id", id).eq("status", "maksu").select("*");
    if (error && /duplicate|unique/i.test(error.message)) continue;
    if (!data?.length) return false;
    const it = data[0];
    if (it.guest || it.gift) { try { const { data: has } = await db.rpc("account_for_email", { p_email: it.email }); if (has === true) { it.acct = true; await db.from("buffet_items").update({ acct: true }).eq("id", it.id); } } catch (_e) { /* tilin tunnistus ei saa kaataa maksua */ } }
    try { await db.rpc("buffet_points", { p_email: it.email, p_pts: pts, p_note: bufName(it) }); } catch (_e) { /* pisteet eivät saa kaataa maksua */ }
    if (!silent) await bufMails(it);
    return true;
  }
  return false;
}
async function bufMails(it: any, test = false) {
  if (it.gift && !test) return await bufGiftMails([it]);
  const pts = +it.points || Math.floor(+it.price);
    const fn = String(it.name || "").split(" ")[0] || "Hei", until = fdt(it.expires_at), nm = bufName(it), passi = it.kind === "passi";
    const how = passi ? `Näytä passin QR-koodi kassalla (linkki alla). Passi käy arkisin ma–pe buffetaikana, ${it.uses_total} kertaa, ${until} asti.` : `Näytä lipun QR-koodi kassalla (linkki alla). ${it.variant === "arki" ? "Arkilippu käy ma–pe" : "Lippu käy kaikkina päivinä"} buffetaikana, ${until} asti.`;
    await Promise.allSettled([
      mail(it.email, `${test ? "[TESTI] " : ""}${nm} – koodi ${it.code}`, `${fn}!\n\nKiitos ostoksesta! ${nm}, ${eur(+it.price)}.\n\nKoodi: ${it.code}\n${how}\n\nSait ${pts} bonuspistettä. Jokaisesta käytetystä buffetista saat leiman – joka 8. buffet on −30 %.\n\nNäytä passi ja QR-koodi: ${SITE}/passi.html?t=${it.view_token}\n\nMalakai Ravintola · Y-tunnus 3305891-1\nTampereentie 414, 33880 Lempäälä`, undefined,
        E.shell({ pre: `${nm} – koodi ${it.code}`, tag: passi ? "Lounaspassi" : "Buffetlippu", title: `Kiitos, ${E.esc(fn)}!`,
          body: E.p(`Kiitos ostoksesta! Tässä ${passi ? "lounaspassisi" : "buffetlippusi"}.`) + E.big(it.code, nm) +
            E.infoBox([["Hinta", eur(+it.price)], [passi ? "Käyttökerrat" : "Käy", passi ? `${it.uses_total} × arkibuffet ma–pe` : (it.variant === "arki" ? "Arkibuffet ma–pe" : "Buffet kaikkina päivinä")], ["Voimassa", until + " asti"], ["Bonuspisteet", `+${pts} p`]]) +
            (it.acct ? E.p(`<b>Lisätty Oma tilillesi:</b> sähköpostiosoitteellasi ${E.esc(it.email)} on Oma tili, joten ${passi ? "passi" : "lippu"} löytyy myös sieltä (Oma tili → Pizzabuffet). Saat siitä myös leimat ja bonuspisteet.`) : "") + E.p(it.acct ? "Näytä QR-koodi kassalla – avaa se alla olevasta painikkeesta tai Oma tililtä." : it.guest ? "Näytä QR-koodi kassalla – avaa se alla olevasta painikkeesta. Tallenna tämä viesti, niin passi on aina tallessa. Luomalla Oma tilin samalla sähköpostilla saat myös leimat: <b>joka 8. buffet on −30 %</b>." : "Näytä QR-koodi kassalla alla olevasta painikkeesta tai <b>Oma tili → Pizzabuffet</b>. Jokaisesta käytetystä buffetista saat leiman – <b>joka 8. buffet on −30 %</b>."),
          foot: E.btn(`${SITE}/passi.html?t=${it.view_token}`, passi ? "Näytä passi ja QR-koodi" : "Näytä lippu ja QR-koodi") })),
      test ? Promise.resolve() : mail(OWNER_EMAIL, `${passi ? "LOUNASPASSI" : "BUFFETLIPPU"} MYYTY: ${nm} ${eur(+it.price)} (${it.code})`, `${nm} myyty ja maksettu netissä.\n\nHinta: ${eur(+it.price)}\nKoodi: ${it.code}\nOstaja: ${it.name || ""} <${it.email}>${it.guest ? (it.acct ? " (ilman kirjautumista – lisätty asiakkaan olemassa olevalle tilille)" : " (ilman tiliä)") : ""}\nVoimassa: ${until} asti`),
    ]);
}
// Lahjaksi ostetut passit/liput: saajalle lahjaviesti, ostajalle vahvistus (tulostettavat passit), omistajalle ilmoitus
async function bufGiftMails(its: any[], test = false) {
  const f = its[0], n = its.length, from = String(f.gift_from || "Ystäväsi"), to = String(f.name || ""), toFirst = to.split(" ")[0] || "Hei";
  const link = test ? `${SITE}/passi.html?demo=1` : n > 1 && f.grp ? `${SITE}/passi.html?g=${f.grp}` : `${SITE}/passi.html?t=${f.view_token}`, until = fdt(f.expires_at), T = test ? "[TESTI] " : "";
  const cnt: Record<string, number> = {}; for (const x of its) cnt[bufName(x)] = (cnt[bufName(x)] || 0) + 1;
  const what = Object.entries(cnt).map(([k, v]) => `${v} × ${k}`).join(", "), tot = its.reduce((a, x) => a + +x.price, 0), codes = its.map((x) => x.code);
  const anyPass = its.some((x) => x.kind === "passi"), word = n > 1 ? (anyPass ? "passit" : "liput") : (anyPass ? "passi" : "lippu");
  const msg = f.gift_msg ? `<div style="border-left:3px solid #E3A51C;padding:6px 0 6px 14px;margin:0 0 16px;font:italic 16px/1.55 Georgia,serif;color:#2b241e">"${E.esc(f.gift_msg)}"<br><span style="font:13px Arial,sans-serif;color:#6b5f52">– ${E.esc(from)}</span></div>` : "";
  await Promise.allSettled([
    mail(f.email, `${T}${from} lähetti sinulle lahjan: ${what}`, `${toFirst}!\n\n${from} lähetti sinulle lahjaksi: ${what}.${f.gift_msg ? `\n\n"${f.gift_msg}"` : ""}\n\nKoodi${n > 1 ? "t" : ""}: ${codes.join(", ")}\nVoimassa ${until} asti. Näytä QR-koodi kassalla: ${link}\n\nTervetuloa syömään!\nMalakai Ravintola, Tampereentie 414, Lempäälä · 045 353 7000`, undefined,
      E.shell({ pre: `${from} lähetti sinulle lahjan: ${what}`, tag: "Lahja sinulle", title: `Sait lahjan, ${E.esc(toFirst)}!`,
        body: E.p(`<b>${E.esc(from)}</b> lähetti sinulle lahjaksi: <b>${E.esc(what)}</b> Malakai Ravintolaan Sääksjärvelle.`) + msg +
          E.big(n > 3 ? `${n} kpl` : codes.join("  "), n > 1 ? "Koodit" : bufName(f)) +
          E.infoBox([["Lahja", what], ["Voimassa", until + " asti"], ["Käy", anyPass ? "Pizzabuffet arkisin ma–pe buffetaikana" : "Pizzabuffet buffetaikana"], ["Osoite", "Tampereentie 414, Lempäälä"]]) +
          (f.acct ? E.p(`Sähköpostiosoitteellasi on Oma tili, joten lahja löytyy myös sieltä (Oma tili → Pizzabuffet).`) : "") +
          E.p(`Näytä QR-koodi kassalla – avaa se alla olevasta painikkeesta. Tervetuloa syömään!`),
        foot: E.btn(link, `Näytä ${word} ja QR-koodi`) })),
    f.buyer_email ? mail(f.buyer_email, `${T}Lahjasi on lähetetty: ${what} → ${to}`, `Kiitos!\n\nLahjasi (${what}, ${eur(tot)}) on lähetetty sähköpostiin ${f.email} (${to}).\n\nKoodi${n > 1 ? "t" : ""}: ${codes.join(", ")}\n\nHaluatko antaa lahjan myös paperisena? Tulosta ${word}: ${link}\n\nMalakai Ravintola · Y-tunnus 3305891-1`, undefined,
      E.shell({ pre: `Lahjasi on lähetetty: ${what}`, tag: "Lahja lähetetty", title: "Kiitos, lahja on matkalla!",
        body: E.p(`Lahjasi on lähetetty sähköpostiin <b>${E.esc(f.email)}</b> (${E.esc(to)}).`) +
          E.infoBox([["Lahja", what], ["Yhteensä", eur(tot)], ["Saaja", `${to} <${f.email}>`], ["Voimassa", until + " asti"]]) +
          E.p(`Haluatko antaa lahjan myös paperisena? Avaa ${word} alla olevasta painikkeesta ja tulosta.`),
        foot: E.btn(link, `Näytä ja tulosta ${word}`) })) : Promise.resolve(),
    test ? Promise.resolve() : mail(OWNER_EMAIL, `LAHJA MYYTY: ${what} ${eur(tot)}`, `${what} myyty lahjaksi ja maksettu netissä.\n\nYhteensä: ${eur(tot)}\nKoodit: ${codes.join(", ")}\nOstaja: ${from} <${f.buyer_email || ""}>\nSaaja: ${to} <${f.email}>${f.acct ? " (lisätty saajan Oma tilille)" : ""}\nVoimassa: ${until} asti`),
  ]);
}
const LP_PROMO = `<div style="margin:18px 0 0;padding:14px 16px;border:1.5px solid #E3A51C;border-radius:12px;background:#15110c;font:14px/1.5 Arial,Helvetica,sans-serif;color:#efe7da"><b style="color:#E3A51C;letter-spacing:1px">UUTUUS: LOUNASPASSI</b><br>Pizzabuffet arkisin edullisemmin: 5 buffetia 60 € tai 10 buffetia 120 €. Joka 8. buffet −30 %. <a href="${SITE}/tili.html#buffet" style="color:#E3A51C;font-weight:bold">Osta netistä →</a></div>`;
async function bufRemind(test = false) {
  const now = Date.now(), lo = new Date(now + 864e5).toISOString(), hi = new Date(now + 14 * 864e5).toISOString();
  const { data } = test ? { data: [{ id: null, kind: "passi", variant: "10", email: OWNER_EMAIL, name: "Zahra", code: "P9X1D4M", uses_left: 4, uses_total: 10, expires_at: new Date(now + 13 * 864e5).toISOString() }] }
    : await db.from("buffet_items").select("id,kind,variant,email,name,code,uses_left,uses_total,expires_at,view_token").eq("status", "aktiivinen").eq("kind", "passi").gt("uses_left", 0).is("reminded_at", null).gt("expires_at", lo).lt("expires_at", hi).limit(50);
  let n = 0;
  for (const it of data ?? []) {
    const fn = String(it.name || "").split(" ")[0] || "Hei", until = fdt(it.expires_at), nm = bufName(it), left = it.uses_left;
    const r = await mail(it.email, `${test ? "[TESTI] " : ""}Lounaspassissasi on vielä ${left} lounasta – voimassa ${until} asti`,
      `${fn}!\n\nMuistutus: ${nm} (koodi ${it.code}) on voimassa ${until} asti, ja siinä on vielä ${left} lounasta jäljellä.\n\nPassi käy arkisin ma–pe buffetaikana. Näytä QR-koodi kassalla: Oma tili → Pizzabuffet.\n\n${SITE}/tili.html#buffet\n\nTervetuloa syömään!\nMalakai Ravintola, Tampereentie 414, Lempäälä`, undefined,
      E.shell({ pre: `Lounaspassissasi on vielä ${left} lounasta – voimassa ${until} asti.`, tag: "Muistutus", title: `${E.esc(fn)}, lounaat odottavat!`,
        body: E.p(`Lounaspassissasi on vielä <b>${left} lounasta</b> jäljellä. Passi on voimassa <b>${until}</b> asti, joten käy syömässä ennen sitä.`) + E.big(`${left} / ${it.uses_total}`, "lounasta jäljellä") +
          E.infoBox([["Passi", nm], ["Koodi", it.code], ["Voimassa", until + " asti"], ["Käy", "Arkisin ma–pe buffetaikana"]]) +
          E.p("Näytä QR-koodi kassalla: <b>Oma tili → Pizzabuffet</b>. Jokaisesta buffetista saat leiman – joka 8. buffet on −30 %."),
        foot: E.btn(it.view_token ? `${SITE}/passi.html?t=${it.view_token}` : `${SITE}/tili.html#buffet`, "Näytä passi") })).then((x) => !!x).catch(() => false);
    if (r && it.id) { await db.from("buffet_items").update({ reminded_at: new Date().toISOString() }).eq("id", it.id); n++; }
  }
  return n;
}
async function bufState(em: string) {
  const { data: pend } = await db.from("buffet_items").select("id,stripe_session").eq("status", "maksu").ilike("email", em.replace(/[%_]/g, "")).gte("created_at", new Date(Date.now() - 45 * 60e3).toISOString());
  for (const r of pend ?? []) if (r.stripe_session && SK()) { const ses = await stripe("checkout/sessions/" + r.stripe_session).catch(() => null); if (ses?.payment_status === "paid") await markBufGroup(r.id, ses.payment_intent); }
  const { data } = await db.rpc("buffet_state", { p_email: em });
  return data || { stamps: 0, avail: 0, items: [] };
}
async function bufBuy(b: any) {
  const u = await authUser(b.at), guest = !u;
  if (guest && b.at && !b.email) return j({ error: "Kirjautuminen on vanhentunut. Kirjaudu Oma tiliin uudelleen." }, 401);
  if (guest && b.website) return j({ error: "Virhe" }, 400);
  const gem = s(b.email, 120).toLowerCase(), gname = s(b.name, 80);
  if (guest && (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(gem) || gname.length < 2)) return j({ error: "Kirjoita nimesi ja toimiva sähköpostiosoite." }, 400);
  const em = guest ? gem : String(u.email).toLowerCase(), S = await site();
  if (!S.buffetPass?.on && em !== OWNER_EMAIL) return j({ error: "Ei vielä käytössä." }, 400);
  const PM = payMode(); if (!PM) return j({ error: "Maksu ei ole juuri nyt käytössä. Soita 045 353 7000." }, 400);
  let gift: any = null;
  if (b.gift && typeof b.gift === "object") {
    const ge = s(b.gift.email, 120).toLowerCase(), gn = s(b.gift.name, 80);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(ge) || gn.length < 2) return j({ error: "Kirjoita lahjan saajan nimi ja toimiva sähköpostiosoite." }, 400);
    gift = { email: ge, name: gn, msg: s(b.gift.msg, 300) || null };
  }
  if (Array.isArray(b.items)) return await bufBuyCart(b.items, em, guest ? gname : (s((u.user_metadata || {}).name, 80) || gname || null), S, guest, gift);
  const P = await bufPrices(S), kind = b.kind === "passi" ? "passi" : "lippu";
  let variant = "", price = 0, uses = 1, reward = false;
  if (kind === "passi") { variant = String(b.v) === "5" ? "5" : "10"; price = variant === "5" ? P.p5 : P.p10; uses = variant === "5" ? P.n5 : P.n10; }
  else {
    variant = b.v === "vkl" ? "vkl" : "arki"; price = variant === "vkl" ? P.vkl : P.arki;
    const st: any = guest ? { avail: 0 } : await bufState(em);
    const { count } = await db.from("buffet_items").select("id", { count: "exact", head: true }).eq("status", "maksu").eq("reward", true).ilike("email", em.replace(/[%_]/g, ""));
    if ((+st.avail || 0) - (count ?? 0) > 0) { reward = true; price = Math.round(price * (1 - BUF.reward) * 100) / 100; }
  }
  const q = guest && !reward ? Math.min(Math.max(Math.floor(+b.q || 1), 1), 30) : 1;
  const md: any = (u && u.user_metadata) || {};
  const grp = q > 1 ? Array.from(crypto.getRandomValues(new Uint8Array(32)), (x) => x.toString(16).padStart(2, "0")).join("") : null;
  const row: any = { kind, variant, email: em, name: guest ? gname : (s(md.name, 80) || null), price, uses_total: uses, uses_left: uses, reward, guest, grp };
  const { data: insAll, error } = await db.from("buffet_items").insert(Array.from({ length: q }, () => ({ ...row }))).select("id,view_token");
  if (error) throw error;
  const ins = insAll![0];
  const nm = bufName(row), ret = grp ? `${SITE}/passi.html?g=${grp}&maksu=` : guest ? `${SITE}/passi.html?t=${ins.view_token}&maksu=` : `${SITE}/tili.html?buf=${ins.id}&maksu=`;
  try {
    const ses = await stripe("checkout/sessions", { mode: "payment", locale: "fi", customer_email: em, client_reference_id: ins.id,
      "line_items[0][quantity]": String(q), "line_items[0][price_data][currency]": "eur", "line_items[0][price_data][unit_amount]": String(Math.round(price * 100)),
      "line_items[0][price_data][product_data][name]": `Malakai Ravintola – ${nm}`,
      "line_items[0][price_data][product_data][description]": kind === "passi" ? `${uses} × arkibuffet ma–pe, voimassa ${BUF.pass[variant].months} kk. Näytä QR kassalla (linkki sähköpostissa).` : `Voimassa ${BUF.ticketDays} päivää. Näytä QR kassalla (linkki sähköpostissa).`,
      "metadata[kind]": "buffet", "metadata[buf_id]": ins.id, "payment_intent_data[metadata][kind]": "buffet", "payment_intent_data[metadata][buf_id]": ins.id, "payment_intent_data[description]": `Malakai ${q > 1 ? q + " × " : ""}${nm}`,
      expires_at: String(Math.floor(Date.now() / 1000) + 31 * 60), success_url: ret + (guest ? "ok" : "ok#buffet"), cancel_url: ret + (guest ? "peruttu" : "peruttu#buffet") }, "buf-" + ins.id);
    await db.from("buffet_items").update({ stripe_session: ses.id }).eq("id", ins.id);
    return j({ ok: true, pay_url: ses.url });
  } catch (_e) { await dropBuf(ins.id); return j({ error: "Maksun avaaminen epäonnistui. Yritä hetken päästä uudelleen." }, 502); }
}
// Ilman tiliä: useita eri tuotteita kerralla (esim. 2 × lounaspassi 5 + 3 × arkibuffet), yksi maksu
async function bufBuyCart(items: any[], em: string, name: string | null, S: any, guest = true, gift: any = null) {
  const P = await bufPrices(S), rows: any[] = [], lines: any[] = [];
  for (const x of items.slice(0, 4)) {
    const q = Math.min(Math.max(Math.floor(+x?.q || 0), 0), 30); if (!q) continue;
    const kind = x.kind === "passi" ? "passi" : "lippu";
    const variant = kind === "passi" ? (String(x.v) === "5" ? "5" : "10") : (x.v === "vkl" ? "vkl" : "arki");
    if (lines.some((l) => l.kind === kind && l.variant === variant)) continue;
    const price = kind === "passi" ? (variant === "5" ? P.p5 : P.p10) : (variant === "vkl" ? P.vkl : P.arki);
    const uses = kind === "passi" ? (variant === "5" ? P.n5 : P.n10) : 1;
    lines.push({ kind, variant, q, price, uses });
    for (let i = 0; i < q; i++) rows.push(gift ? { kind, variant, email: gift.email, name: gift.name, price, uses_total: uses, uses_left: uses, reward: false, guest, acct: false, gift: true, buyer_email: em, gift_from: name || em, gift_msg: gift.msg }
      : { kind, variant, email: em, name, price, uses_total: uses, uses_left: uses, reward: false, guest, acct: !guest });
  }
  if (!rows.length) return j({ error: "Valitse vähintään yksi passi tai lippu." }, 400);
  if (rows.length > 30) return j({ error: "Enintään 30 kpl kerralla. Isommat tilaukset: soita 045 353 7000." }, 400);
  const grp = rows.length > 1 ? Array.from(crypto.getRandomValues(new Uint8Array(32)), (x) => x.toString(16).padStart(2, "0")).join("") : null;
  rows.forEach((r) => (r.grp = grp));
  const { data: insAll, error } = await db.from("buffet_items").insert(rows).select("id,view_token");
  if (error) throw error;
  const ins = insAll![0], ret = grp ? `${SITE}/passi.html?g=${grp}&maksu=` : `${SITE}/passi.html?t=${ins.view_token}&maksu=`;
  const body: any = { mode: "payment", locale: "fi", customer_email: em, client_reference_id: ins.id,
    "metadata[kind]": "buffet", "metadata[buf_id]": ins.id, "payment_intent_data[metadata][kind]": "buffet", "payment_intent_data[metadata][buf_id]": ins.id,
    "payment_intent_data[description]": `Malakai ${lines.map((l) => `${l.q} × ${bufName(l)}`).join(", ")}`.slice(0, 900),
    expires_at: String(Math.floor(Date.now() / 1000) + 31 * 60), success_url: ret + "ok", cancel_url: ret + "peruttu" };
  lines.forEach((l, i) => {
    body[`line_items[${i}][quantity]`] = String(l.q); body[`line_items[${i}][price_data][currency]`] = "eur";
    body[`line_items[${i}][price_data][unit_amount]`] = String(Math.round(l.price * 100));
    body[`line_items[${i}][price_data][product_data][name]`] = `Malakai Ravintola – ${bufName(l)}`;
    body[`line_items[${i}][price_data][product_data][description]`] = l.kind === "passi" ? `${l.uses} × arkibuffet ma–pe, voimassa ${BUF.pass[l.variant].months} kk. Jokaisella oma QR-koodi.` : `${l.variant === "vkl" ? "Kaikkina päivinä" : "Arkisin ma–pe"}, voimassa ${BUF.ticketDays} päivää. Jokaisella oma QR-koodi.`;
  });
  try {
    const ses = await stripe("checkout/sessions", body, "buf-" + ins.id);
    await db.from("buffet_items").update({ stripe_session: ses.id }).eq("id", ins.id);
    return j({ ok: true, pay_url: ses.url });
  } catch (_e) { await dropBuf(ins.id); return j({ error: "Maksun avaaminen epäonnistui. Yritä hetken päästä uudelleen." }, 502); }
}
const s = (x: unknown, n = 200) => String(x ?? "").trim().slice(0, n);
const today = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Helsinki" }).format(new Date());
// Kävijälaskuri: ei evästeitä, IP-osoitetta ei tallenneta (vain päivittäin vaihtuva tiiviste)
const SALT = Deno.env.get("VISIT_SALT") ?? "malakai-kavijat";
async function hash(x: string) {
  const b = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(x));
  return Array.from(new Uint8Array(b)).slice(0, 12).map((v) => v.toString(16).padStart(2, "0")).join("");
}
function source(ref: string) {
  if (!ref) return "suora";
  let h = ""; try { h = new URL(ref).hostname.replace(/^www\./, ""); } catch { return "suora"; }
  if (/malakairavintola\.fi$|github\.io$|stripe\.com$/.test(h)) return "sivusto";
  if (/google\./.test(h)) return "Google";
  if (/instagram\./.test(h)) return "Instagram";
  if (/facebook\.|fb\.|messenger\./.test(h)) return "Facebook";
  if (/tiktok\./.test(h)) return "TikTok";
  if (/bing\.|duckduckgo\.|yahoo\.|ecosia\./.test(h)) return "Muu hakukone";
  return h.slice(0, 60);
}

// ---------- Nettitilaukset
const OMA: Record<string, number[]> = { n: [11.5, 12.5, 13.5, 13.9], p: [22, 24, 24, 24] };
const MEAL = 4.9, XT: Record<string, number> = { n: 1.5, p: 3 };
const VAT = 13.5; // ruoka ja alkoholittomat juomat, ravintola- ja ateriapalvelut 1.1.2026 alkaen
const vat = (t: number) => Math.round(t * VAT / (100 + VAT) * 100) / 100;
const eur = (n: number) => n.toFixed(2).replace(".", ",") + " €";
let MC: { t: number; d: any } | null = null;
async function site() {
  if (MC && Date.now() - MC.t < 120000) return MC.d;
  const r = await fetch(SITE + "/data.js?t=" + Date.now());
  const m = (await r.text()).match(/\/\*BEGIN\*\/([\s\S]*)\/\*END\*\//);
  if (!m) throw new Error("data.js");
  MC = { t: Date.now(), d: JSON.parse(m[1]) };
  return MC.d;
}
const hel = () => {
  const p = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Helsinki", weekday: "short", hour: "2-digit", minute: "2-digit", hour12: false }).formatToParts(new Date());
  const g = (t: string) => p.find((x) => x.type === t)!.value;
  const k = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"].indexOf(g("weekday").toLowerCase());
  return { day: ["su", "ma", "ti", "ke", "to", "pe", "la"][k], min: (+g("hour") % 24) * 60 + +g("minute") };
};
const hm = (t: string) => { const [a, b] = String(t || "").split(":"); return +a * 60 + (+b || 0); };
const DEL_CUT = 30; // kotiinkuljetus päättyy 30 min ennen sulkemista
const cutOf = (v: any, d: number) => { const n = Number(v); return Number.isFinite(n) && n >= 0 && n <= 180 ? Math.round(n) : d; };
const ORDER_CUT = 30; // nettitilaus (myös nouto) sulkeutuu 30 min ennen ravintolan sulkemista
const clock = (m: number) => String(Math.floor(m / 60)).padStart(2, "0") + ":" + String(m % 60).padStart(2, "0");
// ---------- Tilaajan tarkistus: oikea sähköposti + puhelin, vahvistuskoodi, estolista
const DISPOSABLE = ["mailinator.com", "guerrillamail.com", "10minutemail.com", "tempmail.com", "temp-mail.org", "yopmail.com", "trashmail.com", "sharklasers.com", "getnada.com", "dispostable.com", "maildrop.cc", "fakeinbox.com", "throwawaymail.com", "emailondeck.com", "mintemail.com", "tempmailo.com", "moakt.com", "mohmal.com", "tempail.com", "burnermail.io", "spamgourmet.com", "mailnesia.com", "inboxkitten.com"];
const phoneOk = (p: string) => /^\+358\d{7,10}$/.test(p) || /^\+(?!358)\d{8,15}$/.test(p);
async function emailOk(e: string) {
  const m = e.match(/^[^\s@]+@([^\s@]+\.[a-z]{2,})$/i);
  if (!m) return "Tarkista sähköpostiosoite";
  const d = m[1].toLowerCase();
  if (DISPOSABLE.some((x) => d === x || d.endsWith("." + x))) return "Käytä omaa sähköpostiosoitettasi – kertakäyttöiset osoitteet eivät käy.";
  try { const mx = await Deno.resolveDns(d, "MX"); if (!mx.length) return "Sähköpostiosoitteen verkkotunnusta ei löydy – tarkista osoite."; }
  catch (err) { if (/NotFound|NXDomain|no record|not found/i.test(String((err as Error)?.name) + " " + String(err))) return "Sähköpostiosoitteen verkkotunnusta ei löydy – tarkista osoite."; }
  return "";
}
const isBlocked = (c: any, e: string, p: string) => (c.blocked?.e || []).includes(e) || (c.blocked?.p || []).includes(p);
const rnd = (n: number) => Array.from(crypto.getRandomValues(new Uint8Array(n)), (b) => b.toString(16).padStart(2, "0")).join("");
const code6 = () => String(100000 + (crypto.getRandomValues(new Uint32Array(1))[0] % 900000));
async function sendCode(email: string, phone: string) {
  const c = await cfg();
  if (isBlocked(c, email, phone)) return { error: "Nettitilausta ei voi tehdä näillä tiedoilla. Soita 045 353 7000.", st: 403 };
  const bad = await emailOk(email); if (bad) return { error: bad, st: 400 };
  if (!phoneOk(phone)) return { error: "Tarkista puhelinnumero (esim. 040 123 4567).", st: 400 };
  const { data: r } = await db.from("verify_codes").select("*").eq("email", email).maybeSingle();
  const inWin = r && Date.now() - new Date(r.window_start).getTime() < 3600e3;
  if (inWin && r.sends >= 5) return { error: "Liian monta koodipyyntöä. Odota hetki tai soita 045 353 7000.", st: 429 };
  const code = code6();
  await db.from("verify_codes").upsert({ email, code, expires: new Date(Date.now() + 15 * 60e3).toISOString(), tries: 0, sends: inWin ? r.sends + 1 : 1, window_start: inWin ? r.window_start : new Date().toISOString() });
  await mail(email, `Vahvistuskoodisi: ${code} – Malakai Ravintola`, `Vahvistuskoodisi on ${code}\n\nKirjoita koodi tilaussivulle vahvistaaksesi sähköpostiosoitteesi. Koodi on voimassa 15 minuuttia.\n\nJos et tilannut Malakaista, voit jättää tämän viestin huomiotta.\n\nMalakai Ravintola, 045 353 7000`, undefined,
    E.shell({ pre: `Vahvistuskoodi ${code}`, tag: "Vahvista tilaus", title: "Vahvistuskoodisi", body: E.big(code, "Koodi") + E.p("Kirjoita koodi tilaussivulle. Koodi on voimassa 15 minuuttia. Vahvistus tehdään vain kerran – seuraavat tilaukset tältä laitteelta menevät suoraan läpi.") + E.p("Jos et tilannut Malakaista, voit jättää tämän viestin huomiotta.") }));
  return { ok: true };
}
async function cfg() { const { data } = await db.from("settings").select("value").eq("key", "orders").maybeSingle(); return data?.value ?? { on: false }; }
function needsSauce(cat: any, it: any[]) { return /Med tai Hot/i.test((cat.note || "") + " " + (it[1] || "")); }
const LIHA: Record<string, number> = { Tuplaliha: 5, Triplaliha: 10 };
const POT: Record<string, number> = { "Ranskalaiset": 0, "Ristikkoperunat": 1, "Kierreperunat": 1, "Crispers-ranskanperunat": 1 }, DIP = 1.5;
const dipList = (S: any) => String((S.menu?.["Dipit ja juomat"]?.items || []).find((i: any[]) => i[0] === "Dippi")?.[1] || "").split(",").map((v: string) => v.trim()).filter(Boolean);
const WN = (it: any[]) => { const m = /^Hot Wings (\d+) kpl/i.exec(String(it?.[0] || "")); return m ? +m[1] : 0; };
const freeDips = (it: any[]) => { const w = WN(it); return !w ? 1 : w <= 16 ? 1 : w <= 25 ? 2 : 3; };
const dipTxt = (cat: any, it: any[]) => /\bdip/i.test((cat.note || "") + " " + (it[1] || ""));
const hasDip = (S: any, cat: any, it: any[]) => it[0] !== "Dippi" && dipList(S).length > 0 && (WN(it) > 0 || cat === S.menu?.Lisukkeet || dipTxt(cat, it));
function priceLine(S: any, day: string, x: any, out: string[] = []) {
  const q = Math.min(Math.max(Math.round(+x.q || 1), 1), 20), n = s(x.n, 80), c = s(x.c, 40);
  if (out.includes((c === "Päivän pizza" ? "Pizza" : c) + "|" + n)) throw new Error(`${n} on valitettavasti loppu. Poista se ostoskorista.`);
  const ALL = String(S.menu?.Pizza?.note || "").split("Täytteet:")[1]?.split(",").map((t: string) => t.trim().replace(/\.$/, "")) ?? [];
  const pick = (v: unknown) => [...new Set((Array.isArray(v) ? v : []).map((t: unknown) => s(t, 40)))].filter((t) => ALL.includes(t as string)).slice(0, 30) as string[];
  const ex = pick(x.x);
  const SPICE = ["Tuore valkosipuli", "Oregano"], sp = [...new Set((Array.isArray(x.sp) ? x.sp : []).map((v: unknown) => s(v, 30)))].filter((v) => SPICE.includes(v as string)) as string[];
  if (c === "Päivän pizza") {
    if (!S.daily?.[day]?.name || S.daily[day].name !== n) throw new Error("Päivän pizza on vaihtunut. Päivitä sivu.");
    return { c, n, q, unit: Math.round((+S.dailyPrice + ex.length * XT.n + (x.gf ? GF : 0)) * 100) / 100, opt: ["Päivän pizza", x.gf ? "Gluteeniton pohja" : "", sp.length ? "Mausteet: " + sp.join(", ") : "", ex.length ? "Lisätäytteet: " + ex.join(", ") : ""].filter(Boolean).join(" · "), m: s(x.m, 120) };
  }
  if (c === "Paketti") {
    const pk = (S.packs || []).find((p: any) => p.on && p.name === n && (!p.from || p.from <= today()) && (!p.until || p.until >= today()));
    if (!pk || !(+pk.price > 0)) throw new Error("Paketti ei ole enää saatavilla. Poista se ostoskorista.");
    const P = (S.menu?.Pizza?.items || []).filter((i: any[]) => +i[2] > 0 && i[0] !== "Oma valinta").map((i: any[]) => i[0]);
    const desc = (nm: string) => String(((S.menu?.["Dipit ja juomat"]?.items || []).find((i: any[]) => i[0] === nm) || [])[1] || "").split(",").map((v: string) => v.trim()).filter(Boolean);
    const DRS = desc(pk.drink || "Juoma 0,5 l"), DPS = desc("Dippi");
    const arr = (v: unknown) => (Array.isArray(v) ? v : []).map((y: unknown) => s(y, 80));
    const t = arr(x.t), pd = arr(x.pd), pp = arr(x.pp), np = +pk.pizzas || 0, nd = DRS.length ? +pk.drinks || 0 : 0, nk = DPS.length ? +pk.dips || 0 : 0;
    if (t.length !== np || t.some((v: string) => !P.includes(v))) throw new Error(`Valitse pakettiin ${np} pizzaa`);
    const ot = pk.oma ? pick(x.ot) : [];
    if (pk.oma && !ot.length) throw new Error("Valitse pakettiin vähintään 1 täyte");
    const so = pk.sauce ? s(x.o, 10) : "";
    if (pk.sauce && !["Med", "Hot"].includes(so)) throw new Error("Valitse kastike (Med tai Hot)");
    const hot = !!(pk.hot && x.hot);
    if (pd.length !== nd || pd.some((v: string) => !DRS.includes(v))) throw new Error(`Valitse pakettiin ${nd} juomaa`);
    if (pp.length !== nk || pp.some((v: string) => !DPS.includes(v))) throw new Error(`Valitse pakettiin ${nk} dippiä`);
    const tx = t.map((_: string, i: number) => pick(Array.isArray(x.tx) ? x.tx[i] : []));
    const nx = tx.reduce((a: number, l: string[]) => a + l.length, 0);
    const ox = pk.oma ? Math.max(0, ot.length - (+pk.oma || 0)) : 0;
    return { c, n, q, unit: Math.round((+pk.price + (nx + ox) * XT.n) * 100) / 100, opt: [np ? "Pizzat: " + t.map((p: string, i: number) => p + (tx[i].length ? " (+ " + tx[i].join(", ") + ")" : "")).join(", ") : "", pk.item ? String(pk.item) : "", pk.oma ? "Oma pizza: " + ot.join(", ") : "", so ? "Kastike: " + so : "", hot ? "Tulinen" : "", nd ? "Juomat 0,5 l: " + pd.join(", ") : "", nk ? "Dipit: " + pp.join(", ") : "", pk.pickup ? "vain nouto" : ""].filter(Boolean).join(" · "), m: s(x.m, 120) };
  }
  if (c === "Tarjous") {
    const t0 = today(), of = (S.offers || []).find((o: any) => o.on && o.title === n && (!o.from || o.from <= t0) && (!o.until || o.until >= t0));
    if (!of) throw new Error("Tarjous ei ole enää voimassa. Poista se ostoskorista.");
    const mm = String(of.title + " " + (of.text || "")).match(/(\d+)\s*pizza/i), k = mm ? Math.min(+mm[1], 6) : 0;
    const P = (S.menu?.Pizza?.items || []).filter((i: any[]) => +i[2] > 0 && i[0] !== "Oma valinta").map((i: any[]) => i[0]);
    const t = (Array.isArray(x.t) ? x.t : []).map((v: unknown) => s(v, 80));
    if (t.length !== k || t.some((v: string) => !P.includes(v))) throw new Error(`Valitse tarjoukseen ${k} pizzaa`);
    const pr = +String(of.price).replace(/[^\d,.]/g, "").replace(",", ".");
    if (!(pr > 0)) throw new Error("Tarjousta ei voi tilata netissä");
    const tx = t.map((_: string, i: number) => pick(Array.isArray(x.tx) ? x.tx[i] : []));
    const nx = tx.reduce((a: number, l: string[]) => a + l.length, 0);
    return { c, n, q, unit: Math.round((pr + nx * XT.n) * 100) / 100, opt: ["Pizzat: " + t.map((p: string, i: number) => p + (tx[i].length ? " (+ " + tx[i].join(", ") + ")" : "")).join(", "), /juoma/i.test(of.text || "") ? "1,5 l juoma" : "", "vain nouto"].filter(Boolean).join(" · "), m: s(x.m, 120), until: of.until || "" };
  }
  const cat = S.menu?.[c], it = cat?.items?.find((i: any[]) => i[0] === n);
  if (!it) throw new Error(`Tuotetta ${n} ei löydy. Päivitä sivu.`);
  const sz = x.s === "p" ? "p" : "n", opt: string[] = [];
  let unit: number;
  if (c === "Pizza" && n === "Oma valinta") {
    const t = pick(x.t);
    if (t.length < 1) throw new Error("Valitse omaan pizzaan vähintään 1 täyte");
    unit = t.length <= 4 ? OMA[sz][t.length - 1] : OMA[sz][3] + (t.length - 4) * XT[sz]; opt.push(sz === "p" ? "Perhe" : "Normaali", t.join(", "));
  } else {
    const has2 = +it[3] > 0;
    unit = has2 && sz === "p" ? +it[3] : +it[2];
    if (has2) opt.push(sz === "p" ? "Perhe" : "Normaali");
    if (c === "Pizza" && ex.length) { unit += ex.length * XT[has2 ? sz : "n"]; opt.push("Lisätäytteet: " + ex.join(", ")); }
  }
  if (c === "Pizza" && x.gf && sz === "n") { unit += GF; opt.push("Gluteeniton pohja"); }
  if (!(unit > 0)) throw new Error(`Tuotetta ${n} ei voi tilata netissä`);
  if (c === "Pizza" && sp.length) opt.push("Mausteet: " + sp.join(", "));
  if (c === "Kana") opt.push(x.hot ? "Tulinen" : "Mieto");
  if (n === "Dippi") { const l = String(it[1]).split(",").map((v: string) => v.trim()); if (!l.includes(s(x.o, 40))) throw new Error("Valitse dipin maku"); opt.push(s(x.o, 40)); }
  else if (c === "Kebab") opt.push("Tomaattikastike " + (s(x.o, 5) === "Hot" ? "tulinen" : "mieto"));
  else if (needsSauce(cat, it)) { const ok = ["Med", "Hot"]; if (!ok.includes(s(x.o, 5))) throw new Error(`Valitse kastike: ${n}`); opt.push("Kastike " + s(x.o, 5)); }
  if (c === "Dipit ja juomat" && /^Juoma/i.test(n) && String(it[1] || "").trim()) { const L = String(it[1]).split(",").map((v: string) => v.trim()), dr = s(x.dr, 40); if (!L.includes(dr)) throw new Error(`Valitse juoma: ${n}`); opt.push(dr); }
  if (c === "Kebab" && x.l) { const l = s(x.l, 12); if (!(l in LIHA)) throw new Error(`Tarkista lihavalinta: ${n}`); unit += LIHA[l]; opt.push(l); }
  if (n === "Kanakori" || c === "Sticky Fingers") { const pt = s(x.pt, 30) || "Ranskalaiset"; if (!(pt in POT)) throw new Error(`Tarkista perunat: ${n}`); unit += POT[pt]; opt.push("Perunat: " + pt); }
  if (hasDip(S, cat, it)) { const L = dipList(S), d = [...new Set((Array.isArray(x.d) ? x.d : []).map((v: unknown) => s(v, 40)))].filter((v) => L.includes(v as string)).slice(0, 8) as string[];
    if (!d.length && !WN(it) && dipTxt(cat, it)) throw new Error(`Valitse dippi: ${n}`); unit += Math.max(0, d.length - freeDips(it)) * DIP; if (d.length) opt.push("Dipit: " + d.join(", ")); }
  if (c === "Burgerit" && x.meal) { unit += MEAL; opt.push("Ateria: ranskalaiset + 0,33 l juoma"); }
  return { c, n, q, unit: Math.round(unit * 100) / 100, opt: opt.join(" · "), m: s(x.m, 120) };
}
const WDF = ["sunnuntaina", "maanantaina", "tiistaina", "keskiviikkona", "torstaina", "perjantaina", "lauantaina"];
const whenTxt = (w: string) => { if (w === "heti") return "mahdollisimman pian"; const m = w.match(/^(\d{4})-(\d{2})-(\d{2}) (.+)$/);
  if (!m) return "tänään klo " + w.replace(":", "."); const d = new Date(`${m[1]}-${m[2]}-${m[3]}T12:00:00Z`); return `${WDF[d.getUTCDay()]} ${+m[3]}.${+m[2]}. klo ${m[4].replace(":", ".")} (ennakkotilaus)`; };
const lines = (items: any[]) => items.map((i) => `${i.q} × ${i.n}${i.opt ? " (" + i.opt + ")" : ""}  ${eur(i.unit * i.q)}${i.m ? "\n    Lisätoive: " + i.m : ""}`).join("\n");
// Ensitilauksen alennus vain kerran: sama sähköposti (myös aliakset kuten nimi+1@ ja gmailin pisteet),
// sama puhelinnumero, sama kotiinkuljetusosoite tai sama laite = ei enää ensitilaus.
async function orderCount(email: string, phone: string, x: { a?: string; apt?: string; z?: string; dv?: string } = {}) {
  const e = email.toLowerCase().trim(), p = norm(phone);
  if (!e && p.length < 8) return -1;
  const { data, error } = await db.rpc("prior_orders", { e, p, a: x.a || "", apt: x.apt || "", z: x.z || "", dv: x.dv || "" });
  if (error) {
    console.error("prior_orders", error.message);
    const { count } = await db.from("orders").select("id", { count: "exact", head: true }).not("status", "in", "(peruttu,maksu)").or(`email.eq."${e.replace(/"/g, "")}",phone.eq."${p.replace(/"/g, "")}"`);
    return count ?? 0;
  }
  return +data || 0;
}
const devId = (v: unknown) => { const d = s(v, 64); return /^[a-z0-9]{16,64}$/i.test(d) ? d : ""; };
// Leimakortti korvattu bonusjärjestelmällä (1 € = 1 piste)
const loyOf = (_c: any) => ({ every: 0, pct: 0 });
const BONUS = { rate: 1, round: 300, tiers: [{ p: 50, e: 1 }, { p: 90, e: 2 }, { p: 120, e: 3 }, { p: 150, e: 5 }, { p: 200, e: 7 }, { p: 250, e: 9 }, { p: 300, e: 12 }], minMul: 2 };
const GF = 2; // gluteeniton pizzapohja, vain normaalikoko
const OFFER_C = ["Päivän pizza", "Paketti", "Tarjous"];
// Tammikuun etu: −10 % normaalihintaisista ruuista nettitilauksissa (ei päivän pizzaa, paketteja, tarjouksia, dippejä, juomia eikä lisukkeita).
// Ei yhdisty uuden asiakkaan alennukseen: isompi etu voittaa.
const PROMO = { pct: 10, from: "2027-01-02", to: "2027-01-31", note: "Tammikuun etu", skip: ["Dipit ja juomat", "Lisukkeet"] };
const promoNow = () => { const d = today(); return d >= PROMO.from && d <= PROMO.to ? PROMO : null; };
function discountFor(n: number, firstPct: number, L: { every: number; pct: number }) {
  if (n < 0) return { pct: 0, note: null as string | null, loy: false };
  if (n === 0 && firstPct > 0) return { pct: firstPct, note: `Ensitilaus -${firstPct} %`, loy: false };
  if (n > 0 && L.every > 0 && L.pct > 0 && (n + 1) % L.every === 0) return { pct: L.pct, note: `Kanta-asiakasetu ${n + 1}. tilaus -${L.pct} %`, loy: true };
  return { pct: 0, note: null, loy: false };
}
// Kaverikutsu: kaveri saa ensimmäisestä tilauksesta −5 €, kutsuja 5 € kupongin kun tilaus on luovutettu (tietokannan trigger)
const REF_EUR = 5, REF_MIN = 10;
const r2 = (n: number) => Math.round(n * 100) / 100;
// Onko asiakkaalla vähintään yksi noudettu / toimitettu tilaus
async function hasDone(email: string) {
  const em = String(email || "").toLowerCase().trim(); if (!em) return false;
  const { count } = await db.from("orders").select("id", { count: "exact", head: true }).eq("status", "luovutettu").ilike("email", em.replace(/[%_]/g, ""));
  return (count ?? 0) > 0;
}
async function refOwner(code: string, email: string, phone: string) {
  const c0 = String(code || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
  if (c0.length < 4) return null;
  const { data: c } = await db.from("customers").select("email,name,phone,ref_code").eq("ref_code", c0).maybeSingle();
  if (!c) return null;
  if (email && String(c.email).toLowerCase() === email.toLowerCase()) return null;
  if (!(await hasDone(String(c.email)))) return null; // kutsua voi vasta, kun on itse tilannut kerran
  if (phone && c.phone && norm(String(c.phone)) === norm(phone)) return null;
  return { code: c0, name: String(c.name || "").split(" ")[0] || "Kaverisi" };
}
// ---------- Tallennetut kortit (kortin tiedot säilyvät Stripessä, täällä vain Stripe-asiakkaan tunnus)
async function stripeCust(email: string, create: boolean): Promise<string | null> {
  const { data } = await db.from("stripe_customers").select("customer_id").eq("email", email).maybeSingle();
  if (data?.customer_id) return data.customer_id;
  if (!create || !SK()) return null;
  const c = await stripe("customers", { email, "metadata[site]": "malakairavintola.fi" }, "cus-" + email);
  const { error } = await db.from("stripe_customers").insert({ email, customer_id: c.id });
  if (error) { const { data: d2 } = await db.from("stripe_customers").select("customer_id").eq("email", email).maybeSingle(); return d2?.customer_id ?? c.id; }
  return c.id;
}
async function authUser(at: unknown) {
  if (!at) return null;
  const { data: u } = await db.auth.getUser(s(at, 4000));
  return u?.user?.email ? u.user : null;
}
async function couponMails() {
  const { data } = await db.from("bonus_coupons").select("id,email,eur,kind,note,expires_at,created_at,tier").in("kind", ["kaveri", "juoma", "palaa"]).is("mailed_at", null).gte("created_at", new Date(Date.now() - 3 * 864e5).toISOString()).limit(30);
  let n = 0;
  for (const k of data ?? []) {
    await db.from("bonus_coupons").update({ mailed_at: new Date().toISOString() }).eq("id", k.id);
    const { data: c } = await db.from("customers").select("name").eq("email", k.email).maybeSingle();
    const fn = String(c?.name || "").split(" ")[0] || "Hei";
    const foot = `<p style="margin:0;font:12px Arial,Helvetica,sans-serif;color:#9C968E">Kupongit näet omalla tililläsi: ${SITE}/tili.html</p>`;
    try {
      if (k.kind === "kaveri") {
        const who = String(k.note || "").replace(/^Kaverikutsu:\s*/, "") || "Kaverisi";
        await mail(k.email, `${who} tilasi kutsullasi – sait 5 € kupongin! 🎉`,
          `Hei ${fn}!\n\n${who} teki ensimmäisen tilauksensa Malakaista sinun kutsullasi. Kiitos suosittelusta!\n\nOmalle tilillesi on lisätty −5 € kuponki. Käytä se seuraavassa nettitilauksessa (vähintään 10 €): kirjaudu omalle tilille ja valitse kuponki ostoskorissa.\n\nTilaa: ${SITE}/tilaa.html\n\nKutsu lisää kavereita, niin saat jokaisesta uuden 5 € kupongin.\n\nMalakai Ravintola\nTampereentie 414, 33880 Lempäälä\n045 353 7000`, undefined,
          E.shell({ pre: "Kaverisi tilasi – sait 5 € kupongin.", tag: "Kaverikutsu", title: `Kiitos suosittelusta, ${E.esc(fn)}!`,
            body: E.p(`<b>${E.esc(who)}</b> teki ensimmäisen tilauksensa Malakaista sinun kutsullasi.`) + E.big("−5 €", "Kuponki omalla tililläsi") +
              E.p("Käytä kuponki seuraavassa nettitilauksessa (vähintään 10 €): kirjaudu omalle tilille ja valitse kuponki ostoskorissa. Kutsu lisää kavereita – jokaisesta saat uuden 5 € kupongin."),
            foot: E.btn(`${SITE}/tilaa.html`, "Tilaa ja käytä kuponki") + foot }));
      } else if (k.kind === "palaa") {
        const until = k.expires_at ? new Intl.DateTimeFormat("fi-FI", { timeZone: "Europe/Helsinki", day: "numeric", month: "numeric", year: "numeric" }).format(new Date(k.expires_at)) : "";
        const ce = eur(+k.eur);
        await mail(k.email, `${fn}, kaipaamme sinua – tässä −${ce} 🍕`,
          `Hei ${fn}!\n\nEdellisestä tilauksestasi on jo hetki, ja meillä on ollut sinua ikävä. Omalle tilillesi on lisätty kuponki: −${ce} seuraavasta nettitilauksesta (tilaus vähintään ${eur(+k.eur * BONUS.minMul)}).\n\nKuponki on voimassa ${until} asti – sen jälkeen se vanhenee.\n\nNäin käytät sen: kirjaudu omalle tilille samalla sähköpostilla ja valitse kuponki ostoskorissa.\n\nTilaa: ${SITE}/tilaa.html\n\nMalakai Ravintola\nTampereentie 414, 33880 Lempäälä\n045 353 7000\n\n(Et halua näitä viestejä? Vastaa tähän viestiin sanalla "ei kiitos".)`, undefined,
          E.shell({ pre: `−${ce} kuponki odottaa sinua – voimassa ${until} asti.`, tag: "Kaipaamme sinua", title: `Ikävä jo, ${E.esc(fn)}!`,
            body: E.p("Edellisestä tilauksestasi on jo hetki. Tervetuloa takaisin – tässä pieni lahja meiltä.") + E.big(`−${ce}`, "Kuponki omalla tililläsi") +
              E.p(`Käytä kuponki seuraavassa nettitilauksessa (vähintään ${eur(+k.eur * BONUS.minMul)}): kirjaudu omalle tilille ja valitse kuponki ostoskorissa. Kuponki on voimassa <b>${until}</b> asti, sen jälkeen se vanhenee.`),
            foot: E.btn(`${SITE}/tilaa.html`, "Tilaa ja käytä kuponki") + `<p style="margin:12px 0 0;font:12px Arial,Helvetica,sans-serif;color:#9C968E">Et halua näitä viestejä? Vastaa tähän viestiin sanalla "ei kiitos".</p>` }));
      } else {
        const until = k.expires_at ? new Intl.DateTimeFormat("fi-FI", { timeZone: "Europe/Helsinki", day: "numeric", month: "numeric", year: "numeric" }).format(new Date(k.expires_at)) : "";
        await mail(k.email, `Hyvää syntymäpäivää, ${fn}! 🎂 Juoma on meiltä`,
          `Hyvää syntymäpäivää, ${fn}!\n\nMalakai tarjoaa sinulle juoman: omalle tilillesi on lisätty kuponki – ilmainen 0,33 l juoma seuraavaan nettitilaukseen${until ? ` (voimassa ${until} asti)` : ""}.\n\nNäin käytät sen: lisää ostoskoriin Juoma 0,33 l, kirjaudu omalle tilille ja valitse kuponki ostoskorissa.\n\nTilaa: ${SITE}/tilaa.html\n\nMalakai Ravintola\nTampereentie 414, 33880 Lempäälä\n045 353 7000`, undefined,
          E.shell({ pre: "Ilmainen 0,33 l juoma syntymäpäiväsi kunniaksi.", tag: "Hyvää syntymäpäivää", title: `Onnea, ${E.esc(fn)}! 🎂`,
            body: E.p("Malakai tarjoaa sinulle juoman syntymäpäiväsi kunniaksi.") + E.big("0,33 l", "Ilmainen juoma") +
              E.p(`Lisää ostoskoriin <b>Juoma 0,33 l</b>, kirjaudu omalle tilille ja valitse kuponki ostoskorissa.${until ? ` Kuponki on voimassa <b>${until}</b> asti.` : ""}`),
            foot: E.btn(`${SITE}/tilaa.html`, "Tilaa ja käytä kuponki") + foot }));
      }
      n++;
    } catch (_e) { /* seuraava */ }
  }
  // Muistutus: bonuskuponki vanhenee 7 päivän sisällä
  const soon = new Date(Date.now() + 7 * 864e5).toISOString(), nowIso = new Date().toISOString();
  const { data: rem } = await db.from("bonus_coupons").select("id,email,eur,expires_at").eq("kind", "bonus").is("used_at", null).is("reminded_at", null).gt("expires_at", nowIso).lt("expires_at", soon).limit(60);
  const byMail: Record<string, any[]> = {};
  for (const k of rem ?? []) (byMail[k.email] ||= []).push(k);
  for (const [em, ks] of Object.entries(byMail)) {
    await db.from("bonus_coupons").update({ reminded_at: nowIso }).in("id", ks.map((k: any) => k.id));
    const { data: c } = await db.from("customers").select("name").eq("email", em).maybeSingle();
    const fn = String(c?.name || "").split(" ")[0] || "Hei";
    const fmt = (d: string) => new Intl.DateTimeFormat("fi-FI", { timeZone: "Europe/Helsinki", day: "numeric", month: "numeric", year: "numeric" }).format(new Date(d));
    const sum = ks.reduce((a: number, k: any) => a + (+k.eur), 0), first = ks.map((k: any) => k.expires_at).sort()[0];
    const list = ks.map((k: any) => `−${eur(+k.eur)} (voimassa ${fmt(k.expires_at)} asti)`).join("\n");
    try {
      await mail(em, `${fn}, bonuskuponkisi vanhenee pian ⏳`,
        `Hei ${fn}!\n\nSinulla on käyttämättömiä bonuskuponkeja yhteensä −${eur(sum)}, ja ne vanhenevat pian:\n${list}\n\nKäytä kuponki seuraavassa nettitilauksessa: kirjaudu omalle tilille ja valitse kuponki ostoskorissa.\n\nTilaa: ${SITE}/tilaa.html\n\nMalakai Ravintola\nTampereentie 414, 33880 Lempäälä\n045 353 7000`, undefined,
        E.shell({ pre: `Bonuskuponkisi vanhenee ${fmt(first)}.`, tag: "Muistutus", title: `Kuponkisi vanhenee pian, ${E.esc(fn)}`,
          body: E.p("Sinulla on käyttämättömiä bonuskuponkeja, jotka vanhenevat pian:") + E.big(`−${eur(sum)}`, `Voimassa ${fmt(first)} asti`) +
            E.p("Käytä kuponki seuraavassa nettitilauksessa: kirjaudu omalle tilille ja valitse kuponki ostoskorissa."),
          foot: E.btn(`${SITE}/tilaa.html`, "Tilaa ja käytä kuponki") }));
      n++;
    } catch (_e) { /* seuraava */ }
  }
  return n;
}
async function saveCustomer(o: any) {
  const { data: c } = await db.from("customers").select("*").eq("email", o.email).maybeSingle();
  const now = new Date().toISOString();
  const row: any = { email: o.email, name: o.name, phone: o.phone, last_order: now, orders: (c?.orders ?? 0) + 1, spent: Math.round(((+c?.spent || 0) + o.total) * 100) / 100 };
  if (o.address) { row.address = o.address; row.zip = o.zip; row.city = o.city; row.apt = o.apt; row.door = o.door; }
  if (!c) row.first_order = now;
  await db.from("customers").upsert(row, { onConflict: "email" });
}
const KIITOS = { eur: 2, days: 7 };
const kpCode = () => { const A = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; const r = crypto.getRandomValues(new Uint8Array(6)); return "K" + Array.from(r, (x) => A[x % A.length]).join(""); };
async function reviewMail(o: any, exp: Date | null, test = false, code = "") {
  const fn = String(o.name || "").split(" ")[0] || "Hei", ce = eur(KIITOS.eur), until = exp ? fdt(exp) : "";
  const again = code ? `${SITE}/tilaa.html?kp=${code}&uusi=1` : `${SITE}/tilaa.html`, other = code ? `${SITE}/tilaa.html?kp=${code}` : `${SITE}/tilaa.html`;
  const min = eur(KIITOS.eur * BONUS.minMul);
  const cpTxt = exp ? `KIITOKSEKSI −${ce} SEURAAVASTA TILAUKSESTA\nVoimassa ${until} asti (tilaus väh. ${min}). Ei tarvitse kirjautua – kuponki on jo valmiina linkissä:\n\n👉 Tilaa sama uudelleen −${ce}: ${again}\n👉 Valitse jotain muuta −${ce}: ${other}\n\n` : "";
  const cpHtml = exp ? `<div style="margin:4px 0 18px;border:2px dashed #E3A51C;border-radius:16px;padding:22px 16px 20px;text-align:center;background:#FFF9EA">
      <div style="font:800 12px Arial,Helvetica,sans-serif;letter-spacing:2px;color:#9A6A00">KIITOKSEKSI SINULLE</div>
      <div style="font:900 56px/1.05 Arial,Helvetica,sans-serif;color:#B3121B;margin:8px 0 4px">−${ce}</div>
      <div style="font:700 16px/1.4 Arial,Helvetica,sans-serif;color:#2B2118">seuraavasta nettitilauksestasi</div>
      <div style="margin:16px 0 4px">` + E.btn(again, `Tilaa sama uudelleen −${ce}`) + `</div>
      <div style="margin:2px 0 10px"><a href="${other}" style="font:bold 14px Arial,Helvetica,sans-serif;color:#2B2118;text-decoration:underline">tai valitse jotain muuta →</a></div>
      <div style="font:13px/1.5 Arial,Helvetica,sans-serif;color:#6B6660">Ei kirjautumista – kuponki on jo valmiina linkissä.<br>Voimassa <b>${until}</b> asti · tilaus väh. ${min}</div></div>` : "";
  await mail(o.email, (test ? "[TESTI] " : "") + (exp ? `Sinulle −${ce} kiitokseksi, ${fn}!` : `Miten onnistuimme, ${fn}? ⭐`),
    `Hei ${fn}!\n\nKiitos, että tilasit Malakaista! Toivottavasti ${o.kind === "kuljetus" ? "ruoka saapui lämpimänä ja" : "ruoka"} maistui.\n\n` + cpTxt +
    `Jos jokin ei mennyt niin kuin piti, vastaa suoraan tähän viestiin. Luemme jokaisen palautteen itse.\n\n` +
    `Tervetuloa uudelleen!\n\nMalakai Ravintola\nTampereentie 414, 33880 Lempäälä\n045 353 7000\n${SITE}\n\n` +
    `(Tilaus #${o.no}. Et halua palautepyyntöjä jatkossa? Vastaa tähän viestiin sanalla "ei kiitos".)`, undefined,
    E.shell({ pre: exp ? `Kiitos tilauksesta! Seuraavasta tilauksestasi −${ce} – tilaa sama uudelleen yhdellä napilla.` : "Kertoisitko kokemuksestasi? Se vie alle minuutin.", tag: "Kiitos tilauksesta", title: exp ? `Kiitos, ${E.esc(fn)}! Tässä sinulle −${ce}` : `Miten onnistuimme, ${E.esc(fn)}?`,
      body: E.p(`Toivottavasti ${o.kind === "kuljetus" ? "ruoka saapui lämpimänä ja" : "ruoka"} maistui! Kiitokseksi saat alennuksen seuraavasta tilauksesta.`) + cpHtml +
        `<p style="margin:18px 0 0;font:14px/1.5 Arial,Helvetica,sans-serif;color:#6B6660">Jos jokin ei mennyt niin kuin piti, vastaa suoraan tähän viestiin – luemme jokaisen palautteen itse.</p>`,
      foot: `<p style="margin:0;font:12px Arial,Helvetica,sans-serif;color:#9C968E">Tilaus #${o.no}. Et halua palautepyyntöjä? Vastaa tähän viestiin sanalla "ei kiitos".</p>` }));
}
async function kpReminder(k: any, test = false) {
  const { data: o } = await db.from("orders").select("name").eq("no", k.src_order).maybeSingle();
  const fn = String(o?.name || "").split(" ")[0] || "Hei", ce = eur(+k.eur), until = fdt(new Date(k.expires_at)), again = `${SITE}/tilaa.html?kp=${k.code}&uusi=1`, other = `${SITE}/tilaa.html?kp=${k.code}`;
  await mail(k.email, (test ? "[TESTI] " : "") + `⏰ ${fn}, −${ce} kuponkisi vanhenee pian`,
    `Hei ${fn}!\n\nMuistutus: kiitoskuponkisi −${ce} on voimassa vain ${until} asti.\n\n👉 Tilaa sama uudelleen −${ce}: ${again}\n👉 Valitse jotain muuta: ${other}\n\nEi kirjautumista – kuponki on valmiina linkissä.\n\nMalakai Ravintola · 045 353 7000 · ${SITE}`, undefined,
    E.shell({ pre: `Kiitoskuponkisi −${ce} on voimassa ${until} asti.`, tag: "Muistutus", title: `Kuponkisi vanhenee pian, ${E.esc(fn)}`,
      body: E.p(`Kiitoskuponkisi on vielä käyttämättä – se on voimassa vain <b>${until}</b> asti.`) +
        `<div style="margin:8px 0 6px;border:2px dashed #E3A51C;border-radius:16px;padding:20px 16px;text-align:center;background:#FFF9EA"><div style="font:900 50px/1.05 Arial,Helvetica,sans-serif;color:#B3121B">−${ce}</div><div style="font:700 15px Arial,Helvetica,sans-serif;color:#2B2118;margin:4px 0 14px">voimassa ${until} asti</div>` +
        E.btn(again, `Tilaa sama uudelleen −${ce}`) + `<div style="margin-top:8px"><a href="${other}" style="font:bold 14px Arial,Helvetica,sans-serif;color:#2B2118">tai valitse jotain muuta →</a></div></div>` +
        `<p style="margin:12px 0 0;font:13px/1.5 Arial,Helvetica,sans-serif;color:#6B6660">Ei kirjautumista – kuponki on valmiina linkissä.</p>`,
      foot: `<p style="margin:0;font:12px Arial,Helvetica,sans-serif;color:#9C968E">Et halua muistutuksia? Vastaa tähän viestiin sanalla "ei kiitos".</p>` }));
}
async function sendKpReminders() {
  const now = Date.now(), from = new Date(now + 12 * 3600e3).toISOString(), to = new Date(now + 48 * 3600e3).toISOString();
  const { data } = await db.from("bonus_coupons").select("id,email,eur,code,src_order,expires_at").eq("kind", "kiitos").not("code", "is", null).is("used_at", null).is("reminded_at", null).gte("expires_at", from).lte("expires_at", to).limit(20);
  let n = 0;
  for (const k of data ?? []) {
    await db.from("bonus_coupons").update({ reminded_at: new Date().toISOString() }).eq("id", k.id);
    const { data: c } = await db.from("customers").select("review_mail").eq("email", k.email).maybeSingle();
    if (c && c.review_mail === false) continue;
    try { await kpReminder(k); n++; } catch (_e) { /* seuraava */ }
  }
  return n;
}
// Arvostelupyyntö seuraavana päivänä: vain Google-arvio, kerran 60 päivässä per asiakas
const REVIEW_GO = `${SITE}/arvio.html`;
async function reviewAskMail(o: any, test = false) {
  const fn = String(o.name || "").split(" ")[0] || "Hei", what = o.kind === "kuljetus" ? "eilinen tilauksesi" : "eilinen tilauksesi";
  const go = `${REVIEW_GO}?o=${o.no || 0}`;
  const star = (n: number) => `<a href="${go}&s=${n}" style="text-decoration:none;color:#E3A51C;font-size:34px;line-height:1;padding:0 3px">★</a>`;
  await mail(o.email, (test ? "[TESTI] " : "") + `${fn}, maistuiko ${what}?`,
    `Hei ${fn}!\n\nKiitos, että tilasit Malakaista. Toivottavasti ruoka maistui.\n\nJätäthän meille arvion Googleen? Se vie alle minuutin:\n👉 ${go}\n\nJos jokin ei mennyt niin kuin piti, vastaa suoraan tähän viestiin – luemme jokaisen palautteen itse.\n\nKiitos!\nMalakai Ravintola\n\n(Tilaus #${o.no}. Et halua näitä viestejä? Vastaa sanalla "ei kiitos".)`, undefined,
    E.shell({ pre: "Jätäthän meille arvion Googleen? Vie alle minuutin.", tag: "Kiitos tilauksesta", title: `Maistuiko, ${E.esc(fn)}?`,
      body: E.p("Kiitos, että tilasit Malakaista. Jätäthän meille arvion Googleen?") +
        `<div style="text-align:center;padding:8px 0 4px">${[1, 2, 3, 4, 5].map(star).join("")}</div>` +
        `<div style="text-align:center;margin:6px 0 4px">` + E.btn(go, "Anna arvio Googlessa") + `</div>` +
        `<p style="text-align:center;margin:6px 0 0;font:13px/1.5 Arial,Helvetica,sans-serif;color:#6B6660">Vie alle minuutin.</p>` +
        `<p style="margin:20px 0 0;font:14px/1.5 Arial,Helvetica,sans-serif;color:#6B6660">Jos jokin ei mennyt niin kuin piti, vastaa suoraan tähän viestiin – luemme jokaisen palautteen itse.</p>` +
        `<p style="margin:16px 0 0;font:15px/1.5 Georgia,serif;color:#2B2118">Kiitos!<br>Malakai Ravintola</p>`,
      foot: `<p style="margin:0;font:12px Arial,Helvetica,sans-serif;color:#9C968E">Tilaus #${o.no}. Et halua näitä viestejä? Vastaa sanalla "ei kiitos".</p>` }));
}
async function sendReviewAsks() {
  const h = +new Intl.DateTimeFormat("fi-FI", { hour: "numeric", hourCycle: "h23", timeZone: "Europe/Helsinki" }).format(new Date());
  if (h < 11 || h >= 19) return 0;
  const to = new Date(Date.now() - 18 * 3600e3).toISOString(), from = new Date(Date.now() - 48 * 3600e3).toISOString(), gap = new Date(Date.now() - 60 * 864e5).toISOString();
  const { data } = await db.from("orders").select("id,no,name,email,kind").eq("status", "luovutettu").is("review_ask_at", null).lte("done_at", to).gte("done_at", from).order("done_at").limit(20);
  let n = 0; const seen = new Set<string>();
  for (const o of data ?? []) {
    await db.from("orders").update({ review_ask_at: new Date().toISOString() }).eq("id", o.id);
    const e = String(o.email || "").toLowerCase(); if (!e || seen.has(e)) continue; seen.add(e);
    const { data: c } = await db.from("customers").select("review_mail,review_asked_at").eq("email", o.email).maybeSingle();
    if (c && (c.review_mail === false || (c.review_asked_at && c.review_asked_at > gap))) continue;
    try { await reviewAskMail(o); await db.from("customers").update({ review_asked_at: new Date().toISOString() }).eq("email", o.email); n++; } catch (_e) { /* seuraava */ }
  }
  return n;
}
// Viikon myyntiraportti omistajalle (maanantaisin edellinen ma–su)
async function weeklyReport(test = false) {
  const off = (d: Date) => { const m = new Intl.DateTimeFormat("en-US", { timeZone: "Europe/Helsinki", timeZoneName: "shortOffset" }).format(d).match(/GMT([+-]\d+)/); return m ? +m[1] : 2; };
  const hd = (d: Date) => new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Helsinki" }).format(d);
  const now = new Date(), wd = (new Date(hd(now) + "T12:00:00Z").getUTCDay() + 6) % 7;
  const mon = new Date(new Date(hd(now) + "T00:00:00Z").getTime() - wd * 864e5);
  const at = (d: Date) => new Date(d.getTime() - off(d) * 3600e3);
  const end = at(mon), start = at(new Date(mon.getTime() - 7 * 864e5)), pstart = at(new Date(mon.getTime() - 14 * 864e5));
  const iso = (d: Date) => d.toISOString(), fd = (d: Date) => new Intl.DateTimeFormat("fi-FI", { timeZone: "Europe/Helsinki", day: "numeric", month: "numeric" }).format(d);
  const ord = async (a: Date, b: Date) => (await db.from("orders").select("status,total,kind,pay,items,email").gte("created_at", iso(a)).lt("created_at", iso(b)).neq("status", "maksu")).data ?? [];
  const [cur, prev] = await Promise.all([ord(start, end), ord(pstart, start)]);
  const ok = (l: any[]) => l.filter((o) => o.status === "luovutettu"), sum = (l: any[]) => Math.round(l.reduce((a, o) => a + (+o.total || 0), 0) * 100) / 100;
  const c = ok(cur), p = ok(prev), rev = sum(c), prevRev = sum(p), cnt = c.length;
  const diff = prevRev ? Math.round((rev - prevRev) / prevRev * 100) : null;
  const top = new Map<string, number>(); for (const o of c) for (const i of o.items || []) top.set(i.n, (top.get(i.n) || 0) + (+i.q || 1));
  const top5 = [...top.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5);
  const del = c.filter((o) => o.kind === "kuljetus").length, net = c.filter((o) => o.pay === "netti").length, canc = cur.filter((o) => o.status === "peruttu").length;
  const [bi, gc, nc, ra, cl, pv, rs] = await Promise.all([
    db.from("buffet_items").select("price").not("paid_at", "is", null).gte("paid_at", iso(start)).lt("paid_at", iso(end)),
    db.from("gift_cards").select("price,amount").not("paid_at", "is", null).gte("paid_at", iso(start)).lt("paid_at", iso(end)),
    db.from("customers").select("id", { count: "exact", head: true }).gte("first_order", iso(start)).lt("first_order", iso(end)),
    db.from("customers").select("id", { count: "exact", head: true }).gte("review_asked_at", iso(start)).lt("review_asked_at", iso(end)),
    db.from("site_clicks").select("id", { count: "exact", head: true }).eq("kind", "arvio").gte("created_at", iso(start)).lt("created_at", iso(end)),
    db.from("page_views").select("visitor").gte("created_at", iso(start)).lt("created_at", iso(end)).limit(20000),
    db.from("reservations").select("id", { count: "exact", head: true }).gte("created_at", iso(start)).lt("created_at", iso(end)),
  ]);
  const bSum = Math.round((bi.data ?? []).reduce((a: number, x: any) => a + (+x.price || 0), 0) * 100) / 100, gSum = Math.round((gc.data ?? []).reduce((a: number, x: any) => a + (+(x.price ?? x.amount) || 0), 0) * 100) / 100;
  const vis = new Set((pv.data ?? []).map((x: any) => x.visitor)).size;
  const range = `${fd(start)}–${fd(new Date(end.getTime() - 1))}`;
  const rows: [string, string][] = [["Tilauksia (luovutettu)", String(cnt)], ["Myynti", eur(rev) + (diff == null ? "" : ` (${diff >= 0 ? "+" : ""}${diff} % ed. viikosta)`)], ["Keskiostos", cnt ? eur(rev / cnt) : "–"],
    ["Nouto / kuljetus", `${cnt - del} / ${del}`], ["Maksettu netissä", `${net} / ${cnt}`], ["Perutut tilaukset", String(canc)],
    ["Lounaspassit ja buffetliput", `${(bi.data ?? []).length} kpl · ${eur(bSum)}`], ["Lahjakortit", `${(gc.data ?? []).length} kpl · ${eur(gSum)}`],
    ["Uusia asiakkaita", String(nc.count ?? 0)], ["Pöytävaraukset netistä", String(rs.count ?? 0)], ["Kävijöitä sivulla", String(vis)],
    ["Google-arviopyyntöjä lähetetty", String(ra.count ?? 0)], ["Arviolinkkiä klikattu", String(cl.count ?? 0)]];
  const topHtml = top5.length ? `<div style="font:bold 15px Arial,Helvetica,sans-serif;color:#2B2118;margin:20px 0 8px">Suosituimmat tuotteet</div>` + E.infoBox(top5.map(([n, q]) => [n, q + " kpl"] as [string, string])) : "";
  const txt = `Malakai – viikko ${range}\n\n` + rows.map(([a, b]) => `${a}: ${b}`).join("\n") + (top5.length ? `\n\nSuosituimmat:\n` + top5.map(([n, q]) => `${q} × ${n}`).join("\n") : "") + `\n\nKauppiasportaali: ${SITE}/kauppias.html`;
  await mail(OWNER_EMAIL, (test ? "[TESTI] " : "") + `Viikkoraportti ${range}: ${eur(rev)}, ${cnt} tilausta`, txt, undefined,
    E.shell({ pre: `${cnt} tilausta, myynti ${eur(rev)}`, tag: "Viikkoraportti", title: `Viikko ${range}`,
      body: E.big(eur(rev), `${cnt} nettitilausta` + (diff == null ? "" : ` · ${diff >= 0 ? "+" : ""}${diff} % edelliseen viikkoon`)) + E.infoBox(rows) + topHtml,
      foot: E.btn(`${SITE}/kauppias.html`, "Avaa kauppiasportaali") }));
  return { range, cnt, rev };
}
async function sendReviews() {
  const since = new Date(Date.now() - 30 * 60e3).toISOString(), old = new Date(Date.now() - 24 * 3600e3).toISOString();
  const { data } = await db.from("orders").select("id,no,name,email,kind").eq("status", "luovutettu").is("review_sent_at", null).lte("done_at", since).gte("done_at", old).limit(20);
  let n = 0;
  for (const o of data ?? []) {
    await db.from("orders").update({ review_sent_at: new Date().toISOString() }).eq("id", o.id);
    const { data: c } = await db.from("customers").select("review_mail").eq("email", o.email).maybeSingle();
    if (c && c.review_mail === false) continue;
    try {
      // Kiitoskuponki: −2 € seuraavaan nettitilaukseen, voimassa 7 päivää
      const exp = new Date(Date.now() + KIITOS.days * 864e5);
      const code = kpCode();
      const { error: ce } = await db.from("bonus_coupons").insert({ email: String(o.email).toLowerCase(), round: -1, tier: (Math.floor(Date.now() / 1000) + n * 7 + 3) % 2000000000, eur: KIITOS.eur, kind: "kiitos", note: `Kiitos tilauksesta #${o.no}`, expires_at: exp.toISOString(), mailed_at: new Date().toISOString(), code, src_order: o.no });
      await reviewMail(o, ce ? null : exp, false, ce ? "" : code);
      n++;
    } catch (_e) { /* yritetään seuraavaa */ }
  }
  return n;
}
// Kotiinkuljetuksen hinta matkan mukaan: alle delFreeKm km = delBase, sitten +delPerKm €/alkava km, max delMax km
const REST = { lat: 61.41098, lon: 23.76258 };
const DQC = new Map<string, any>();
function delRules(c: any) { return { base: c.delBase != null ? +c.delBase : (+c.fee || 4.9), freeKm: c.delFreeKm != null ? +c.delFreeKm : 5, perKm: c.delPerKm != null ? +c.delPerKm : 1, max: c.delMax != null ? +c.delMax : 12, freeOver: c.delFreeOver != null ? +c.delFreeOver : 0, cap: c.delCap != null ? +c.delCap : 0 }; }
function delFee(km: number, r: any) { const k = Math.round(km * 10) / 10; const f = k <= r.freeKm ? r.base : r.base + (k - r.freeKm) * r.perKm; return Math.round((r.cap > 0 ? Math.min(f, r.cap) : f) * 100) / 100; }
async function delQuote(a: string, zip: string, city: string, c: any) {
  const r = delRules(c), key = `${a}|${zip}|${city}`.toLowerCase();
  let km = DQC.get(key);
  if (km == null) {
    const { data, error } = await db.rpc("del_route_km", { street: a, zip, city });
    if (error) console.log("DELKM", error.message);
    if (!data?.ok) return { ok: false, error: "Osoitetta ei löytynyt kartalta. Tarkista katuosoite ja postinumero tai soita 045 353 7000." };
    km = +data.km;
    km = Math.round(km * 10) / 10; DQC.set(key, km);
  }
  if (km > r.max) return { ok: false, km, max: r.max, error: `Osoite on noin ${String(km).replace(".", ",")} km päässä. Kotiinkuljetus on enintään ${String(r.max).replace(".", ",")} km päähän – valitse nouto tai soita 045 353 7000.` };
  return { ok: true, km, fee: delFee(km, r) };
}
async function orderCfg() {
  const [S, c] = await Promise.all([site(), cfg()]), now = hel();
  const own = !!c.ordHoursOn && c.ordHours && typeof c.ordHours === "object"; // erilliset nettitilauksen aukiolot
  const CLO: any = S.closed || {}, closedToday: string | null = CLO[today()] || null;
  const HRS: any = own ? c.ordHours : (S.hours || {}), h = closedToday ? null : HRS[now.day];
  const open = h && h[0] ? hm(h[0]) : null, close = h && h[1] ? hm(h[1]) : null;
  const paused = !!c.pauseUntil && Date.now() < Date.parse(c.pauseUntil);
  const OC = own ? 0 : cutOf(c.ordCut, ORDER_CUT), DC = own ? 0 : cutOf(c.delCut, DEL_CUT);
  const isOpen = !paused && open !== null && close !== null && now.min >= open && now.min <= close - OC;
  const delNow = !!c.delivery && isOpen && close !== null && now.min <= close - DC;
  const pre = 0, t0 = today(); // ennakkotilaus pois: tilata voi vain kun nettitilaus on auki
  const days = Array.from({ length: pre + 1 }, (_, i) => {
    const d = new Date(t0 + "T12:00:00Z"); d.setUTCDate(d.getUTCDate() + i); const date = d.toISOString().slice(0, 10);
    const hh = HRS[["su", "ma", "ti", "ke", "to", "pe", "la"][d.getUTCDay()]];
    if (CLO[date]) return { date, open: null, close: null };
    return { date, open: hh && hh[0] ? hm(hh[0]) : null, close: hh && hh[1] ? hm(hh[1]) : null };
  });
  return { closedToday, closedNote: closedToday ? (S.closedNote || "") : "", days, preDays: pre, paused, pauseUntil: paused ? c.pauseUntil : null, delCut: DC, ordCut: OC, ownHours: own, promo: promoNow(), delNow, on: !!c.on, delivery: !!c.delivery, fee: delRules(c).base, del: delRules(c), min: +c.min || 0, area: c.area || "", prep: +c.prep || 20, dtime: +c.dtime || 45, note: c.note || "",
    pay: orderPay(), bonus: BONUS, soldout: Array.isArray(c.soldout) ? c.soldout : [], hidden: Array.isArray(c.hidden) ? c.hidden : [], firstPct: c.firstPct === 0 ? 0 : +c.firstPct || 15, loyEvery: loyOf(c).every, loyPct: loyOf(c).pct, day: now.day, now: now.min, open, close, isOpen };
}
// Tilaus vastaanotettu (maksettu tai maksetaan paikan päällä): asiakastiedot + sähköpostit
async function afterPlaced(o: any) {
  const row = { id: o.id, no: o.no }, kind = o.kind, want = o.want, items = o.items || [], subtotal = +o.subtotal, fee = +o.fee || 0;
  o.total = +o.total; o.discount = +o.discount || 0;
  const when = whenTxt(want);
  const fullAddr = kind === "kuljetus" ? `${o.address}${o.apt ? " " + o.apt : ""}, ${o.zip} ${o.city || ""}` : "";
  const mapUrl = kind === "kuljetus" ? `https://www.google.com/maps/dir/?api=1&origin=${encodeURIComponent("Tampereentie 414, 33880 Lempäälä")}&destination=${encodeURIComponent(`${o.address}, ${o.zip} ${o.city || ""}`)}&travelmode=driving` : "";
  const kmTxt = o.km != null ? String(o.km).replace(".", ",") + " km" : "";
  const kindTxt = kind === "kuljetus" ? `Kotiinkuljetus: ${fullAddr}` + (kmTxt ? `\nMatka: noin ${kmTxt}\nReitti: ${mapUrl}` : `\nReitti: ${mapUrl}`) + (o.door ? `\nOvikoodi: ${o.door}` : "") + (o.dnote ? `\nOhjeet kuljettajalle: ${o.dnote}` : "") : "Nouto ravintolasta";
  const addrRows: [string, string][] = kind === "kuljetus" ? ([["Osoite", fullAddr]] as [string, string][]).concat(o.door ? [["Ovikoodi", o.door]] : [], o.dnote ? [["Ohjeet kuljettajalle", o.dnote]] : []) : [];
  const sum = `${lines(items)}\n\nVälisumma: ${eur(subtotal)}` + (fee ? `\nKuljetus: ${eur(fee)}` : "") + (o.discount ? `\n${o.discount_note}: -${eur(o.discount)}` : "") + `\nYhteensä: ${eur(o.total)}\n  josta ALV 13,5 %: ${eur(vat(o.total))} (veroton ${eur(o.total - vat(o.total))})${+o.gift_amt ? `\nLahjakortilla: -${eur(+o.gift_amt)}` : ""}\nMaksutapa: ${o.pay === "lahjakortti" ? "lahjakortti" : o.pay === "netti" ? "maksettu netissä" : (o.pay === "kateinen" ? "käteisellä " : "kortilla ") + (kind === "kuljetus" ? "toimitettaessa" : "noudettaessa")}`;
  await saveCustomer(o).catch(() => {});
  await Promise.allSettled([
    mail(OWNER_EMAIL, `UUSI TILAUS #${row.no}${o.pay === "netti" ? " (MAKSETTU)" : ""}: ${kind === "kuljetus" ? "kuljetus" : "nouto"} ${when}, ${eur(o.total)}`,
      `Uusi nettitilaus #${row.no}\n\n${kindTxt}\nAika: ${when}\nNimi: ${o.name}\nPuhelin: ${o.phone}\nSähköposti: ${o.email}` + (o.note ? `\nLisätiedot: ${o.note}` : "") +
      `\n\n${sum}\n\nHyväksy tilaus kauppiasportaalissa:\n${SITE}/kauppias.html#tilaukset`, o.email,
      E.shell({ pre: `${o.name} · ${when} · ${eur(o.total)}`, tag: "Uusi tilaus", title: `Tilaus #${row.no} odottaa hyväksyntää`,
        body: E.btn(`${SITE}/kauppias.html#tilaukset`, "Avaa kauppiasportaali →") + (mapUrl ? E.btn(mapUrl, "Avaa reitti kartalla →") : "") + E.infoBox([["Tapa", kind === "kuljetus" ? "Kotiinkuljetus" + (kmTxt ? ` (noin ${kmTxt})` : "") : "Nouto"], ["Aika", when], ["Asiakas", o.name], ["Puhelin", o.phone], ["Sähköposti", o.email]].concat(addrRows).concat(o.note ? [["Lisätiedot", o.note]] : []) as [string, string][]) +
          E.orderSummary({ ...o, no: row.no }) })),
    mail(o.email, `Tilauksesi #${row.no} on vastaanotettu – Malakai Ravintola`,
      `Hei ${o.name.split(" ")[0]}!\n\nKiitos tilauksestasi. Olemme vastaanottaneet sen, ja saat pian toisen viestin, kun tilaus on hyväksytty ja tiedämme valmistumisajan.\n\nTilausnumero: #${row.no}\nSeuraa tilausta: ${SITE}/tilaus.html?t=${row.id}\n${kindTxt}\nToivottu aika: ${when}\n\n${sum}` +
      (o.note ? `\n\nLisätiedot: ${o.note}` : "") + `\n\nJos haluat muuttaa tilausta, soita 045 353 7000.\n\nMalakai Ravintola\nTampereentie 414, 33880 Lempäälä\n045 353 7000`, undefined,
      E.shell({ pre: `Tilaus #${row.no} vastaanotettu – saat pian valmistumisajan.`, tag: "Tilaus vastaanotettu", title: `Kiitos tilauksesta, ${E.esc(o.name.split(" ")[0])}!`,
        body: E.p("Olemme vastaanottaneet tilauksesi. Saat pian toisen viestin, kun ravintola on hyväksynyt sen ja tiedämme valmistumisajan.") + E.steps(0, kind === "kuljetus") +
          E.infoBox([["Tilausnumero", "#" + row.no], ["Tapa", kind === "kuljetus" ? "Kotiinkuljetus" : "Nouto ravintolasta"], ...(kind === "kuljetus" ? addrRows : [["Nouto", "Tampereentie 414, Lempäälä"]] as [string, string][]), ["Toivottu aika", when]].concat(o.note ? [["Lisätiedot", o.note]] : []) as [string, string][]) +
          E.orderSummary({ ...o, no: row.no }),
        foot: E.btn(`${SITE}/tilaus.html?t=${row.id}`, "Seuraa tilausta") + E.btn("tel:+358453537000", "Soita 045 353 7000", true) +
          `<p style="margin:14px 0 0;font:13px/1.5 Arial,Helvetica,sans-serif;color:#6B6660">Luo <a href="${SITE}/tili.html" style="color:#B3121F">oma tili</a> samalla sähköpostilla, niin näet tilauksesi, bonuspisteesi ja kuponkisi. Saat ${Math.floor(o.total)} pistettä tästä tilauksesta, kun se on luovutettu – jo 50 pisteellä saat −1 € kupongin ja 300 pisteellä −25 €.</p>` + LP_PROMO })),
  ]);
}
async function placeOrder(b: any) {
  const C = await orderCfg(), S = await site();
  if (!C.on) return j({ error: "Nettitilaus ei ole juuri nyt käytössä. Soita 045 353 7000." }, 400);
  const kind = b.kind === "kuljetus" ? "kuljetus" : "nouto";
  if (kind === "kuljetus" && !C.delivery) return j({ error: "Kotiinkuljetus ei ole juuri nyt käytössä. Valitse nouto." }, 400);
  const PM = orderPay(); let online = PM === "live" || (PM === "test" && b.pt === true);
  const o: any = { name: s(b.n, 80), phone: norm(s(b.p, 30)), email: s(b.e, 120).toLowerCase(), kind, note: s(b.m, 400), pay: online ? "netti" : b.pay === "kateinen" ? "kateinen" : "kortti",
    address: kind === "kuljetus" ? s(b.a, 120) : null, zip: kind === "kuljetus" ? s(b.z, 10) : null, city: kind === "kuljetus" ? s(b.ci, 40) : null,
    apt: kind === "kuljetus" ? s(b.apt, 30) || null : null, door: kind === "kuljetus" ? s(b.door, 30) || null : null, dnote: kind === "kuljetus" ? s(b.dn, 300) || null : null };
  if (!o.name || o.phone.replace(/\D/g, "").length < 7 || !/^\S+@\S+\.\S+$/.test(o.email)) return j({ error: "Täytä nimi, puhelin ja sähköposti" }, 400);
  if (!phoneOk(o.phone)) return j({ error: "Tarkista puhelinnumero (esim. 040 123 4567)." }, 400);
  const RAW = await cfg();
  if (isBlocked(RAW, o.email, o.phone)) return j({ error: "Nettitilausta ei voi tehdä näillä tiedoilla. Soita 045 353 7000." }, 403);
  if (kind === "kuljetus" && (!o.address || !/\d/.test(o.address) || !/^\d{5}$/.test(o.zip || "") || !o.city)) return j({ error: "Täytä toimitusosoite talon numeron kanssa, postinumero ja paikkakunta" }, 400);
  const raw = Array.isArray(b.items) ? b.items.slice(0, 40) : [];
  if (!raw.length) return j({ error: "Ostoskori on tyhjä" }, 400);
  let items;
  try { items = raw.map((x: any) => priceLine(S, C.day, x, C.soldout.concat(C.hidden))); } catch (e) { return j({ error: (e as Error).message }, 400); }
  const subtotal = Math.round(items.reduce((a: number, i: any) => a + i.unit * i.q, 0) * 100) / 100;
  let fee = 0, km: number | null = null;
  if (kind === "kuljetus") { const C0 = await cfg(); const q: any = await delQuote(o.address, o.zip, o.city, C0); if (!q.ok) return j({ error: q.error }, 400); fee = q.fee; km = q.km; }
  if (kind === "kuljetus" && subtotal < C.min) return j({ error: `Kotiinkuljetuksen vähimmäistilaus on ${eur(C.min)}` }, 400);
  if (!C.isOpen) return j({ error: C.paused ? "Nettitilaus on hetken tauolla. Soita 045 353 7000." : "Nettitilaus on nyt kiinni. Nettitilaus on auki aukioloaikana ja sulkeutuu 30 min ennen ravintolan sulkemista." }, 400);
  let want = "heti";
  const lead = kind === "kuljetus" ? C.dtime : C.prep, wv = s(b.w, 16) || "heti";
  if (wv === "heti") {
    if (!C.isOpen) return j({ error: C.paused ? "Nettitilaus on hetken tauolla. Valitse ennakkotilaukselle aika tai soita 045 353 7000." : "Olemme juuri nyt kiinni. Valitse ennakkotilaukselle aika tai soita 045 353 7000." }, 400);
    if (kind === "kuljetus" && !C.delNow) return j({ error: `Kotiinkuljetus päättyy ${C.delCut} min ennen sulkemista. Valitse nouto tai soita 045 353 7000.` }, 400);
  } else {
    const m = wv.match(/^(?:(\d{4}-\d{2}-\d{2}) )?(\d{2}:\d{2})$/);
    const di = m ? (m[1] ? C.days.findIndex((d) => d.date === m[1]) : 0) : -1, D0 = di >= 0 ? C.days[di] : null, w = m ? hm(m[2]) : -1;
    if (!m || !D0 || D0.open === null || (m[1] && di === 0) || w < D0.open + lead - 5 || w > (D0.close ?? 0) - (kind === "kuljetus" ? Math.max(C.delCut, C.ordCut) : C.ordCut) || (di === 0 && w < C.now + lead - 5))
      return j({ error: "Valittu aika ei ole enää vapaana. Valitse toinen aika." }, 400);
    want = (di > 0 ? D0.date + " " : "") + clock(w);
  }
  if (kind === "kuljetus" && items.some((i: any) => i.c === "Paketti" && (S.packs || []).some((p: any) => p.name === i.n && p.pickup))) return j({ error: "Paketti on voimassa vain noutona. Valitse Nouto." }, 400);
  if (items.some((i: any) => i.c === "Tarjous")) {
    if (kind === "kuljetus") return j({ error: "Tarjous on voimassa vain noutona. Valitse Nouto." }, 400);
    const wd = /^\d{4}-/.test(want) ? want.slice(0, 10) : today();
    if (items.some((i: any) => i.c === "Tarjous" && i.until && wd > i.until)) return j({ error: "Tarjous ei ole voimassa valitsemanasi päivänä. Valitse aikaisempi päivä." }, 400);
  }
  items.forEach((i: any) => delete i.until);
  if (/^\d{4}-/.test(want) && items.some((i: any) => i.c === "Päivän pizza")) return j({ error: "Päivän pizza on tilattavissa vain samalle päivälle. Poista se ostoskorista tai valitse aika tälle päivälle." }, 400);
  o.dev = devId(b.dv) || null;
  const N0 = await orderCount(o.email, o.phone, { a: o.address || "", apt: o.apt || "", z: o.zip || "", dv: o.dev || "" });
  const D = discountFor(N0, C.firstPct, { every: C.loyEvery, pct: C.loyPct });
  // Uuden asiakkaan alennus ei koske tarjouksia (päivän pizza, paketit, noutotarjoukset)
  const regSub = Math.round(items.filter((i: any) => !OFFER_C.includes(i.c)).reduce((a: number, i: any) => a + i.unit * i.q, 0) * 100) / 100;
  const PR = promoNow();
  const foodSub = Math.round(items.filter((i: any) => !OFFER_C.includes(i.c) && !(PR?.skip || []).includes(i.c)).reduce((a: number, i: any) => a + i.unit * i.q, 0) * 100) / 100;
  let discount = D.pct && regSub > 0 ? Math.round((regSub + fee) * D.pct) / 100 : 0, dNote = discount ? D.note + (regSub < subtotal ? " (ei tarjouksista)" : "") : null;
  if (PR && foodSub > 0 && (!discount || D.pct < PR.pct)) { discount = Math.round(foodSub * PR.pct) / 100; dNote = `${PR.note} -${PR.pct} %`; }
  o.discount = discount; o.discount_note = dNote;
  o.want = want; o.items = items; o.subtotal = subtotal; o.fee = fee; if (km != null) o.km = km; o.total = Math.round((subtotal + fee - discount) * 100) / 100;
  if (b.ref && N0 === 0 && o.total >= REF_MIN) {
    const R = await refOwner(s(b.ref, 12), o.email, o.phone);
    if (R) { o.ref = R.code; o.discount = r2(o.discount + REF_EUR); o.discount_note = [o.discount_note, `Kaverietu −${REF_EUR} €`].filter(Boolean).join(" + "); o.total = r2(o.total - REF_EUR); }
  }
  // Tarjouspaketti voi rajata käytettävät kupongit (data.js: packs[].coupons, esim. vain kiitos ja kaveri)
  const lim = items.map((i: any) => i.c === "Paketti" ? (S.packs || []).find((p: any) => p.name === i.n) : null).find((p: any) => Array.isArray(p?.coupons));
  const cpBlocked = (kd: string) => !!lim && !lim.coupons.includes(kd);
  let CP: { id: string; eur: number } | null = null;
  if (b.cp) {
    const { data: u } = await db.auth.getUser(s(b.at, 4000));
    if (!u?.user || String(u.user.email || "").toLowerCase() !== o.email) return j({ error: "Kirjaudu omalle tilillesi samalla sähköpostilla, niin voit käyttää bonuskupongin." }, 400);
    const { data: k } = await db.from("bonus_coupons").select("id,eur,used_at,kind,expires_at").eq("id", s(b.cp, 40)).eq("email", o.email).maybeSingle();
    if (!k || k.used_at) return j({ error: "Kuponki on jo käytetty tai sitä ei löydy. Päivitä sivu." }, 400);
    if (k.expires_at && new Date(k.expires_at).getTime() < Date.now()) return j({ error: "Kuponki on vanhentunut. Päivitä sivu." }, 400);
    if (cpBlocked(k.kind || "bonus")) return j({ error: `${lim.name}: tähän tarjoukseen käy vain kiitoskuponki tai kaverikuponki. Poista muu kuponki ostoskorista.` }, 400);
    let ce = +k.eur, lbl = `Bonuskuponki −${ce} €`;
    if (k.kind === "juoma") {
      const dr = items.find((i: any) => /^Juoma 0,33/.test(String(i.n)));
      if (!dr) return j({ error: "Synttärijuoma: lisää ostoskoriin Juoma 0,33 l, niin se on ilmainen." }, 400);
      ce = Math.min(ce, o.total); lbl = "Synttärijuoma 0,33 l";
    } else {
      if (o.total < ce * BONUS.minMul) return j({ error: `Kuponki −${ce} € vaatii vähintään ${eur(ce * BONUS.minMul)} tilauksen.` }, 400);
      if (k.kind === "kaveri") lbl = `Kaverikuponki −${ce} €`;
      if (k.kind === "palaa") lbl = `Paluukuponki −${ce} €`;
      if (k.kind === "lahja") lbl = `Lahjakorttibonus −${ce} €`;
      if (k.kind === "kiitos") lbl = `Kiitoskuponki −${ce} €`;
    }
    CP = { id: k.id, eur: ce };
    o.discount = r2(o.discount + ce); o.discount_note = [o.discount_note, lbl].filter(Boolean).join(" + ");
    o.total = Math.round((o.total - ce) * 100) / 100; o.bonus_coupon = k.id;
  }
  if (b.kp && !CP) {
    const { data: k } = await db.from("bonus_coupons").select("id,eur,used_at,kind,expires_at").eq("code", s(b.kp, 12).toUpperCase()).eq("kind", "kiitos").maybeSingle();
    if (!k || k.used_at) return j({ error: "Kiitoskuponki on jo käytetty tai sitä ei löydy." , kp_bad: true }, 400);
    if (k.expires_at && new Date(k.expires_at).getTime() < Date.now()) return j({ error: "Kiitoskuponki on vanhentunut.", kp_bad: true }, 400);
    const ce = +k.eur;
    if (o.total < ce * BONUS.minMul) return j({ error: `Kiitoskuponki −${ce} € vaatii vähintään ${eur(ce * BONUS.minMul)} tilauksen.` }, 400);
    CP = { id: k.id, eur: ce };
    o.discount = r2(o.discount + ce); o.discount_note = [o.discount_note, `Kiitoskuponki −${ce} €`].filter(Boolean).join(" + ");
    o.total = Math.round((o.total - ce) * 100) / 100; o.bonus_coupon = k.id;
  }
  // Ilmainen kuljetus: raja lasketaan alennusten ja kuponkien jälkeisestä tuotesummasta
  if (fee > 0) {
    const fo = delRules(RAW).freeOver;
    const feeD = D.pct && regSub > 0 && String(dNote || "").startsWith(D.note) ? r2(Math.round((regSub + fee) * D.pct) / 100 - Math.round(regSub * D.pct) / 100) : 0;
    if (fo > 0 && r2(o.total - fee + feeD) >= fo - 0.001) { o.discount = r2(o.discount - feeD); o.total = r2(o.total - fee + feeD); o.fee = 0; }
  }
  if (typeof b.total === "number" && Math.abs(b.total - o.total) > 0.01) return j({ error: "Hinnat ovat muuttuneet. Tarkista ostoskori ja lähetä uudelleen.", total: o.total }, 409);
  const { count: openN } = await db.from("orders").select("id", { count: "exact", head: true }).in("status", ["uusi", "maksu"]).or(`email.eq."${o.email.replace(/"/g, "")}",phone.eq."${o.phone.replace(/"/g, "")}"`);
  if ((openN ?? 0) >= 2) return j({ error: "Sinulla on jo tilauksia odottamassa hyväksyntää. Odota vahvistusta tai soita 045 353 7000." }, 429);
  { const bad = await emailOk(o.email); if (bad) return j({ error: bad }, 400); }
  if (CP) { const { data: lk } = await db.from("bonus_coupons").update({ used_at: new Date().toISOString() }).eq("id", CP.id).is("used_at", null).select("id"); if (!lk?.length) return j({ error: "Kuponki on jo käytetty. Päivitä sivu." }, 400); }
  let GC: { card_id: string; taken: number; use_id: number } | null = null;
  if (b.gc) {
    const { data: gt, error: ge } = await db.rpc("gift_take", { p_code: s(b.gc, 20).toUpperCase(), p_max: o.total });
    if (ge || !gt?.length) { if (CP) await db.from("bonus_coupons").update({ used_at: null }).eq("id", CP.id); return j({ error: "Lahjakorttia ei löydy, se on vanhentunut tai saldo on käytetty." }, 400); }
    GC = { card_id: gt[0].card_id, taken: +gt[0].taken, use_id: +gt[0].use_id };
    o.gift_card = GC.card_id; o.gift_amt = GC.taken;
  }
  let payable = Math.round((o.total - (o.gift_amt || 0)) * 100) / 100;
  // Stripen pienin veloitus on 0,50 €: jätetään tarvittaessa pieni osa lahjakortin saldoon
  if (GC && online && payable > 0 && payable < 0.5) {
    const back = Math.round((0.5 - payable) * 100) / 100;
    const { data: gcr } = await db.from("gift_cards").select("balance").eq("id", GC.card_id).single();
    await db.from("gift_cards").update({ balance: Math.round((+gcr!.balance + back) * 100) / 100, status: "aktiivinen" }).eq("id", GC.card_id);
    GC.taken = Math.round((GC.taken - back) * 100) / 100; o.gift_amt = GC.taken; payable = 0.5;
    await db.from("gift_card_uses").update({ amount: GC.taken }).eq("id", GC.use_id);
  }
  if (online && payable <= 0) { online = false; o.pay = "lahjakortti"; }
  if (online) { o.status = "maksu"; o.pay_status = "odottaa"; }
  const { data: row, error } = await db.from("orders").insert(o).select("id,no").single();
  if (error) { if (CP) await db.from("bonus_coupons").update({ used_at: null }).eq("id", CP.id); if (GC) { await db.from("gift_card_uses").delete().eq("id", GC.use_id); const { data: gcr } = await db.from("gift_cards").select("balance").eq("id", GC.card_id).single(); await db.from("gift_cards").update({ balance: +gcr!.balance + GC.taken, status: "aktiivinen" }).eq("id", GC.card_id); } throw error; }
  if (GC) await db.from("gift_card_uses").update({ order_no: row.no }).eq("id", GC.use_id);
  if (CP) { await db.from("bonus_coupons").update({ used_order: row.no }).eq("id", CP.id); await db.from("bonus_log").insert({ email: o.email, order_no: row.no, delta: 0, note: `Kuponki −${CP.eur} € käytetty, tilaus #${row.no}` }); }
  if (online) {
    const cents = Math.round(payable * 100), ret = `${SITE}/tilaa.html?t=${row.id}&maksu=`;
    try {
      let CU: Record<string, string> = { customer_email: o.email };
      try {
        const au = await authUser(b.at);
        if (au && String(au.email).toLowerCase() === o.email) { const cid = await stripeCust(o.email, true); if (cid) CU = { customer: cid, "saved_payment_method_options[payment_method_save]": "enabled" }; }
      } catch (_) { /* kortin tallennus ei saa estää tilausta */ }
      const mkSes = (cu: Record<string, string>, k: string) => stripe("checkout/sessions", { mode: "payment", locale: "fi", ...cu, client_reference_id: row.id,
        "line_items[0][quantity]": "1", "line_items[0][price_data][currency]": "eur", "line_items[0][price_data][unit_amount]": String(cents),
        "line_items[0][price_data][product_data][name]": `Malakai Ravintola – tilaus #${row.no}`,
        "line_items[0][price_data][product_data][description]": items.map((i: any) => `${i.q} × ${i.n}`).join(", ").slice(0, 300) + (kind === "kuljetus" ? " · kotiinkuljetus" : " · nouto"),
        "metadata[order_id]": row.id, "metadata[no]": String(row.no), "payment_intent_data[metadata][order_id]": row.id, "payment_intent_data[description]": `Malakai tilaus #${row.no}`,
        expires_at: String(Math.floor(Date.now() / 1000) + 31 * 60), success_url: ret + "ok", cancel_url: ret + "peruttu" }, k);
      let ses: any;
      try { ses = await mkSes(CU, "ord-" + row.id + (CU.customer ? "-c" : "")); }
      catch (e) { if (!CU.customer) throw e; ses = await mkSes({ customer_email: o.email }, "ord-" + row.id); }
      await db.from("orders").update({ stripe_session: ses.id }).eq("id", row.id);
      return j({ ok: true, pay_url: ses.url, t: row.id, no: row.no, total: o.total, gift: o.gift_amt || 0, discount: o.discount, earn: Math.floor(o.total) });
    } catch (e) {
      await dropUnpaid(row.id);
      return j({ error: "Maksun avaaminen epäonnistui. Yritä hetken päästä uudelleen tai soita 045 353 7000." }, 502);
    }
  }
  await afterPlaced({ ...o, id: row.id, no: row.no });
  return j({ ok: true, t: row.id, no: row.no, total: o.total, gift: o.gift_amt || 0, discount: o.discount, earn: Math.floor(o.total) });
}
Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  try {
    const sig = req.headers.get("stripe-signature");
    if (sig) return await stripeHook(await req.text(), sig);
    const b = await req.json();
    if (b.website) return j({ ok: true }); // roskapostiansa
    if (b.action === "hit") {
      const ua = req.headers.get("user-agent") ?? "";
      if (!ua || /bot|crawl|spider|slurp|headless|preview|lighthouse|monitor/i.test(ua)) return j({ ok: true });
      const ip = (req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim();
      const path = s(b.p, 80).replace(/\/index\.html$/, "/").replace(/\.html$/, "") || "/";
      if (/admin|tulostus/.test(path)) return j({ ok: true });
      const day = today();
      const q = s(b.q, 40).toLowerCase().replace(/[^a-z0-9äö_-]/g, "");
      await db.from("page_views").insert({ day, path, source: q ? (/qr|laatikko|tarra|poyta|pöytä/.test(q) ? "QR-koodi" : q.charAt(0).toUpperCase() + q.slice(1)) : source(s(b.r, 300)),
        device: /mobile|android|iphone|ipad/i.test(ua) ? "puhelin" : "tietokone",
        visitor: await hash(`${ip}|${ua}|${day}|${SALT}`) });
      return j({ ok: true });
    }
    if (b.action === "click") {
      const ua = req.headers.get("user-agent") ?? "";
      const kind = s(b.k, 20);
      if (!ua || /bot|crawl|spider|slurp|headless|preview|lighthouse|monitor/i.test(ua) || !["tilaa", "varaa", "soita", "reitti", "lahjakortti", "arvio"].includes(kind)) return j({ ok: true });
      const ip = (req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim();
      const day = today();
      const path = s(b.p, 80).replace(/\/index\.html$/, "/").replace(/\.html$/, "") || "/";
      if (/admin|kauppias|tabletti/.test(path)) return j({ ok: true });
      await db.from("site_clicks").insert({ day, kind, path, device: /mobile|android|iphone|ipad/i.test(ua) ? "puhelin" : "tietokone", visitor: await hash(`${ip}|${ua}|${day}|${SALT}`) });
      return j({ ok: true });
    }
    if (b.action === "order_cfg") return j(await orderCfg());
    if (b.action === "jserr") { try { const { count } = await db.from("client_errors").select("id", { count: "exact", head: true }).gte("at", new Date(Date.now() - 3600e3).toISOString()); if ((count || 0) < 200) await db.from("client_errors").insert({ page: String(b.page || "").slice(0, 120), msg: String(b.msg || "").slice(0, 500), src: String(b.src || "").slice(0, 300), ua: String(req.headers.get("user-agent") || "").slice(0, 200) }); } catch (_e) { /* ei kaadeta */ } return j({ ok: true }); }
    if (b.action === "del_quote") { const a = String(b.a || "").slice(0, 120).trim(), z = String(b.z || "").trim(), ci = String(b.ci || "").slice(0, 40).trim(); if (!/\d/.test(a) || !/^\d{5}$/.test(z) || !ci) return j({ ok: false, error: "Täytä katuosoite, postinumero ja paikkakunta." }); return j(await delQuote(a, z, ci, await cfg())); }
    // Sähköpostin toimivuuden testi: lähettää vain omistajalle, korkeintaan kerran 10 minuutissa
    if (b.action === "mail_ping") {
      const { data: st } = await db.from("settings").select("value").eq("key", "mail_ping").maybeSingle();
      if (st?.value?.t && Date.now() - st.value.t < 6e5) return j({ error: "liian usein" }, 429);
      await db.from("settings").upsert({ key: "mail_ping", value: { t: Date.now() } });
      try { await mail(OWNER_EMAIL, "Malakai: sähköpostitesti", "Tämä on automaattinen testiviesti tilausjärjestelmästä. Sähköpostit toimivat."); return j({ ok: true, hasKey: hasMail() }); }
      catch (e) { return j({ ok: false, hasKey: hasMail(), error: (e as Error).message }); }
    }
    if (b.action === "order") return await placeOrder(b);
    if (b.action === "pay_status" || b.action === "pay_cancel") {
      const id = s(b.t, 40);
      if (!/^[0-9a-f-]{36}$/.test(id)) return j({ error: "Virheellinen tilaus" }, 400);
      let { data: o } = await db.from("orders").select("id,no,status,pay_status,stripe_session,total,discount,kind,email").eq("id", id).maybeSingle();
      if (o && o.status === "maksu" && o.stripe_session && SK()) {
        const ses = await stripe("checkout/sessions/" + o.stripe_session).catch(() => null);
        if (ses?.payment_status === "paid") { await markPaid(id, ses.payment_intent); o.status = "uusi"; o.pay_status = "maksettu"; }
        else if (b.action === "pay_cancel") {
          if (ses?.status === "open") await stripe(`checkout/sessions/${o.stripe_session}/expire`, {}).catch(() => {});
          await dropUnpaid(id); o = null;
        }
      }
      if (!o) return j({ status: "poistettu" });
      return j({ status: o.status, paid: o.pay_status === "maksettu" || o.pay_status === "palautettu", no: o.no, total: +o.total, discount: +o.discount || 0, earn: Math.floor(+o.total), kind: o.kind });
    }
    if (b.action === "buf_buy") return await bufBuy(b);
    if (b.action === "buf_info") { const S = await site(); return j({ on: !!S.buffetPass?.on, prices: await bufPrices(S), buffet: S.buffet || null }); }
    if (b.action === "buf_group") {
      const g = String(b.g || ""); if (!/^[0-9a-f]{64}$/.test(g)) return j({ error: "Passeja ei löytynyt." }, 404);
      let { data: its } = await db.from("buffet_items").select("*").eq("grp", g).order("created_at");
      if (!its?.length) return j({ status: "peruttu" });
      const pend = its.find((x: any) => x.status === "maksu" && x.stripe_session);
      if (pend && SK()) {
        const ses = await stripe("checkout/sessions/" + pend.stripe_session).catch(() => null);
        if (ses?.payment_status === "paid") { await markBufGroup(pend.id, ses.payment_intent); ({ data: its } = await db.from("buffet_items").select("*").eq("grp", g).order("code")); }
        else if (b.cancel && ses?.status === "open") { await stripe(`checkout/sessions/${pend.stripe_session}/expire`, {}).catch(() => {}); await dropBuf(pend.id); return j({ status: "peruttu" }); }
      }
      const st = (its ?? []).some((x: any) => x.status === "maksu") ? "maksu" : "aktiivinen";
      return j({ status: st, items: st === "maksu" ? [] : (its ?? []).map((x: any) => ({ kind: x.kind, variant: x.variant, name: x.name, code: x.code, left: x.uses_left, total: x.uses_total, expires: x.expires_at, price: +x.price, t: x.view_token, acct: !!x.acct, gift: !!x.gift, from: x.gift ? x.gift_from : null })) });
    }
    if (b.action === "buf_view") {
      const t = String(b.t || ""); if (!/^[0-9a-f]{64}$/.test(t)) return j({ error: "Passia ei löytynyt." }, 404);
      let { data: it } = await db.from("buffet_items").select("*").eq("view_token", t).maybeSingle();
      if (!it) return j({ error: "Passia ei löytynyt." }, 404);
      if (it.status === "maksu" && it.stripe_session && SK()) {
        const ses = await stripe("checkout/sessions/" + it.stripe_session).catch(() => null);
        if (ses?.payment_status === "paid") { await markBufGroup(it.id, ses.payment_intent); ({ data: it } = await db.from("buffet_items").select("*").eq("id", it.id).maybeSingle()); }
        else if (b.cancel && ses?.status === "open") { await stripe(`checkout/sessions/${it.stripe_session}/expire`, {}).catch(() => {}); await dropBuf(it.id); return j({ status: "peruttu" }); }
      }
      if (!it) return j({ status: "peruttu" });
      return j({ status: it.status, kind: it.kind, variant: it.variant, name: it.name, code: it.status === "aktiivinen" ? it.code : null, left: it.uses_left, total: it.uses_total, expires: it.expires_at, price: +it.price, guest: !!it.guest, acct: !!it.acct, gift: !!it.gift, from: it.gift ? it.gift_from : null });
    }
    if (b.action === "buf_me") {
      const u = await authUser(b.at); if (!u) return j({ error: "Kirjaudu sisään." }, 401);
      const em = String(u.email).toLowerCase(), S = await site();
      if (b.cancel && /^[0-9a-f-]{36}$/.test(String(b.cancel))) { const { data: r } = await db.from("buffet_items").select("id,stripe_session,status").eq("id", b.cancel).ilike("email", em.replace(/[%_]/g, "")).maybeSingle();
        if (r?.status === "maksu") { const ses = r.stripe_session && SK() ? await stripe("checkout/sessions/" + r.stripe_session).catch(() => null) : null; if (ses?.payment_status === "paid") await markBufGroup(r.id, ses.payment_intent); else { if (ses?.status === "open") await stripe(`checkout/sessions/${r.stripe_session}/expire`, {}).catch(() => {}); await dropBuf(r.id); } } }
      return j({ on: !!S.buffetPass?.on || em === OWNER_EMAIL, prices: await bufPrices(S), ...(await bufState(em)) });
    }
    if (b.action === "gift_buy") return await giftBuy(b);
    if (b.action === "gift_test") {
      const { data: t } = await db.from("settings").select("value").eq("key", "cron").maybeSingle();
      if (!t?.value?.token || b.token !== t.value.token) return j({ error: "Ei oikeuksia" }, 401);
      const exp = new Date(); exp.setFullYear(exp.getFullYear() + 1);
      const th = E.GIFT_THEMES[String(b.theme)] ? String(b.theme) : "joulu";
      await giftMails({ amount: 50, code: "MALA-TEST-0000", expires_at: exp.toISOString(), mode: "gift", buyer_name: "Matti Virtanen", buyer_email: OWNER_EMAIL, recipient_name: "Hardi", recipient_email: OWNER_EMAIL, message: "Hyvää joulua! Nautitaan pizzasta yhdessä.", theme: th }, true);
      return j({ ok: true });
    }
    if (b.action === "gift_check") {
      const code = s(b.code, 20).toUpperCase().replace(/\s+/g, "");
      if (!/^MALA-[A-Z0-9]{4}-[A-Z0-9]{4}$/.test(code)) return j({ error: "Tarkista koodi (muotoa MALA-XXXX-XXXX)" }, 400);
      const { data: g } = await db.from("gift_cards").select("balance,status,expires_at").eq("code", code).maybeSingle();
      if (!g || g.status === "maksu") return j({ error: "Lahjakorttia ei löydy. Tarkista koodi." }, 404);
      if (g.expires_at && Date.parse(g.expires_at) < Date.now()) return j({ error: "Lahjakortti on vanhentunut." }, 400);
      if (!(+g.balance > 0)) return j({ error: "Lahjakortin saldo on käytetty." }, 400);
      return j({ ok: true, code, balance: +g.balance, expires: g.expires_at });
    }
    if (b.action === "gift_status" || b.action === "gift_cancel") {
      const id = s(b.g, 40);
      if (!/^[0-9a-f-]{36}$/.test(id)) return j({ error: "Virheellinen" }, 400);
      let { data: g } = await db.from("gift_cards").select("id,status,stripe_session,amount,mode,recipient_email,buyer_email").eq("id", id).maybeSingle();
      if (g && g.status === "maksu" && g.stripe_session && SK()) {
        const ses = await stripe("checkout/sessions/" + g.stripe_session).catch(() => null);
        if (ses?.payment_status === "paid") { await markGiftPaid(id, ses.payment_intent); g.status = "aktiivinen"; }
        else if (b.action === "gift_cancel") { if (ses?.status === "open") await stripe(`checkout/sessions/${g.stripe_session}/expire`, {}).catch(() => {}); await dropGift(id); g = null; }
      }
      if (!g) return j({ status: "poistettu" });
      return j({ status: g.status, amount: +g.amount, to: g.mode === "gift" ? g.recipient_email : g.buyer_email, gift: g.mode === "gift" });
    }
    if (b.action === "rate") {
      const id = s(b.id, 40), e = s(b.e, 120).toLowerCase(), r = Math.round(+b.r);
      if (!/^[0-9a-f-]{36}$/.test(id) || !(r >= 1 && r <= 5)) return j({ error: "Virheellinen arvio" }, 400);
      const { data, error } = await db.from("orders").update({ rating: r, rating_note: s(b.t, 300) || null, rated_at: new Date().toISOString() }).eq("id", id).eq("email", e).eq("status", "luovutettu").is("rating", null).select("id");
      if (error) throw error;
      return data?.length ? j({ ok: true }) : j({ error: "Tilausta ei voi arvioida" }, 400);
    }
    if (b.action === "verify_send") { const r: any = await sendCode(s(b.e, 120).toLowerCase(), norm(s(b.p, 30))); return j(r.ok ? { ok: true } : { error: r.error }, r.ok ? 200 : r.st); }
    if (b.action === "first") {
      const c = await cfg(), pct = c.firstPct === 0 ? 0 : +c.firstPct || 15, L = loyOf(c), n = await orderCount(s(b.e, 120), s(b.p, 30), b.kind === "kuljetus" ? { a: s(b.a, 120), apt: s(b.apt, 30), z: s(b.z, 10), dv: devId(b.dv) } : { dv: devId(b.dv) }), D = discountFor(n, pct, L);
      return j({ first: n === 0 && pct > 0, pct, count: Math.max(0, n), every: L.every, loyPct: L.pct, loy: D.loy });
    }
    if (b.action === "popular") {
      const since = new Date(Date.now() - 60 * 864e5).toISOString();
      const { data } = await db.from("orders").select("items").gte("created_at", since).neq("status", "peruttu").limit(3000);
      const skip = ["Päivän pizza", "Paketti", "Tarjous", "Dipit ja juomat", "Lisukkeet"], cnt: Record<string, number> = {};
      for (const o of data ?? []) for (const i of (Array.isArray(o.items) ? o.items : [])) {
        if (!i || !i.c || !i.n || skip.includes(i.c) || i.n === "Oma valinta") continue;
        const k = i.c + "\u0001" + i.n; cnt[k] = (cnt[k] || 0) + (+i.q || 1);
      }
      const items = Object.entries(cnt).sort((a, b) => b[1] - a[1]).slice(0, 8).map(([k, q]) => { const [c, n] = k.split("\u0001"); return { c, n, q }; });
      return j({ items });
    }
    if (b.action === "ref_check") {
      const R = await refOwner(s(b.code, 12), s(b.e, 120).toLowerCase(), s(b.p, 30));
      return j(R ? { ok: true, name: R.name, eur: REF_EUR, min: REF_MIN } : { ok: false });
    }
    if (b.action === "kp_info") {
      const { data: k } = await db.from("bonus_coupons").select("eur,used_at,expires_at,src_order").eq("code", s(b.kp, 12).toUpperCase()).eq("kind", "kiitos").maybeSingle();
      if (!k || k.used_at || (k.expires_at && new Date(k.expires_at).getTime() < Date.now())) return j({ ok: false, used: !!k?.used_at });
      let items: any[] = [];
      if (k.src_order) { const { data: so } = await db.from("orders").select("items").eq("no", k.src_order).maybeSingle(); items = (so?.items || []).map((i: any) => ({ c: i.c, n: i.n, q: i.q, opt: i.opt, m: i.m })); }
      return j({ ok: true, eur: +k.eur, min: +k.eur * BONUS.minMul, exp: k.expires_at, items });
    }
    if (b.action === "buf_gift_test") {
      const { data: t } = await db.from("settings").select("value").eq("key", "cron").maybeSingle();
      if (!t?.value?.token || b.token !== t.value.token) return j({ error: "Ei oikeuksia" }, 401);
      const exp = new Date(); exp.setMonth(exp.getMonth() + 6);
      const base = { email: OWNER_EMAIL, name: "Zahra", buyer_email: OWNER_EMAIL, gift_from: "Matti Virtanen", gift_msg: "Hyvää joulua! Nauti hyvistä lounaista Malakaissa.", gift: true, expires_at: exp.toISOString() };
      await bufGiftMails([{ ...base, kind: "passi", variant: "10", uses_total: 10, price: 120, code: "PTESTI1" }, { ...base, kind: "lippu", variant: "arki", uses_total: 1, price: 13.7, code: "BTESTI2" }], true);
      return j({ ok: true });
    }
    if (b.action === "kp_test") {
      const { data: t } = await db.from("settings").select("value").eq("key", "cron").maybeSingle();
      if (!t?.value?.token || b.token !== t.value.token) return j({ error: "Ei oikeuksia" }, 401);
      const exp = new Date(Date.now() + KIITOS.days * 864e5), o = { name: "Testi Asiakas", email: OWNER_EMAIL, kind: "nouto", no: 0 };
      if (b.which === "muistutus") await kpReminder({ email: OWNER_EMAIL, eur: KIITOS.eur, code: "KTESTI", src_order: 0, expires_at: new Date(Date.now() + 40 * 3600e3).toISOString() }, true);
      else await reviewMail(o, exp, true, "KTESTI");
      return j({ ok: true });
    }
    if (b.action === "cards" || b.action === "card_del") {
      const u = await authUser(b.at); if (!u) return j({ error: "Kirjaudu sisään." }, 401);
      const cid = await stripeCust(String(u.email).toLowerCase(), false);
      if (!cid) return j({ ok: true, cards: [] });
      if (b.action === "card_del") {
        const pm = await stripe("payment_methods/" + encodeURIComponent(s(b.id, 80))).catch(() => null);
        if (!pm || pm.customer !== cid) return j({ error: "Korttia ei löydy." }, 404);
        await stripe(`payment_methods/${pm.id}/detach`, {});
      }
      const L = await stripe(`customers/${cid}/payment_methods?type=card&limit=10`);
      return j({ ok: true, cards: (L.data || []).map((p: any) => ({ id: p.id, brand: p.card?.display_brand || p.card?.brand || "kortti", last4: p.card?.last4, m: p.card?.exp_month, y: p.card?.exp_year })) });
    }
    if (b.action === "me") {
      const u = await authUser(b.at); if (!u) return j({ error: "Kirjaudu sisään." }, 401);
      const em = String(u.email).toLowerCase();
      let { data: c } = await db.from("customers").select("ref_code,ref_count,bday").eq("email", em).maybeSingle();
      if (!c) {
        const md: any = u.user_metadata || {};
        await db.from("customers").insert({ email: em, name: s(md.name, 80) || null, phone: md.phone ? norm(s(md.phone, 30)) : null, points: 0 });
        ({ data: c } = await db.from("customers").select("ref_code,ref_count,bday").eq("email", em).maybeSingle());
      }
      const refOk = await hasDone(em);
      return j({ ref: refOk ? (c?.ref_code || "") : "", refOk, refN: c?.ref_count || 0, bday: c?.bday || null, eur: REF_EUR, min: REF_MIN });
    }
    if (b.action === "bday_set") {
      const u = await authUser(b.at); if (!u) return j({ error: "Kirjaudu sisään." }, 401);
      const md = s(b.md, 5), m = md.match(/^(\d{2})-(\d{2})$/);
      if (!m || +m[1] < 1 || +m[1] > 12 || +m[2] < 1 || +m[2] > new Date(2024, +m[1], 0).getDate()) return j({ error: "Tarkista päivä ja kuukausi." }, 400);
      const em = String(u.email).toLowerCase();
      const { data: c } = await db.from("customers").select("bday").eq("email", em).maybeSingle();
      if (c?.bday && c.bday !== md) return j({ error: "Syntymäpäivä on jo tallennettu. Jos se on väärin, soita 045 353 7000." }, 400);
      if (!c) { const mt: any = u.user_metadata || {}; await db.from("customers").insert({ email: em, name: s(mt.name, 80) || null, phone: mt.phone ? norm(s(mt.phone, 30)) : null, points: 0, bday: md }); }
      else await db.from("customers").update({ bday: md }).eq("email", em);
      return j({ ok: true, bday: md });
    }
    if (b.action === "coupon_mails") {
      const { data: t } = await db.from("settings").select("value").eq("key", "cron").maybeSingle();
      if (!t?.value?.token || b.token !== t.value.token) return j({ error: "Ei oikeuksia" }, 401);
      return j({ sent: await couponMails(), kp_remind: await sendKpReminders() });
    }
    if (b.action === "card_save_test") {
      const { data: t } = await db.from("settings").select("value").eq("key", "cron").maybeSingle();
      if (!t?.value?.token || b.token !== t.value.token) return j({ error: "Ei oikeuksia" }, 401);
      const cid = await stripeCust("korttitesti@malakairavintola.fi", true);
      const ses = await stripe("checkout/sessions", { mode: "payment", locale: "fi", customer: cid!, "saved_payment_method_options[payment_method_save]": "enabled",
        "line_items[0][quantity]": "1", "line_items[0][price_data][currency]": "eur", "line_items[0][price_data][unit_amount]": "100",
        "line_items[0][price_data][product_data][name]": "Korttitallennuksen testi", success_url: SITE + "/tili.html", cancel_url: SITE + "/tili.html" });
      await stripe(`checkout/sessions/${ses.id}/expire`, {}).catch(() => {});
      return j({ ok: true, customer: cid, session: ses.id, save: ses.saved_payment_method_options });
    }
    if (b.action === "stripe_pm") {
      const { data: t } = await db.from("settings").select("value").eq("key", "cron").maybeSingle();
      if (!t?.value?.token || b.token !== t.value.token) return j({ error: "Ei oikeuksia" }, 401);
      const d = await stripe("payment_method_configurations?limit=10");
      const keys = ["card", "mobilepay", "apple_pay", "google_pay", "link", "klarna", "paypal", "revolut_pay", "sepa_debit", "amazon_pay"];
      return j({ live: SK().startsWith("sk_live") || SK().startsWith("rk_live"), configs: (d.data ?? []).map((c: Record<string, any>) => ({ name: c.name, default: c.is_default, active: c.active,
        methods: Object.fromEntries(keys.filter((k) => c[k]).map((k) => [k, { on: c[k].display_preference?.value, available: c[k].available }])) })) });
    }
    if (b.action === "buf_remind" || b.action === "buf_remind_test") {
      const { data: t } = await db.from("settings").select("value").eq("key", "cron").maybeSingle();
      if (!t?.value?.token || b.token !== t.value.token) return j({ error: "Ei oikeuksia" }, 401);
      return j({ sent: await bufRemind(b.action === "buf_remind_test") });
    }
    if (b.action === "buf_test") {
      const { data: t } = await db.from("settings").select("value").eq("key", "cron").maybeSingle();
      if (!t?.value?.token || b.token !== t.value.token) return j({ error: "Ei oikeuksia" }, 401);
      const exp = new Date(); exp.setMonth(exp.getMonth() + 6);
      await bufMails({ kind: "passi", variant: "10", email: OWNER_EMAIL, name: "Zahra", price: 120, points: 120, uses_total: 10, code: "P9X1D4M", reward: false, expires_at: exp.toISOString() }, true);
      return j({ ok: true, to: OWNER_EMAIL });
    }
    if (b.action === "review_test") {
      const { data: t } = await db.from("settings").select("value").eq("key", "cron").maybeSingle();
      if (!t?.value?.token || b.token !== t.value.token) return j({ error: "Ei oikeuksia" }, 401);
      await reviewMail({ no: 1234, name: "Zahra", email: OWNER_EMAIL, kind: "nouto" }, new Date(Date.now() + KIITOS.days * 864e5), true);
      return j({ ok: true, to: OWNER_EMAIL });
    }
    if (b.action === "weekly_report" || b.action === "weekly_report_test") {
      const { data: t } = await db.from("settings").select("value").eq("key", "cron").maybeSingle();
      if (!t?.value?.token || b.token !== t.value.token) return j({ error: "Ei oikeuksia" }, 401);
      return j(await weeklyReport(b.action === "weekly_report_test"));
    }
    if (b.action === "review_asks" || b.action === "review_ask_test") {
      const { data: t } = await db.from("settings").select("value").eq("key", "cron").maybeSingle();
      if (!t?.value?.token || b.token !== t.value.token) return j({ error: "Ei oikeuksia" }, 401);
      if (b.action === "review_ask_test") { await reviewAskMail({ no: 1234, name: "Hardi", email: OWNER_EMAIL, kind: "nouto" }, true); return j({ ok: true, to: OWNER_EMAIL }); }
      return j({ sent: await sendReviewAsks() });
    }
    if (b.action === "track") {
      const id = s(b.t, 40);
      if (!/^[0-9a-f-]{36}$/.test(id)) return j({ error: "Virheellinen tilaus" }, 400);
      const { data: o } = await db.from("orders").select("no,created_at,kind,want,items,total,status,eta,reason,handled_at,done_at").eq("id", id).maybeSingle();
      if (!o || o.status === "maksu") return j({ error: "Tilausta ei löytynyt" }, 404);
      return j({ no: o.no, created_at: o.created_at, handled_at: o.handled_at, done_at: o.done_at, kind: o.kind, want: o.want, status: o.status, eta: o.eta, reason: o.status === "peruttu" ? o.reason : null, total: +o.total, items: (o.items || []).map((i: any) => { const u = E.imgFor(i.n, i.c, i.opt), k = u.includes("/m-") ? u.split("/m-").pop()!.replace(/\.jpg$/, "") : ""; return { c: i.c, q: i.q, n: i.n, opt: i.opt || "", m: i.m || "", img: k }; }) });
    }
    if (b.action === "reviews") {
      const { data: t } = await db.from("settings").select("value").eq("key", "cron").maybeSingle();
      if (!t?.value?.token || b.token !== t.value.token) return j({ error: "Ei oikeuksia" }, 401);
      return j({ sent: await sendReviews() });
    }
    if (b.action === "reserve") {
      const r = { name: s(b.n, 80), email: s(b.e, 120).toLowerCase(), phone: s(b.p, 30), guests: Math.min(Math.max(+b.g || 2, 1), 30),
        date: s(b.d, 10), time: s(b.t, 5), note: s(b.m, 300), source: "verkko" };
      if (!r.name || !r.phone || !/^\S+@\S+\.\S+$/.test(r.email) || !/^\d{4}-\d{2}-\d{2}$/.test(r.date) || !/^\d{2}:\d{2}$/.test(r.time))
        return j({ error: "Täytä kaikki kentät" }, 400);
      if (r.date < today()) return j({ error: "Päivämäärä on menneisyydessä" }, 400);
      { const CL: any = (await site()).closed || {}; if (CL[r.date]) return j({ error: `Olemme suljettuina ${fd(r.date)} (${CL[r.date]}). Valitse toinen päivä.` }, 400); }
      const { error } = await db.from("reservations").insert(r);
      if (error) throw error;
      const when = `${fd(r.date)} klo ${r.time}`;
      const ownerTxt = `Uusi pöytävaraus odottaa hyväksyntää\n\nNimi: ${r.name}\nAika: ${when}\nHenkilöitä: ${r.guests}\nPuhelin: ${r.phone}\nSähköposti: ${r.email}` +
        (r.note ? `\nToiveet: ${r.note}` : "") + `\n\nHyväksy tai peru varaus ylläpidossa:\n${SITE}/admin.html`;
      const jobs: Promise<unknown>[] = [
        mail(OWNER_EMAIL, `Uusi varaus: ${r.name}, ${when}, ${r.guests} hlö`, ownerTxt, r.email),
        sms(OWNER_PHONE, `Uusi pöytävaraus: ${r.name}, ${r.guests} hlö, ${when}. Hyväksy: ${SITE}/admin.html`),
        mail(r.email, "Varauspyyntösi on vastaanotettu",
          `Hei ${r.name}!\n\nKiitos varauksestasi. Olemme vastaanottaneet pöytävarauspyyntösi:\n${when}, ${r.guests} hlö.\n\nSaat vielä erillisen vahvistuksen, kun olemme käsitelleet varauksen.\n\nMalakai Ravintola\nTampereentie 414, 33880 Lempäälä\n045 353 7000`),
      ];
      if (b.news) jobs.push(Promise.resolve(db.from("subscribers").upsert({ email: r.email, name: r.name }, { onConflict: "email" })));
      await Promise.allSettled(jobs);
      return j({ ok: true });
    }
    if (b.action === "subscribe") {
      const email = s(b.e, 120).toLowerCase();
      if (!/^\S+@\S+\.\S+$/.test(email)) return j({ error: "Virheellinen sähköposti" }, 400);
      const { error } = await db.from("subscribers").upsert({ email, name: s(b.n, 80) || null }, { onConflict: "email" });
      if (error) throw error;
      await Promise.allSettled([mail(email, "Tervetuloa Malakai Ravintolan uutiskirjeen tilaajaksi",
        "Kiitos tilauksesta! Saat jatkossa tarjouksemme ja uutiset sähköpostiisi.\n\nVoit perua tilauksen vastaamalla tähän viestiin.\n\nMalakai Ravintola, Tampereentie 414, Lempäälä")]);
      return j({ ok: true });
    }
    return j({ error: "Tuntematon toiminto" }, 400);
  } catch (_e) {
    return j({ error: "Palvelinvirhe" }, 500);
  }
});
