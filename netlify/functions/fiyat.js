exports.handler = async function(event) {
  const semboller = (event.queryStringParameters.s || "XU100.IS").split(",");
  const sonuclar = {};

  const yHost = ["query2", "finance", "yahoo", "com"].join(".");
  const gHost = ["www", "google", "com"].join(".");
  const bHost = ["bigpara", "hurriyet", "com", "tr"].join(".");

  // 1. Önce Bigpara üzerinden tüm BIST hisselerini tek seferde çekmeyi dene (En hızlı ve engelsiz TR kaynağı)
  let bigparaMap = {};
  try {
    const bpRes = await fetch(`https://${bHost}/api/v1/hisse/list`, {
      headers: { "User-Agent": "Mozilla/5.0" }
    });
    if (bpRes.ok) {
      const bpJson = await bpRes.json();
      if (bpJson && bpJson.data) {
        bpJson.data.forEach(item => {
          if (item.kod && item.kapanis) {
            bigparaMap[item.kod.toUpperCase()] = {
              f: parseFloat(item.kapanis),
              y: parseFloat(item.yuzdedegisim || 0)
            };
          }
        });
      }
    }
  } catch (e) {}

  await Promise.all(semboller.map(async (sym) => {
    const kod = sym.replace(".IS", "").toUpperCase();

    // Kaynak A: Bigpara listesinde varsa doğrudan al
    if (bigparaMap[kod]) {
      const f = bigparaMap[kod].f;
      const y = bigparaMap[kod].y;
      const o = f / (1 + y / 100);
      sonuclar[sym] = { f: f, o: o, y: y };
      return;
    }

    // Kaynak B: Yahoo Finance query2 sunucusu
    try {
      const yRes = await fetch(`https://${yHost}/v8/finance/chart/${sym}?interval=1d&range=5d`, {
        headers: {
          "User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36",
          "Accept": "application/json"
        }
      });
      if (yRes.ok) {
        const yData = await yRes.json();
        const meta = yData.chart.result[0].meta;
        const f = meta.regularMarketPrice;
        const o = meta.chartPreviousClose || f;
        if (f) {
          sonuclar[sym] = { f: f, o: o, y: ((f - o) / o) * 100 };
          return;
        }
      }
    } catch (e) {}

    // Kaynak C: Google Finance (Genişletilmiş fiyat yakalayıcı)
    try {
      const gSym = kod === "XU100" ? "XU100:INDEXIST" : `${kod}:IST`;
      const gRes = await fetch(`https://${gHost}/finance/quote/${gSym}?hl=tr`, {
        headers: { "User-Agent": "Mozilla/5.0", "Cookie": "SOCS=CAI" }
      });
      const html = await gRes.text();
      const m = html.match(/YMlKec fxKbKc">₺?([0-9.,]+)/);
      if (m) {
        const f = parseFloat(m[1].replace(/\./g, "").replace(",", "."));
        if (f > 0) {
          sonuclar[sym] = { f: f, o: f, y: 0 };
        }
      }
    } catch (e) {}
  }));

  return {
    statusCode: 200,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(sonuclar)
  };
};
