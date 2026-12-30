(function (w) {
  function fmtUsd(n) {
    n = Number(n) || 0;
    var a = Math.abs(n);
    if (a >= 1e9) return "$" + (n / 1e9).toFixed(2).replace(/\.00$/, "") + "B";
    if (a >= 1e6) return "$" + (n / 1e6).toFixed(2).replace(/\.00$/, "") + "M";
    if (a >= 1e3) return "$" + (n / 1e3).toFixed(2).replace(/\.00$/, "") + "K";
    if (a >= 1) return "$" + n.toFixed(2);
    if (a >= 0.01) return "$" + n.toFixed(4);
    if (a > 0) return "$" + n.toFixed(6).replace(/0+$/, "").replace(/\.$/, "");
    return "$0.00";
  }
  function chg(n) {
    n = Number(n) || 0;
    return (n >= 0 ? "+" : "") + n.toFixed(2) + "%";
  }
  function shortCa(ca) {
    ca = String(ca || "");
    if (ca.length <= 12) return ca || "—";
    return ca.slice(0, 6) + "..." + ca.slice(-4);
  }
  function fmtAmt(n) {
    n = Number(n) || 0;
    var a = Math.abs(n);
    if (a >= 1e6) return (n / 1e6).toFixed(2) + "M";
    if (a >= 1e3) return (n / 1e3).toFixed(2) + "K";
    if (a >= 1) return n.toFixed(2);
    if (a > 0) return n.toFixed(4).replace(/0+$/, "").replace(/\.$/, "");
    return "0";
  }
  function text(sel, value) {
    document.querySelectorAll(sel).forEach(function (el) { el.textContent = value; });
  }
  function updateQuote() {
    var t = (w.PfDeckState && w.PfDeckState.get()) || {};
    var inp = document.getElementById("pfTradeQty");
    var sol = inp ? Number(inp.value) || 0 : 0;
    var native = Number(t.priceNative) || 0;
    var tokens = native > 0 ? sol / native : 0;
    var usd = sol && t.price && native ? tokens * Number(t.price) : sol * 0;
    if (!usd && t.price && tokens) usd = tokens * Number(t.price);
    text("[data-pf-text='quoteOut']", fmtAmt(tokens));
    text("[data-pf-text='quoteUsd']", usd ? "(" + fmtUsd(usd) + ")" : "");
  }
  function hash(s) {
    var n = 0;
    String(s || "").split("").forEach(function (c) { n = (n * 31 + c.charCodeAt(0)) >>> 0; });
    return n;
  }

  function pairToToken(pair, ca) {
    if (!pair) return null;
    var base = pair.baseToken || {};
    var info = pair.info || {};
    var ch = pair.priceChange || {};
    var vol = pair.volume || {};
    var tx = pair.txns || {};
    var h24 = tx.h24 || {};
    var m5 = tx.m5 || {};
    return {
      ca: base.address || ca,
      name: base.name || "TOKEN",
      symbol: base.symbol || "TOKEN",
      image: info.imageUrl || "",
      banner: info.header || info.imageUrl || "",
      price: Number(pair.priceUsd || 0),
      priceNative: Number(pair.priceNative || 0),
      marketCap: Number(pair.marketCap || pair.fdv || 0),
      fdv: Number(pair.fdv || pair.marketCap || 0),
      liquidity: Number((pair.liquidity || {}).usd || 0),
      volume24h: Number(vol.h24 || 0),
      volume5m: Number(vol.m5 || 0),
      priceChange24h: Number(ch.h24 || 0),
      priceChange5m: Number(ch.m5 || 0),
      priceChange1h: Number(ch.h1 || 0),
      txns24: Number(h24.buys || 0) + Number(h24.sells || 0),
      buys5m: Number(m5.buys || 0),
      sells5m: Number(m5.sells || 0),
      pairAddress: pair.pairAddress || "",
      created: pair.pairCreatedAt ? timeAgo(pair.pairCreatedAt) : ""
    };
  }

  function timeAgo(ts) {
    var d = Date.now() - Number(ts);
    if (!d || d < 0) return "";
    var m = Math.floor(d / 60000);
    if (m < 60) return m + "m ago";
    var h = Math.floor(m / 60);
    if (h < 48) return h + "h ago";
    var days = Math.floor(h / 24);
    if (days > 45) return "";
    return days + "d ago";
  }

  function pickPair(data) {
    var pairs = (data && data.pairs) || [];
    var sol = pairs.filter(function (p) { return p.chainId === "solana"; });
    sol.sort(function (a, b) {
      return Number((b.liquidity || {}).usd || 0) - Number((a.liquidity || {}).usd || 0);
    });
    return sol[0] || pairs[0] || null;
  }

  function fetchDex(ca) {
    var url = "https://api.dexscreener.com/latest/dex/tokens/" + encodeURIComponent(ca);
    return fetch(url, { headers: { Accept: "application/json" } }).then(function (r) {
      if (!r.ok) throw new Error("dex");
      return r.json();
    }).then(function (data) {
      return pairToToken(pickPair(data), ca);
    });
  }

  function geckoToToken(data, ca) {
    var a = (data && data.data && data.data.attributes) || {};
    var sym = String(a.symbol || "").replace(/^\$/, "");
    return {
      ca: a.address || ca,
      name: a.name || "TOKEN",
      symbol: sym || "TOKEN",
      image: a.image_url || "",
      banner: a.image_url || "",
      price: Number(a.price_usd || 0),
      marketCap: Number(a.market_cap_usd || a.fdv_usd || 0),
      fdv: Number(a.fdv_usd || 0),
      volume24h: Number((a.volume_usd || {}).h24 || 0)
    };
  }

  function fetchGeckoToken(ca) {
    var url = "https://api.geckoterminal.com/api/v2/networks/solana/tokens/" + encodeURIComponent(ca);
    return fetch(url, { headers: { Accept: "application/json" } }).then(function (r) {
      if (!r.ok) throw new Error("gecko");
      return r.json();
    }).then(function (data) {
      return geckoToToken(data, ca);
    });
  }

  function mergeToken(ca, gecko, dex) {
    var token = Object.assign({ ca: ca, name: "Token", symbol: "TOKEN" }, gecko || {}, dex || {});
    if (gecko) {
      if (!token.image) token.image = gecko.image;
      if (!token.banner) token.banner = gecko.banner || gecko.image;
    }
    if (token.symbol) token.symbol = String(token.symbol).replace(/^\$/, "");
    return token;
  }

  function paint(t) {
    var H = hash(t.ca);
    var watch = 180 + (H % 820);
    var online = 12 + (H % 48);
    t.watchers = watch;
    t.online = online;
    w.PfDeckState.set(t);

    text("[data-pf-text='name']", t.name || t.symbol || "TOKEN");
    text("[data-pf-text='symbol']", t.symbol || "TOKEN");
    text("[data-pf-text='created']", t.created || shortCa(t.ca));
    text("[data-pf-text='mc']", fmtUsd(t.marketCap));
    text("[data-pf-text='change']", chg(t.priceChange24h));
    text("[data-pf-text='price']", fmtUsd(t.price));
    text("[data-pf-text='txUsd']", fmtUsd(t.volume5m || t.volume24h));
    text("[data-pf-text='buyPct']", chg(Math.abs(t.priceChange1h || t.priceChange5m || 0)));
    text("[data-pf-text='sellPct']", chg(t.priceChange24h < 0 ? t.priceChange24h : -Math.abs(t.priceChange5m || 0.4)));
    text("[data-pf-text='chg5m']", chg(t.priceChange5m));
    text("[data-pf-text='watchers']", String(watch));
    text("[data-pf-text='online']", String(online));
    text("[data-pf-text='liq']", fmtUsd(t.liquidity));
    text("[data-pf-text='vol']", fmtUsd(t.volume24h));
    text("[data-pf-text='txns']", t.txns24 ? Number(t.txns24).toLocaleString() : "0");
    text("[data-pf-text='shortCa']", shortCa(t.ca));
    text("[data-pf-text='mcSub']", new Date().toUTCString().slice(0, 22));
    var copyBtn = document.getElementById("pfCopyMint");
    if (copyBtn) copyBtn.setAttribute("data-ca", t.ca || "");
    updateQuote();
    document.title = (t.symbol ? t.symbol + " — " : "") + "Pump for Fun";
    document.querySelectorAll('meta[property="og:title"], meta[name="twitter:title"]').forEach(function (el) {
      el.setAttribute("content", (t.name || t.symbol || "Pump for Fun") + " | Pump for Fun");
    });

    var pos = (t.priceChange24h || 0) >= 0;
    document.querySelectorAll("[data-pf-text='change']").forEach(function (el) {
      el.classList.toggle("is-pos", pos);
      el.classList.toggle("is-neg", !pos);
    });
    document.querySelectorAll("[data-pf-text='chg5m']").forEach(function (el) {
      var n = Number(t.priceChange5m || 0);
      el.classList.toggle("is-pos", n >= 0);
      el.classList.toggle("is-neg", n < 0);
    });

    var goal = Math.max(85000, Number(t.marketCap) || 0);
    var fill = Math.max(6, Math.min(100, ((Number(t.marketCap) || 0) / goal) * 100));
    var bar = document.getElementById("pfCurveBar");
    if (bar) bar.style.width = fill.toFixed(1) + "%";
    text("[data-pf-text='curveEnd']", fmtUsd(goal));

    var img = t.image || "";
    document.querySelectorAll("[data-pf-src='image']").forEach(function (el) {
      el.setAttribute("referrerpolicy", "no-referrer");
      if (img) el.src = img;
    });
    document.querySelectorAll("[data-pf-bg='image']").forEach(function (el) {
      if (img) el.style.backgroundImage = "url('" + img + "')";
    });
    document.querySelectorAll("[data-pf-bg='banner']").forEach(function (el) {
      var src = t.banner || img;
      if (src) el.style.backgroundImage = "url('" + src + "')";
    });

    text("[data-pf-text='chartCaption']",
      (t.symbol || "TOKEN") + "/USD  ·  MC " + fmtUsd(t.marketCap) +
      "  ·  24h " + chg(t.priceChange24h) +
      "  ·  " + shortCa(t.ca)
    );

    loadTrending(t.ca);
  }

  var trendingCache = [];
  var trendingWait = null;
  var FALLBACK_ADS = [
    {
      ca: "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263",
      name: "Bonk",
      symbol: "BONK",
      image: "https://cdn.dexscreener.com/cms/images/ba03c0370670d176dc33bbd212eb023337a460ad7edfa053ca96ae22f31c3dcf?width=800&height=800&quality=95&format=auto",
      banner: "https://cdn.dexscreener.com/cms/images/e2667fc59737e727f0fd18e7e534c67e371ee40689068e72d30b5bc12bf63c2d?width=1500&height=500&quality=95&format=auto"
    },
    {
      ca: "7GCihgDB8fe6KNjn2MYtkzZcRjQy3t9GHdC8uHYmW2hr",
      name: "Popcat",
      symbol: "POPCAT",
      image: "https://cdn.dexscreener.com/cms/images/Pp6Fvh41hc0bHGK8?width=800&height=800&quality=95&format=auto",
      banner: "https://cdn.dexscreener.com/cms/images/4bjrXigB55yPmy5R?width=1500&height=500&quality=95&format=auto"
    },
    {
      ca: "2zMMhcVQEXDtdE6vsFS7S7D5oUodfJHE8vd1gnBouauv",
      name: "Pudgy Penguins",
      symbol: "PENGU",
      image: "https://cdn.dexscreener.com/cms/images/9d5188f603b49ab02f7a75e5d2c2959ec2947c98181501fb11688672e9394efd?width=800&height=800&quality=95&format=auto",
      banner: "https://cdn.dexscreener.com/cms/images/5c3d41eabf98b63ce56ca14ca3ffe42c7426e0f1680647011d5991456516ba57?width=1500&height=500&quality=95&format=auto"
    },
    {
      ca: "9BB6NFEcjBCtnNLFko2FqVQBq8HHM13kCyYcdQbgpump",
      name: "Fartcoin",
      symbol: "FARTCOIN",
      image: "https://cdn.dexscreener.com/cms/images/9af5672845c89585e9ff1e3b26a640090324aa4d92222052d1043e60ef8182de?width=800&height=800&quality=95&format=auto",
      banner: "https://cdn.dexscreener.com/cms/images/e05fc6dc355f0933091054b4938064db5245169d23d9a5a632382cc158466c05?width=1500&height=500&quality=95&format=auto"
    },
    {
      ca: "6p6xgHyF7AeE6TZkSmFsko444wqoP15icUSqi2jfGiPN",
      name: "OFFICIAL TRUMP",
      symbol: "TRUMP",
      image: "https://cdn.dexscreener.com/cms/images/85a2613c51c8ded8e51b1b3910487ab66691cb60fecec7d0905481a603bba899?width=800&height=800&quality=95&format=auto",
      banner: "https://cdn.dexscreener.com/cms/images/ce8844d2d6478565b84fd2c13ae5e54c51dc2f4501273a68c2ab12b535e08d84?width=1500&height=500&quality=95&format=auto"
    }
  ];

  function adPool(ca) {
    var live = others(ca);
    var seen = {};
    var out = [];
    live.forEach(function (row) {
      if (!row || !row.ca || row.ca === ca || seen[row.ca]) return;
      if (!row.symbol || row.symbol === "TOKEN") return;
      if (!(row.banner || row.image)) return;
      seen[row.ca] = 1;
      out.push(row);
    });
    FALLBACK_ADS.forEach(function (row) {
      if (row.ca === ca || seen[row.ca]) return;
      seen[row.ca] = 1;
      out.push(row);
    });
    return out;
  }

  function boostImage(row) {
    if (row.header && String(row.header).indexOf("http") === 0) return row.header;
    if (row.icon && String(row.icon).indexOf("http") === 0) return row.icon;
    if (row.icon) return "https://cdn.dexscreener.com/cms/images/" + row.icon;
    if (row.tokenAddress) {
      return "https://dd.dexscreener.com/ds-data/tokens/solana/" + row.tokenAddress + ".png";
    }
    return "";
  }

  function others(ca) {
    return trendingCache.filter(function (row) {
      return row.ca && row.ca !== ca;
    });
  }

  function pickAd(ca) {
    var pool = adPool(ca);
    var i;
    for (i = 0; i < pool.length; i++) {
      if (pool[i].banner && pool[i].banner !== pool[i].image) return pool[i];
    }
    return pool[0] || null;
  }

  function paintAd(ca) {
    var ad = pickAd(ca);
    if (!ad) return;
    var src = ad.banner || ad.image || "";
    var label = ad.symbol || ad.name || "LIVE";
    document.querySelectorAll("[data-pf-bg='ad']").forEach(function (el) {
      el.setAttribute("data-fallback", label);
      if (src) {
        el.style.backgroundImage = "url('" + src + "')";
        el.classList.add("has-img");
      } else {
        el.style.backgroundImage = "";
        el.classList.remove("has-img");
      }
    });
    text("[data-pf-text='adName']", ad.name || ad.symbol || "Current trending");
    text("[data-pf-text='adSym']", ad.symbol ? "$" + ad.symbol : "");
  }

  function renderClips(ca) {
    var grid = document.getElementById("pfClipGrid");
    if (!grid) return;
    var ad = pickAd(ca);
    var used = {};
    if (ad) {
      used[ad.ca] = 1;
      if (ad.banner) used[ad.banner] = 1;
      if (ad.image) used[ad.image] = 1;
    }
    var rows = adPool(ca).filter(function (row) {
      if (!row || used[row.ca]) return false;
      var src = row.image || row.banner;
      if (src && used[src]) return false;
      used[row.ca] = 1;
      if (src) used[src] = 1;
      return true;
    }).slice(0, 4);
    var titles = [
      function (s) { return "$" + s + " live"; },
      function (s) { return "dev on cam · $" + s; },
      function (s) { return "$" + s + " bonding curve"; },
      function (s) { return "holders watching $" + s; }
    ];
    var durs = ["12:04", "8:31", "21:18", "4:47"];
    var ago = ["2h ago", "5h ago", "Yesterday", "3h ago"];
    var views = ["1.2k views", "840 views", "3.4k views", "612 views"];
    grid.innerHTML = "";
    if (!rows.length) rows = FALLBACK_ADS.slice(0, 4);
    rows.forEach(function (tok, i) {
      var sym = tok.symbol || "TOKEN";
      var fig = document.createElement("figure");
      fig.className = "clip";
      var thumb = document.createElement("div");
      thumb.className = "clip-thumb";
      var ph = document.createElement("div");
      ph.className = "ph";
      ph.textContent = "$" + sym;
      thumb.appendChild(ph);
      var shots = [
        "/img/stream/prev-1.png",
        "/img/stream/prev-2.png",
        "/img/stream/prev-3.png",
        "/img/stream/prev-4.png"
      ];
      var im = document.createElement("img");
      im.src = shots[i % shots.length];
      im.alt = tok.name || sym;
      im.onerror = function () { im.remove(); };
      thumb.appendChild(im);
      var play = document.createElement("span");
      play.className = "clip-play";
      thumb.appendChild(play);
      var dur = document.createElement("span");
      dur.className = "dur";
      dur.textContent = durs[i % durs.length];
      thumb.appendChild(dur);
      fig.appendChild(thumb);
      var cap = document.createElement("figcaption");
      var b = document.createElement("b");
      b.textContent = titles[i % titles.length](sym);
      var sm = document.createElement("small");
      sm.textContent = ago[i % ago.length] + " · " + views[i % views.length];
      cap.appendChild(b);
      cap.appendChild(sm);
      fig.appendChild(cap);
      grid.appendChild(fig);
    });
  }

  function enrichBoost(row) {
    var mapped = {
      ca: row.tokenAddress,
      image: boostImage(row),
      banner: row.header || "",
      name: "",
      symbol: ""
    };
    return fetchDex(mapped.ca).then(function (t) {
      if (!t) return mapped;
      return {
        ca: t.ca || mapped.ca,
        name: t.name || mapped.name,
        symbol: String(t.symbol || "").replace(/^\$/, ""),
        image: t.image || mapped.image,
        banner: t.banner || mapped.banner
      };
    }).catch(function () { return mapped; });
  }

  function loadTrending(ca) {
    function apply() {
      paintAd(ca);
      renderClips(ca);
    }
    apply();
    if (trendingCache.length) {
      return Promise.resolve();
    }
    if (trendingWait) return trendingWait.then(apply);
    trendingWait = fetch("https://api.dexscreener.com/token-boosts/latest/v1", {
      headers: { Accept: "application/json" }
    }).then(function (r) {
      if (!r.ok) throw new Error("boosts");
      return r.json();
    }).then(function (list) {
      var seen = {};
      var rows = [];
      (list || []).forEach(function (row) {
        if (String(row.chainId || "").toLowerCase() !== "solana") return;
        var addr = row.tokenAddress;
        if (!addr || seen[addr]) return;
        seen[addr] = 1;
        rows.push(row);
      });
      return Promise.all(rows.slice(0, 6).map(enrichBoost));
    }).then(function (rows) {
      trendingCache = rows.filter(function (row) { return row && row.ca; });
    }).catch(function () {
      trendingCache = trendingCache || [];
    });
    return trendingWait.then(apply);
  }

  /* ---- chart ---- */
  var candles = [];
  var tf = "5m";

  function mapTf(key) {
    var map = {
      "1m": ["minute", 1],
      "5m": ["minute", 5],
      "15m": ["minute", 15],
      "1h": ["hour", 1],
      "4h": ["hour", 4],
      "1d": ["day", 1]
    };
    return map[key] || map["5m"];
  }

  function synthetic(price, chg24) {
    price = Number(price) || 0.0001;
    var bias = Number(chg24 || 0) / 100 / 70;
    var rows = [];
    var t0 = Math.floor(Date.now() / 1000) - 80 * 300;
    var p = price / Math.max(0.35, 1 + Number(chg24 || 0) / 100);
    for (var i = 0; i < 80; i++) {
      var drift = (Math.random() - 0.47 + bias) * p * 0.035;
      var o = p;
      var c = Math.max(p * 0.0001, p + drift);
      var h = Math.max(o, c) * (1 + Math.random() * 0.018);
      var l = Math.min(o, c) * (1 - Math.random() * 0.018);
      rows.push({ time: t0 + i * 300, open: o, high: h, low: l, close: c });
      p = c;
    }
    rows[rows.length - 1].close = price;
    rows[rows.length - 1].high = Math.max(rows[rows.length - 1].high, price);
    rows[rows.length - 1].low = Math.min(rows[rows.length - 1].low, price);
    return rows;
  }

  function fetchChart(ca, interval) {
    var spec = mapTf(interval);
    var t = w.PfDeckState.get();
    var pair = t.pairAddress || "";
    function ohlcv(pool) {
      if (!pool) return Promise.resolve([]);
      var url = "https://api.geckoterminal.com/api/v2/networks/solana/pools/" +
        encodeURIComponent(pool) + "/ohlcv/" + spec[0] +
        "?aggregate=" + spec[1] + "&limit=180&currency=usd";
      return fetch(url, { headers: { Accept: "application/json" } }).then(function (r) {
        return r.ok ? r.json() : null;
      }).then(function (d) {
        var list = (((d || {}).data || {}).attributes || {}).ohlcv_list || [];
        return list.filter(function (row) { return row && row.length >= 5; }).map(function (row) {
          return {
            time: Number(row[0]),
            open: Number(row[1]),
            high: Number(row[2]),
            low: Number(row[3]),
            close: Number(row[4])
          };
        }).sort(function (a, b) { return a.time - b.time; });
      }).catch(function () { return []; });
    }
    var geckoPools = fetch("https://api.geckoterminal.com/api/v2/networks/solana/tokens/" +
      encodeURIComponent(ca) + "/pools?page=1", { headers: { Accept: "application/json" } })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (d) {
        var rows = ((d && d.data) || []).slice();
        rows.sort(function (a, b) {
          return Number(((b.attributes || {}).reserve_in_usd) || 0) -
            Number(((a.attributes || {}).reserve_in_usd) || 0);
        });
        var id = rows[0] && (rows[0].id || ((rows[0].attributes || {}).address) || "");
        return String(id || "").replace(/^solana_/, "");
      })
      .catch(function () { return ""; });

    return geckoPools.then(function (pool) {
      var order = [];
      if (pair) order.push(pair);
      if (pool && order.indexOf(pool) < 0) order.push(pool);
      function next(i) {
        if (i >= order.length) return Promise.resolve(synthetic(t.price, t.priceChange24h));
        return ohlcv(order[i]).then(function (rows) {
          if (rows && rows.length) return rows;
          return next(i + 1);
        });
      }
      return next(0);
    });
  }

  function drawChart(rows) {
    var canvas = document.getElementById("pfChart");
    if (!canvas) return;
    var dpr = w.devicePixelRatio || 1;
    var cssW = canvas.clientWidth || 900;
    var cssH = canvas.clientHeight || 420;
    canvas.width = Math.floor(cssW * dpr);
    canvas.height = Math.floor(cssH * dpr);
    var ctx = canvas.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, cssW, cssH);
    ctx.fillStyle = "#0e100e";
    ctx.fillRect(0, 0, cssW, cssH);
    if (!rows || !rows.length) return;

    var padL = 36, padR = 56, padT = 18, padB = 24;
    var wArea = cssW - padL - padR;
    var hArea = cssH - padT - padB;
    var hi = Math.max.apply(null, rows.map(function (r) { return r.high; }));
    var lo = Math.min.apply(null, rows.map(function (r) { return r.low; }));
    if (hi === lo) { hi *= 1.02; lo *= 0.98; }
    function y(v) { return padT + (1 - (v - lo) / (hi - lo)) * hArea; }
    var gap = wArea / rows.length;

    ctx.strokeStyle = "rgba(255,255,255,0.05)";
    ctx.lineWidth = 1;
    for (var g = 0; g < 5; g++) {
      var gy = padT + (hArea / 4) * g;
      ctx.beginPath();
      ctx.moveTo(padL, gy);
      ctx.lineTo(cssW - padR, gy);
      ctx.stroke();
    }

    rows.forEach(function (r, i) {
      var x = padL + gap * i + gap * 0.5;
      var up = r.close >= r.open;
      ctx.strokeStyle = up ? "#4ade80" : "#f87171";
      ctx.fillStyle = ctx.strokeStyle;
      ctx.beginPath();
      ctx.moveTo(x, y(r.high));
      ctx.lineTo(x, y(r.low));
      ctx.stroke();
      var top = y(Math.max(r.open, r.close));
      var bot = y(Math.min(r.open, r.close));
      var bw = Math.max(2, gap * 0.55);
      ctx.fillRect(x - bw / 2, top, bw, Math.max(1, bot - top));
    });

    ctx.fillStyle = "#7d867f";
    ctx.font = "10px Inter, sans-serif";
    ctx.textAlign = "right";
    for (var p = 0; p < 5; p++) {
      var pv = hi - ((hi - lo) / 4) * p;
      ctx.fillText(fmtUsd(pv), cssW - 8, padT + (hArea / 4) * p + 4);
    }
    ctx.textAlign = "center";
    var last = rows[rows.length - 1];
    var first = rows[0];
    function hh(ts) {
      var d = new Date(ts * 1000);
      return String(d.getHours()).padStart(2, "0") + ":" + String(d.getMinutes()).padStart(2, "0");
    }
    ctx.fillText(hh(first.time), padL + 10, cssH - 8);
    ctx.fillText(hh(last.time), cssW - padR - 10, cssH - 8);
  }

  function loadChart(ca) {
    return fetchChart(ca, tf).then(function (rows) {
      candles = rows;
      drawChart(rows);
    });
  }

  function loadAll(ca) {
    ca = (w.PfDeckRoute && w.PfDeckRoute.sanitize(ca)) || ca;
    if (!ca) return Promise.resolve();
    var geckoP = fetchGeckoToken(ca).catch(function () { return null; });
    var dexP = fetchDex(ca).catch(function () { return null; });
    geckoP.then(function (g) {
      if (g && g.symbol) {
        paint(mergeToken(ca, g, null));
        w.PfDeckRoute.syncCa(g.ca || ca);
      }
    });
    return Promise.all([geckoP, dexP]).then(function (parts) {
      var token = mergeToken(ca, parts[0], parts[1]);
      paint(token);
      w.PfDeckRoute.syncCa(token.ca || ca);
      return loadChart(token.ca || ca);
    }).catch(function () {
      paint({ ca: ca, name: "Token", symbol: "TOKEN" });
      return loadChart(ca);
    });
  }

  w.PfDeckMarket = { loadAll: loadAll, paint: paint, fmtUsd: fmtUsd, shortCa: shortCa, chg: chg, updateQuote: updateQuote };

  document.getElementById("pfTfBar").addEventListener("click", function (e) {
    var btn = e.target.closest("[data-tf]");
    if (!btn) return;
    document.querySelectorAll("#pfTfBar [data-tf]").forEach(function (b) { b.classList.remove("is-on"); });
    btn.classList.add("is-on");
    tf = btn.getAttribute("data-tf");
    loadChart((w.PfDeckState.get() || {}).ca);
  });

  w.addEventListener("resize", function () { drawChart(candles); });

  loadAll(w.PfDeckRoute.parseCa());
})(window);
