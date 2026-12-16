// 語音／文字快速記帳：把「今天鼠寶支付晚餐費用100元」解析成一筆帳，再開啟記帳表單讓你確認（不會直接寫入）。
// 規則與舊版 Streamlit 的 parse_voice_text 相同。語音請用 iPhone 鍵盤上的麥克風聽寫，或 Siri 捷徑開啟 ?voice=文字 的網址。
import { cnToInt, parseAmount } from "../math.js";
import { pad } from "../utils.js";

const CN = "零〇一二兩三四五六七八九十百千萬";
const EXP_RULES = [
  ["餐", ["早餐", "午餐", "晚餐", "宵夜", "早午餐", "吃", "飯", "餐", "飲料", "咖啡", "便當", "麵", "點心", "麥當勞", "手搖", "火鍋"]],
  ["交通", ["捷運", "公車", "計程車", "加油", "油錢", "停車", "高鐵", "火車", "uber", "交通", "機票", "車票"]],
  ["日用", ["日用", "衛生紙", "洗衣", "清潔", "家具", "雜貨", "超市", "全聯", "costco", "好市多", "家樂福", "洗髮", "牙膏", "充電器", "電器", "家電", "線材", "配件", "電池", "燈泡", "收納", "鍋", "碗", "3c", "手機殼", "延長線"]],
  ["水電", ["水費", "電費", "瓦斯", "網路費", "電信", "手機費", "房租", "管理費"]],
  ["娛樂", ["電影", "遊戲", "旅遊", "唱歌", "娛樂", "訂閱", "netflix", "演唱會", "門票"]],
  ["醫療", ["看醫生", "藥", "牙醫", "掛號", "診所", "醫院", "醫療", "健檢"]],
];
const INC_RULES = [
  ["薪資", ["薪水", "薪資", "月薪", "發薪"]], ["獎金", ["獎金", "紅包", "年終", "禮金"]],
  ["投資", ["股利", "股息", "投資", "利息", "配息"]], ["兼職", ["兼職", "副業", "接案", "外快"]],
];
const INC_WORDS = ["收入", "薪水", "薪資", "獎金", "紅包", "領到", "收到", "賺", "進帳", "股利", "股息", "利息", "入帳"];

function pickCategory(cats, rules, text) {
  const low = text.toLowerCase();
  for (const [frag, kws] of rules) if (kws.some((k) => low.includes(k))) { const c = cats.find((x) => x.includes(frag)); if (c) return c; }
  return cats.find((c) => c.includes("其他")) || cats[0] || "";
}
const ymd = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export function parseVoiceText(text, members, expCats, incCats, today = new Date()) {
  const raw = String(text || "").trim();
  let work = raw.replace(/，/g, " ").replace(/,/g, "").replace(/。/g, " ");
  const notes = [];
  const ago = (n) => { const d = new Date(today.getFullYear(), today.getMonth(), today.getDate() - n); return d; };

  // 日期
  let d = new Date(today.getFullYear(), today.getMonth(), today.getDate()), span = null;
  const m1 = /(\d{1,2})\s*月\s*(\d{1,2})\s*[日號号]/.exec(work);
  const m2 = /(^|[^\d])(\d{1,2})\s*[/／]\s*(\d{1,2})(?!\d)/.exec(work);
  if (work.includes("大前天")) { d = ago(3); span = "大前天"; }
  else if (work.includes("前天")) { d = ago(2); span = "前天"; }
  else if (work.includes("昨天") || work.includes("昨日")) { d = ago(1); span = work.includes("昨天") ? "昨天" : "昨日"; }
  else if (work.includes("今天") || work.includes("今日")) { span = work.includes("今天") ? "今天" : "今日"; }
  else if (m1 || m2) {
    const mo = m1 ? Number(m1[1]) : Number(m2[2]), da = m1 ? Number(m1[2]) : Number(m2[3]);
    const t = new Date(today.getFullYear(), mo - 1, da);
    if (t.getMonth() === mo - 1 && t.getDate() === da) { d = t; span = m1 ? m1[0] : m2[0].replace(/^[^\d]/, ""); }
    else notes.push("日期看不懂，已用今天");
  }
  if (span) work = work.replace(span, " ");

  // 金額
  let amount = null, amtSpan = null;
  const NUM = `(?:\\d+(?:\\.\\d+)?|[${CN}]+)`;
  const OP = "(?:\\+|＋|加上|加|-|－|減去|减去|減|减|\\*|＊|×|乘以|乘|÷|／|/|除以|除|[xX](?=\\s*\\d))";
  const mExpr = new RegExp(`[$＄]?\\s*${NUM}(?:\\s*${OP}\\s*${NUM})+\\s*(?:元|塊|块|圓|圆)?`).exec(work);
  if (mExpr) { const v = parseAmount(mExpr[0]); if (v && v > 0) { amount = v; amtSpan = mExpr[0]; } }
  if (!amtSpan) {
    const ma = /(?:NT)?\s*[$＄]\s*(\d+(?:\.\d+)?)/.exec(work) || /(\d+(?:\.\d+)?)\s*(?:元|塊|块|圓|圆|NT\$?|台幣)/.exec(work);
    if (ma) { amount = parseFloat(ma[1]); amtSpan = ma[0]; }
    else {
      const mc = new RegExp(`([${CN}]+)\\s*(?:元|塊|块|圓|圆)`).exec(work);
      if (mc) { amount = cnToInt(mc[1]); amtSpan = mc[0]; }
      else {
        const nums = [...work.matchAll(/\d+(?:\.\d+)?/g)];
        if (nums.length) { const l = nums[nums.length - 1]; amount = parseFloat(l[0]); amtSpan = l[0]; }
        else { const mc2 = new RegExp(`([${CN}]{2,})`).exec(work); if (mc2) { amount = cnToInt(mc2[1]); amtSpan = mc2[1]; } }
      }
    }
  }
  if (amtSpan) work = work.replace(amtSpan, " ");
  if (!amount) { notes.push("沒聽到金額，請手動補上"); amount = 0; }

  // 成員（忽略名字裡的表情符號與空白）
  let payer = null;
  const cores = members.map((m) => [m, m.replace(/[^\w一-鿿]/g, "")]).sort((a, b) => b[1].length - a[1].length);
  for (const [m, core] of cores) if (core && work.includes(core)) { payer = m; work = work.replace(core, " "); break; }
  if (payer === null) {
    const ms = /^\s*(\S{2,4}?)(?=支付|付款|買|付|花|刷|吃|用)/.exec(work);
    if (ms) { notes.push(`聽到「${ms[1]}」，但成員清單裡沒有這個名字，請確認成員`); work = work.replace(ms[1], " "); }
    else notes.push("沒聽到是誰付的，請確認成員");
    payer = members[0] || "";
  }

  // 類型、分類、項目
  const isIncome = INC_WORDS.some((w) => raw.includes(w));
  const category = pickCategory(isIncome ? incCats : expCats, isIncome ? INC_RULES : EXP_RULES, raw);
  let item = work.replace(/(支付|付款|付了|花費|花了|買了|刷了|刷卡|記一筆|記帳|新增一筆|新增|一筆|總共|共計|費用|金額|收入|收到|領到|入帳|，|：|:|\.)/g, " ");
  item = item.replace(/(^|\s)[付花買刷用的了給]+(?=\S)/g, " ");
  item = item.replace(/\s+/g, "").replace(/^[的了]+|[的了]+$/g, "");
  return { type: isIncome ? "收入" : "支出", date: ymd(d), payer, category, item: item || "未填寫", amount, notes };
}
