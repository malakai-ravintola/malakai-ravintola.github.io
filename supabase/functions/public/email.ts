// Malakai Ravintola – sähköpostipohja (sama tiedosto public- ja admin-funktioissa)
export const SITE = "https://malakairavintola.fi";
const IMG = SITE + "/media/email/";
const Y = "#E3A51C", R = "#B3121F", INK = "#0B0B0B", MUT = "#6B6660", LINE = "#ECE8E1";
export const esc = (t: unknown) => String(t ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]!));
export const eur = (n: number) => Number(n || 0).toFixed(2).replace(".", ",") + " €";
const MAP: Record<string, string> = {"Tropicana": "tropicana-uusi", "Kebab Pizza": "kebab-uusi", "Mexicana": "mexicana", "Americano": "americano-v2", "Mamma Mia": "mammamia-v2", "Julia": "julia-v2", "Dillinger": "dillinger", "Inferno Pizza": "inferno", "Romeo": "romeo", "Pepperoni Pizza": "pepperoni", "Pekoniburgeri": "pekoniburgeri", "Kana-pesto": "kana-pesto-v3", "Chicken Hawai": "chicken-hawai", "Mio Special": "mio-special", "Rolex": "rolex", "Pekoni kebabrulla": "rulla-pekoni-aura", "Aurarulla": "rulla-pekoni-aura", "Kanarulla": "rulla-pekoni-aura", "Kana aurarulla": "rulla-kuva", "Opera Special": "opera", "Barbeque": "bbq", "Margarita Mozzarella": "margarita-uusi", "Oma valinta": "oma", "Kebab ranskalaisilla": "kebab-ranskalaiset", "Rullakebab": "kebabrulla", "Calzone aurajuustolla": "calzone-aura-v3", "Kebab riisillä": "kebab-riisi", "Kana ranskalaisilla": "kana-ranskalaiset", "Kebabsalaatti": "kebabsalaatti", "Iskender": "iskender", "Kanasalaatti": "kanasalaatti", "Kana riisillä": "kana-riisi", "Malakai Special": "malakai-special", "Ranskalaiset": "ranskalaiset", "Ristikkoperunat": "ristikko-v3", "Kierreperunat": "kierre", "Crispers-ranskanperunat": "crispers", "Bataattiranskalaiset": "bataatti", "Mozzarellatikut 5 kpl": "mozzarellatikut", "Kananugetit 5 kpl": "nugetit", "Kanakori": "kanakori", "Sipulirenkaat": "sipulirenkaat", "Dippi": "dipit", "Pitakebab": "pitakebab-uusi", "Kanapita": "pita", "Kana lohkoperunoilla": "kana-lohko", "Kana ristikkoperunoilla": "kana-ristikko-v3", "Kebab ristikkoperunoilla": "kebab-ristikko-uusi", "Kebab lohkoperunoilla": "kebab-lohko", "Hotwings-ateria": "wings", "Finlandia": "finlandia", "Vegetariana": "vegetariana", "Tonnikala Pizza": "tonnikala-v2", "Juoma 0,33 l": "juomat-033", "Juoma 0,5 l": "juomat-05", "Juoma 1,5 l": "juomat-15"};
const PACK: Record<string, string> = {"Perhepizza-tarjous": "mammamia-v2", "Kaveripaketti": "kaveripaketti-033", "Ateria 1 · Oma pizza": "oma", "Ateria 2 · Kebab": "kebab-ranskalaiset", "Ateria 3 · Hot wings": "wings-ateria"};
export function imgFor(n: string, c = "", opt = "") {
  const pz = c === "Paketti" && /^Perhepizza/.test(n) ? /Pizzat: ([^·,]+?)\s*(·|$)/.exec(String(opt || "")) : null;
  const k = c === "Paketti" ? ((pz && MAP[pz[1]]) || PACK[n] || "tarjous-3-pizzaa") : c === "Tarjous" ? "tarjous-3-pizzaa" : MAP[n] || (/rulla$/i.test(n) ? "rulla" : /^Sticky Fingers/.test(n) ? "sticky" : /^Hot ?wings/i.test(n) ? "wings-v3" : /burgeri$/i.test(n) ? "burgeri"
    : c === "Lisukkeet" ? "kat-lisukkeet2" : "");
  return k ? IMG + "m-" + k + ".jpg" : IMG + "tuote.jpg";
}
export function itemsHtml(items: any[]) {
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse">` + items.map((i) => `
<tr><td style="padding:12px 0;border-bottom:1px solid ${LINE};width:72px;vertical-align:middle"><img src="${imgFor(i.n, i.c, i.opt)}" width="60" height="60" alt="" style="display:block;width:60px;height:60px;border-radius:12px;border:0"></td>
<td style="padding:12px 12px;border-bottom:1px solid ${LINE};vertical-align:middle;font:15px/1.35 Arial,Helvetica,sans-serif;color:${INK}"><b>${esc(i.q)} × ${esc(i.n)}</b>${i.opt ? `<br><span style="font-size:13px;color:${MUT}">${esc(i.opt)}</span>` : ""}${i.m ? `<br><span style="font-size:13px;color:#9A6A00">Toive: ${esc(i.m)}</span>` : ""}</td>
<td style="padding:12px 0;border-bottom:1px solid ${LINE};vertical-align:middle;text-align:right;white-space:nowrap;font:bold 15px Arial,Helvetica,sans-serif;color:${INK}">${i.unit != null ? eur(i.unit * i.q) : ""}</td></tr>`).join("") + `</table>`;
}
export function sumHtml(rows: [string, string, string?][]) {
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-top:8px">` + rows.map(([a, b, k]) => {
    const big = k === "tot", small = k === "small", disc = k === "disc";
    const st = big ? `font:bold 18px Arial,Helvetica,sans-serif;color:${INK};padding:10px 0 4px;border-top:2px solid ${INK}` : `font:${small ? "13px" : "15px"} Arial,Helvetica,sans-serif;color:${disc ? "#1F8A4C" : small ? MUT : INK};padding:4px 0`;
    return `<tr><td style="${st}">${esc(a)}</td><td style="${st};text-align:right;white-space:nowrap">${esc(b)}</td></tr>`;
  }).join("") + `</table>`;
}
export function steps(st: number, del: boolean) {
  const l = ["Vastaanotettu", "Hyväksytty", del ? "Matkalla" : "Valmis", del ? "Perillä" : "Noudettu"];
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:18px 0 6px"><tr>` + l.map((t, i) =>
    `<td style="width:25%;padding:0 3px;vertical-align:top"><div style="height:6px;border-radius:3px;background:${i <= st ? Y : "#E2DED6"}"></div><div style="font:${i <= st ? "bold " : ""}12px Arial,Helvetica,sans-serif;color:${i <= st ? INK : "#9C968E"};text-align:center;padding-top:6px">${t}</div></td>`).join("") + `</tr></table>`;
}
export const infoBox = (rows: [string, string][]) => `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#FAF8F4;border:1px solid ${LINE};border-radius:12px;margin:18px 0">` +
  rows.map(([a, b], i) => `<tr><td style="padding:10px 16px;${i ? `border-top:1px solid ${LINE};` : ""}font:13px Arial,Helvetica,sans-serif;color:${MUT};width:38%">${esc(a)}</td><td style="padding:10px 16px;${i ? `border-top:1px solid ${LINE};` : ""}font:bold 14px Arial,Helvetica,sans-serif;color:${INK}">${esc(b)}</td></tr>`).join("") + `</table>`;
