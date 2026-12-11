// 모든 API 요청은 이 함수를 거칩니다. config.js(API_BASE_URL) 뒤에 로드합니다.
// jQuery라면 $.ajaxSetup({ xhrFields: { withCredentials: true } })와 $(document).ajaxError(...)로 하던 전역 처리를
// fetch에는 전역 설정이 없으므로 함수 하나에 모았습니다.

const LOGIN_PAGE = "login.html";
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

function isLoginPage() {
  return location.pathname.endsWith(`/${LOGIN_PAGE}`);
}

// document.cookie = "a=1; XSRF-TOKEN=abc" 에서 이름이 같은 값을 꺼냅니다. 없으면 null입니다.
function readCookie(name) {
  const prefix = `${name}=`;
  const found = document.cookie.split("; ").find((cookie) => cookie.startsWith(prefix));
  return found === undefined ? null : decodeURIComponent(found.slice(prefix.length));
}
