const mint = "Gbu7JAKhTVtGyRryg8cYPiKNhonXpUqbrZuCDjfUpump";
const page = require("../api/page");

function run(ua, label) {
  let status = 0;
  let location = "";
  let body = "";
  const req = {
    url: "/api/page?ca=" + mint,
    headers: { "user-agent": ua, host: "pumpalkdjhf.com" }
  };
  const res = {
    setHeader(k, v) {
      if (String(k).toLowerCase() === "location") location = v;
    },
    get statusCode() {
      return status;
    },
    set statusCode(v) {
      status = v;
    },
    end(chunk) {
      if (chunk) body = String(chunk);
    }
  };
  page(req, res);
  console.log(label, { status, location: location || null, html: body.slice(0, 40) || null });
}

run("Twitterbot/1.0", "bot");
run("Mozilla/5.0 Chrome/120", "human");