export const btn = (href: string, t: string, alt = false) => `<a href="${href}" style="display:inline-block;background:${alt ? "#ffffff" : R};color:${alt ? INK : "#ffffff"};border:${alt ? `1.5px solid ${INK}` : `1.5px solid ${R}`};text-decoration:none;font:bold 15px Arial,Helvetica,sans-serif;padding:13px 24px;border-radius:999px;margin:4px 6px 4px 0">${t}</a>`;
export const big = (t: string, sub = "") => `<div style="background:${INK};border-radius:14px;padding:18px 20px;margin:18px 0;text-align:center"><div style="font:bold 12px Arial,Helvetica,sans-serif;letter-spacing:2px;color:${Y};text-transform:uppercase">${esc(sub)}</div><div style="font:bold 34px Arial,Helvetica,sans-serif;color:#ffffff;padding-top:4px">${esc(t)}</div></div>`;
// Lahjakortti sähköpostiin: musta kortti, kultainen kehys, summa ja koodi
// Lahjakortin teemat: tausta, korostus, kehys ja tervehdys (sama kuin nettisivun esikatselussa)
export const GIFT_THEMES: Record<string, { bg: string; bg2: string; ac: string; fr: string; sub: string; hi: string }> = {
  klassinen: { bg: "#0b0b0b", bg2: "#2a2112", ac: "#E3A51C", fr: "#6b5320", sub: "#cfc6b8", hi: "" },
  joulu: { bg: "#0f2a1e", bg2: "#1f3d26", ac: "#E3B341", fr: "#5e6b33", sub: "#d7e3d6", hi: "Hyvää joulua" },
  synttarit: { bg: "#2a1030", bg2: "#3f1e3a", ac: "#F2B84B", fr: "#6e4a3c", sub: "#eadbe8", hi: "Paljon onnea" },
  kiitos: { bg: "#4a1f12", bg2: "#5e3020", ac: "#EBC88E", fr: "#8a6447", sub: "#f0dfca", hi: "Kiitos" },
  ystavalle: { bg: "#4a0f1a", bg2: "#5e2430", ac: "#F0B6A8", fr: "#8a5058", sub: "#f3d9d4", hi: "Sinulle" },
  pizza: { bg: "#7e1912", bg2: "#962c1c", ac: "#F6D58E", fr: "#b0703e", sub: "#f8e3c8", hi: "Pizzaa sinulle" },
};
// Sähköpostin lahjakortti oikean kortin mittasuhteissa (85,6 × 54), taulukoilla jotta näkyy oikein Outlookissa ja Gmailissa
export const giftCard = (amt: string, code: string, exp: string, msg = "", from = "", theme = "klassinen", to = "") => {
  const T = GIFT_THEMES[theme] || GIFT_THEMES.klassinen, num = esc(String(amt).replace(/,00/, "").replace(/\s*€\s*$/, "")), F = "Arial,Helvetica,sans-serif", G = "Georgia,'Times New Roman',serif";
  const mid = (T.hi ? `<div style="font:italic 20px/1.2 ${G};color:#ffffff;padding-bottom:2px">${esc(T.hi)}</div>` : "")
    + `<div style="font:normal 54px/1 ${G};color:#ffffff;letter-spacing:-1px">${num}<span style="font:normal 22px ${G};color:${T.ac};vertical-align:top;padding-left:3px;line-height:30px">€</span></div>`
    + `<div style="font:bold 9px/1.4 ${F};letter-spacing:2px;color:${T.sub};text-transform:uppercase;padding-top:6px">${to ? "Sinulle, " + esc(to) : "Tampereentie 414 · Lempäälä"}</div>`
    + (msg ? `<div style="font:italic 13px/1.4 ${G};color:${T.sub};padding-top:6px">“${esc(msg)}”${from ? ` <span style="font:11px ${F};color:${T.sub}">– ${esc(from)}</span>` : ""}</div>` : "");
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:20px 0"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="width:100%;max-width:400px;border-collapse:separate"><tr><td bgcolor="${T.bg}" style="background:${T.bg};background-image:linear-gradient(135deg,${T.bg2} 0%,${T.bg} 55%);border:2px solid ${T.ac};border-radius:18px;padding:7px;box-shadow:0 14px 30px rgba(0,0,0,.35)">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border:1px solid ${T.fr};border-radius:13px;border-collapse:separate"><tr><td style="padding:14px 14px 4px" valign="top">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>
<td align="left" valign="top"><div style="font:normal 22px/1 ${G};color:#ffffff">Malakai</div><div style="font:bold 8px/1 ${F};letter-spacing:4px;color:${T.ac};padding-top:5px">RAVINTOLA</div></td>
<td align="right" valign="top"><div style="display:inline-block;border-top:1px solid ${T.ac};padding-top:5px;font:bold 9px/1 ${F};letter-spacing:4px;color:${T.ac}">LAHJAKORTTI</div></td>
</tr></table></td></tr>
<tr><td align="center" style="padding:6px 14px 10px">${mid}</td></tr>
<tr><td style="padding:4px 14px 14px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>
<td align="left" valign="bottom"><span style="display:inline-block;border:1px solid ${T.ac};border-radius:8px;padding:6px 8px;background:rgba(0,0,0,.25);font:bold 12px/1 'Courier New',Courier,monospace;letter-spacing:1px;color:#ffffff;white-space:nowrap">${esc(code)}</span></td>
<td align="right" valign="bottom" style="padding-left:8px;font:bold 8px/1.6 ${F};letter-spacing:1px;color:${T.sub};text-transform:uppercase">Voimassa<br>${esc(exp)} asti</td>
</tr></table></td></tr></table></td></tr></table></td></tr></table>`;
};
export const p = (t: string) => `<p style="margin:0 0 14px;font:16px/1.55 Arial,Helvetica,sans-serif;color:${INK}">${t}</p>`;
export const textToHtml = (t: string) => esc(t).split(/\n{2,}/).map((x) => p(x.replace(/\n/g, "<br>"))).join("");
export function shell(o: { pre: string; tag?: string; title: string; body: string; foot?: string }) {
  return `<!DOCTYPE html><html lang="fi"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light only"><title>${esc(o.title)}</title></head>
<body style="margin:0;padding:0;background:#F3F1EC">
<div style="display:none;max-height:0;overflow:hidden;opacity:0">${esc(o.pre)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#F3F1EC"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;background:#ffffff;border-radius:18px;overflow:hidden">
<tr><td style="background:${INK};padding:22px 28px;border-bottom:4px solid ${Y}">
<table role="presentation" cellpadding="0" cellspacing="0"><tr><td style="vertical-align:middle"><a href="${SITE}"><img src="${IMG}logo.png" width="56" height="56" alt="Malakai Ravintola" style="display:block;border:0;border-radius:50%"></a></td>
<td style="vertical-align:middle;padding-left:14px"><div style="font:26px Georgia,'Times New Roman',serif;color:#ffffff;line-height:1">Malakai</div><div style="font:bold 10px Arial,Helvetica,sans-serif;letter-spacing:5px;color:#D9D9D9;padding-top:5px">RAVINTOLA</div></td></tr></table></td></tr>
<tr><td style="padding:30px 28px 10px">
${o.tag ? `<div style="display:inline-block;background:${Y};color:${INK};font:bold 11px Arial,Helvetica,sans-serif;letter-spacing:1.5px;text-transform:uppercase;padding:5px 12px;border-radius:999px;margin-bottom:14px">${esc(o.tag)}</div>` : ""}
<h1 style="margin:0 0 14px;font:normal 28px/1.2 Georgia,'Times New Roman',serif;color:${INK}">${o.title}</h1>
${o.body}
</td></tr>
<tr><td style="padding:10px 28px 26px">${o.foot ?? ""}</td></tr>
<tr><td style="background:${INK};padding:22px 28px;font:13px/1.6 Arial,Helvetica,sans-serif;color:#BDBDBD">
<b style="color:#ffffff">Malakai Ravintola</b><br>Tampereentie 414, 33880 Lempäälä<br><a href="tel:+358453537000" style="color:${Y};text-decoration:none">045 353 7000</a> · <a href="${SITE}" style="color:${Y};text-decoration:none">malakairavintola.fi</a>
<div style="padding-top:10px"><a href="${SITE}/tilaa.html" style="color:#ffffff">Tilaa netistä</a> &nbsp;·&nbsp; <a href="${SITE}/tili.html" style="color:#ffffff">Oma tili</a></div></td></tr>
</table></td></tr></table></body></html>`;
}
// Tilauksen yhteenveto (rivit + summat)
export function orderSummary(o: any) {
  const vat = Math.round(o.total * 13.5 / 113.5 * 100) / 100, del = o.kind === "kuljetus";
  const rows: [string, string, string?][] = [["Välisumma", eur(o.subtotal)]];
  if (+o.fee) rows.push(["Kuljetus", eur(o.fee)]);
  if (+o.discount) rows.push([o.discount_note || "Alennus", "−" + eur(o.discount), "disc"]);
  rows.push(["Yhteensä", eur(o.total), "tot"], [`josta ALV 13,5 %`, eur(vat), "small"]);
  if (+o.gift_amt) rows.push(["Lahjakortilla", "−" + eur(o.gift_amt), "disc"]);
  rows.push(["Maksutapa", o.pay === "lahjakortti" ? "Lahjakortti" : o.pay === "netti" ? (+o.gift_amt ? `Loput ${eur(o.total - o.gift_amt)} maksettu netissä` : "Maksettu netissä") : `${o.pay === "kateinen" ? "Käteisellä" : "Kortilla"} ${del ? "toimitettaessa" : "noudettaessa"}`, "small"]);
  return itemsHtml(o.items || []) + sumHtml(rows);
}
