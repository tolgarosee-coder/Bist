export default async function handler(req, res) {
    res.setHeader("Access-Control-Allow-Origin", "*");
  const semboller = (req.query.s || "XU100.IS").split(",");
  const sonuclar = {};
  const bHost = ["bigpara", "hurriyet", "com", "tr"].join(".");
  const yHost = ["query2", "finance", "yahoo", "com"].join(".");

  let bpMap = {};
  try {
    const bpRes = await fetch(`https://${bHost}/api/v1/hisse/list`, { headers: { "User-Agent": "Mozilla/5.0" } });
    if (bpRes.ok) {
      const bpJson = await bpRes.json();
      if (bpJson?.data) bpJson.data.forEach(i => { if (i.kod && i.kapanis) bpMap[i.kod.toUpperCase()] = { f: +i.kapanis, y: +(i.yuzdedegisim || 0) }; });
    }
  } catch (e) {}

  await Promise.all(semboller.map(async (sym) => {
    const kod = sym.replace(".IS", "").toUpperCase();
    if (bpMap[kod]) {
      const f = bpMap[kod].f, y = bpMap[kod].y;
      sonuclar[sym] = { f, o: f / (1 + y / 100), y };
      return;
    }
    try {
      const yRes = await fetch(`https://${yHost}/v8/finance/chart/${sym}?interval=1d&range=5d`, { headers: { "User-Agent": "Mozilla/5.0" } });
      if (yRes.ok) {
        const yData = await yRes.json(), meta = yData.chart.result[0].meta, f = meta.regularMarketPrice, o = meta.chartPreviousClose || f;
        if (f) sonuclar[sym] = { f, o, y: ((f - o) / o) * 100 };
      }
    } catch (e) {}
  }));

  res.status(200).json(sonuclar);
}
