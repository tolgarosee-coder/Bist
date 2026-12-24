exports.handler = async function(event) {
  const semboller = (event.queryStringParameters.s || "XU100.IS").split(",");
  const listeIste = event.queryStringParameters.liste === "1";
  const sonuclar = {};
  let tumBistMap = {};

  const bHost = ["bigpara", "hurriyet", "com", "tr"].join(".");
  const mHost = ["finans", "mynet", "com"].join(".");
  const yHost = ["query2", "finance", "yahoo", "com"].join(".");

  // 1. Kaynak: Bigpara Tüm BIST Listesi
  try {
    const bpRes = await fetch(`https://${bHost}/api/v1/hisse/list`, {
      headers: { "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64)" }
    });
    if (bpRes.ok) {
      const bpJson = await bpRes.json();
      if (bpJson && bpJson.data) {
        bpJson.data.forEach(item => {
          if (item.kod) {
            const k = item.kod.toUpperCase();
            tumBistMap[k] = {
              ad: item.ad || k,
              f: parseFloat(item.kapanis || 0),
              y: parseFloat(item.yuzdedegisim || 0)
            };
          }
        });
      }
    }
  } catch (e) {}

  // 2. Yedek Kaynak: Bigpara boş dönerse Mynet Finans tüm BIST tablosundan çek
  if (Object.keys(tumBistMap).length < 100) {
    try {
      const myRes = await fetch(`https://${mHost}/borsa/hisseler/`, {
        headers: { "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64)" }
      });
      if (myRes.ok) {
        const html = await myRes.text();
        const regex = /title="([A-Z0-9]{3,6})\s*-\s*([^"]+)"/g;
        let match;
        while ((match = regex.exec(html)) !== null) {
          const k = match[1].toUpperCase();
          if (!tumBistMap[k]) {
            tumBistMap[k] = { ad: match[2].trim(), f: 0, y: 0 };
          }
        }
      }
    } catch (e) {}
  }

  // Eğer arama kutusu için tüm BIST listesi istendiyse hepsini döndür
  if (listeIste) {
    return {
      statusCode: 200,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(tumBistMap)
    };
  }

  // Portföydeki hisselerin fiyatlarını hesapla
  await Promise.all(semboller.map(async (sym) => {
    const kod = sym.replace(".IS", "").toUpperCase();
    if (tumBistMap[kod] && tumBistMap[kod].f > 0) {
      const f = tumBistMap[kod].f;
      const y = tumBistMap[kod].y;
      sonuclar[sym] = { f: f, o: f / (1 + y / 100), y: y };
      return;
    }
    try {
      const yRes = await fetch(`https://${yHost}/v8/finance/chart/${sym}?interval=1d&range=5d`, {
        headers: { "User-Agent": "Mozilla/5.0" }
      });
      if (yRes.ok) {
        const yData = await yRes.json();
        const meta = yData.chart.result[0].meta;
        const f = meta.regularMarketPrice;
        const o = meta.chartPreviousClose || f;
        if (f) sonuclar[sym] = { f: f, o: o, y: ((f - o) / o) * 100 };
      }
    } catch (e) {}
  }));

  return {
    statusCode: 200,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(sonuclar)
  };
};
