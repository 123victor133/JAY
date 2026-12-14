
const COOKIE = "jay_private_session";
const encoder = new TextEncoder();
const SESSION_SECONDS = 7 * 24 * 60 * 60;

async function sign(secret, message) {
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const result = new Uint8Array(
    await crypto.subtle.sign("HMAC", key, encoder.encode(message))
  );
  return Array.from(result, b => b.toString(16).padStart(2, "0")).join("");
}

function equal(a, b) {
  if (a.length !== b.length) return false;
  let result = 0;
  for (let i = 0; i < a.length; i++) {
    result |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return result === 0;
}

function getCookie(request) {
  const cookies = request.headers.get("Cookie") || "";
  const item = cookies.split(";").map(x => x.trim())
    .find(x => x.startsWith(COOKIE + "="));
  return item ? item.slice(COOKIE.length + 1) : "";
}

function loginPage(error = false) {
  return new Response(`<!doctype html>
<html lang="zh-Hant">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>JAY 私人猜歌遊戲</title>
<style>
body{margin:0;min-height:100vh;display:grid;place-items:center;
background:#0b1020;color:white;font-family:system-ui,sans-serif;padding:20px}
main{width:min(380px,100%);padding:28px;background:#151d33;
border:1px solid #34466c;border-radius:20px}
h1{font-size:27px}p{color:#b5c0d9}
input,button{width:100%;box-sizing:border-box;padding:14px;
border-radius:10px;font-size:16px;margin-top:12px}
input{background:#0b1020;border:1px solid #465a82;color:white}
button{background:#e9b95d;border:0;font-weight:bold;cursor:pointer}
.error{color:#ff8585}
</style>
</head>
<body><main>
<h1>🎧 JAY CHOU QUIZ</h1>
<p>私人猜歌遊戲，請輸入房主提供的共用通行碼。</p>
<form method="POST" action="/__login">
<input type="password" name="password" placeholder="遊戲通行碼" required autofocus>
<button type="submit">進入遊戲</button>
</form>
${error ? '<p class="error">通行碼錯誤，請重新輸入。</p>' : ''}
</main></body></html>`, {
    status: error ? 401 : 200,
    headers: {
      "Content-Type": "text/html; charset=UTF-8",
      "Cache-Control": "no-store",
      "X-Robots-Tag": "noindex, nofollow"
    }
  });
}

export async function onRequest(context) {
  const { request, env } = context;
  const url = new URL(request.url);

  if (!env.GAME_PASSWORD || !env.SESSION_SECRET) {
    return new Response("私人遊戲尚未完成設定。", { status: 503 });
  }

  if (url.pathname === "/__login" && request.method === "POST") {
    const form = await request.formData();
    const password = String(form.get("password") || "");

    const actual = await sign(
      env.SESSION_SECRET, "password:" + password
    );
    const expected = await sign(
      env.SESSION_SECRET, "password:" + env.GAME_PASSWORD
    );

    if (!password || !equal(actual, expected)) {
      return loginPage(true);
    }

    const expires = Math.floor(Date.now() / 1000) + SESSION_SECONDS;
    const signature = await sign(env.SESSION_SECRET, "session:" + expires);

    return new Response(null, {
      status: 303,
      headers: {
        "Location": "/",
        "Set-Cookie": `${COOKIE}=${expires}.${signature}; Path=/; Max-Age=${SESSION_SECONDS}; HttpOnly; Secure; SameSite=Lax`,
        "Cache-Control": "no-store"
      }
    });
  }

  if (url.pathname === "/__logout") {
    return new Response(null, {
      status: 303,
      headers: {
        "Location": "/",
        "Set-Cookie": `${COOKIE}=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Lax`
      }
    });
  }

  const value = getCookie(request);
  const parts = value.split(".");
  let valid = false;

  if (parts.length === 2 && /^\d+$/.test(parts[0])) {
    const expires = Number(parts[0]);

    if (expires > Math.floor(Date.now() / 1000)) {
      const expected = await sign(
        env.SESSION_SECRET, "session:" + expires
      );
      valid = equal(parts[1], expected);
    }
  }

  if (!valid) return loginPage();

  const response = await context.next();
  const headers = new Headers(response.headers);
  headers.set("Cache-Control", "private, no-store");
  headers.set("X-Robots-Tag", "noindex, nofollow");

  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers
  });
}
