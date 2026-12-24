exports.handler = async function(event) {
  const semboller = (event.queryStringParameters.s || "XU100.IS").split(",");
  const sonuclar = {};

  await Promise.all(semboller.map(async (sym) => {
    const kod = sym.replace(".IS", "").toUpperCase();
    const gSym = kod === "XU100" ? "XU100:INDEXIST" : `${kod}:IST`;
    try {
      const gHost = ["www", "google", "com"].join(".");
      const res = await fetch(`https://${gHost}/finance/quote/${gSym}?hl=en`, {
        headers: {
          "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36",
          "Cookie": "CONSENT=YES+cb; SOCS=CAI"
        }
      });
      const html = await res.text();
      const fMatch = html.match(/data-last-price="([0-9.]+)"/);
      const oMatch = html.match(/data-previous-close="([0-9.]+)"/);
      if (fMatch) {
        const f = parseFloat(fMatch[1]);
        const o = oMatch ? parseFloat(oMatch[1]) : f;
        sonuclar[sym] = { f: f, o: o, y: ((f - o) / o) * 100 };
      }
    } catch (e) {}
  }));

  return {
    statusCode: 200,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(sonuclar)
  };
};
