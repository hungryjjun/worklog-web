// 모든 API 요청은 이 함수를 거칩니다. config.js(API_BASE_URL) 뒤에 로드합니다.
// jQuery라면 $.ajaxSetup({ xhrFields: { withCredentials: true } })와 $(document).ajaxError(...)로 하던 전역 처리를
// fetch에는 전역 설정이 없으므로 함수 하나에 모았습니다.

const LOGIN_PAGE = "login.html";
const DASHBOARD_PAGE = "index.html";
const CSRF_COOKIE_NAME = "XSRF-TOKEN";
const CSRF_HEADER_NAME = "X-XSRF-TOKEN";
const CSRF_METHODS = ["POST", "PUT", "DELETE"];

// path: "/notices?page=1"처럼 API_BASE_URL 뒤에 붙는 주소
// body: 문자열이면 그대로, 객체면 JSON 문자열로 바꿔 보냅니다. 어느 쪽이든 Content-Type: application/json을 붙입니다.
// redirectOnUnauthorized: false면 401이어도 이동하지 않고 Response를 돌려줍니다. (로그인 화면용,
//   jQuery의 $.ajax({ global: false })처럼 전역 처리에서 뺍니다)
// 반환값은 fetch와 같은 Response이므로 response.ok, response.status, response.json()을 그대로 씁니다.
async function apiFetch(path, { method = "GET", body, headers = {}, redirectOnUnauthorized = true } = {}) {
  const upperMethod = method.toUpperCase();
  const requestHeaders = { ...headers };

  if (body !== undefined) {
    // Content-Type이 빠지면 서버가 415(지원하지 않는 형식)를 줍니다.
    requestHeaders["Content-Type"] = "application/json";
  }

  // 서버가 CSRF 대비를 켜면 XSRF-TOKEN 쿠키를 줍니다. 지금은 쿠키가 없어서 헤더도 붙지 않습니다.
  const csrfToken = readCookie(CSRF_COOKIE_NAME);
  if (csrfToken !== null && CSRF_METHODS.includes(upperMethod)) {
    requestHeaders[CSRF_HEADER_NAME] = csrfToken;
  }

  const response = await fetch(`${API_BASE_URL}${path}`, {
    method: upperMethod,
    headers: requestHeaders,
    body: body === undefined || typeof body === "string" ? body : JSON.stringify(body),
    credentials: "include", // 다른 포트(8081)로 보내는 요청에도 로그인 쿠키(JSESSIONID)를 실어 보냅니다.
  });

  // 지금 화면이 로그인 화면이면 옵션과 상관없이 이동하지 않습니다. 같은 화면을 계속 다시 여는 일을 막습니다.
  if (response.status === 401 && redirectOnUnauthorized && !isLoginPage()) {
    location.replace(LOGIN_PAGE); // 방문 기록을 남기지 않아 뒤로가기로 이 화면에 돌아오지 않습니다.
    // 끝나지 않는 Promise를 돌려줍니다. 부른 쪽의 오류 처리가 돌지 않아, 이동 직전에 오류 문구가 보이지 않습니다.
    return new Promise(() => {});
  }

  return response;
}

// 로그인한 사람 { empNo, name, role }을 돌려줍니다. 화면을 열 때 부릅니다. (layout.js, notice-detail.js, index.js)
// - 200: body의 auth-pending을 떼서 화면을 보여 줍니다.
// - 401: apiFetch가 로그인 화면으로 보냅니다. 이 Promise는 끝나지 않으므로 화면은 숨긴 채로 이동합니다.
// - 그 밖의 오류(서버 꺼짐 등): 화면을 보여 주고 null을 돌려줍니다. 각 화면이 원래 쓰던 오류 문구를 띄웁니다.
// 처음 부를 때의 Promise를 저장해 두어, 여러 파일이 불러도 /auth/me 요청은 한 번만 나갑니다.
let loginUserPromise = null;

function requireLogin() {
  if (loginUserPromise === null) {
    loginUserPromise = loadLoginUser();
  }
  return loginUserPromise;
}

async function loadLoginUser() {
  try {
    const response = await apiFetch("/auth/me");
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }
    return await response.json();
  } catch (error) {
    console.error("로그인 사용자 확인 실패:", error);
    return null;
  } finally {
    document.body.classList.remove("auth-pending");
  }
}

// 뒤로가기·앞으로가기 때 브라우저가 저장해 둔 화면(bfcache)을 꺼내면 스크립트가 다시 돌지 않습니다.
// 그러면 로그아웃한 뒤 뒤로가기로 공지 화면이 그대로 보이므로, 그때는 새로고침해서 로그인을 다시 확인합니다.
window.addEventListener("pageshow", (event) => {
  if (event.persisted) {
    location.reload();
  }
});

function isLoginPage() {
  return location.pathname.endsWith(`/${LOGIN_PAGE}`);
}

// document.cookie = "a=1; XSRF-TOKEN=abc" 에서 이름이 같은 값을 꺼냅니다. 없으면 null입니다.
function readCookie(name) {
  const prefix = `${name}=`;
  const found = document.cookie.split("; ").find((cookie) => cookie.startsWith(prefix));
  return found === undefined ? null : decodeURIComponent(found.slice(prefix.length));
}
