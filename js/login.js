// 로그인 화면. 이 화면의 요청은 모두 redirectOnUnauthorized: false로 보냅니다.
// - 서버는 비밀번호가 틀려도 401을 줍니다. 이동하지 않아야 서버 문구를 보여 줄 수 있습니다.
// - /auth/me의 401은 "로그인 안 함"이므로 이 화면에 그대로 있습니다. 이동하면 같은 화면을 계속 다시 엽니다.
// api.js(apiFetch, DASHBOARD_PAGE)와 common.js(readErrorMessage) 뒤에 로드합니다.

const LOGIN_BUTTON_TEXT = "로그인";
const LOGGING_IN_TEXT = "로그인 중...";
const LOGIN_FAILURE_MESSAGE = "로그인하지 못했습니다. 잠시 후 다시 시도해 주세요.";

const loginForm = document.getElementById("loginForm");
const empNoInput = document.getElementById("loginEmpNo");
const passwordInput = document.getElementById("loginPassword");
const loginButton = document.getElementById("loginButton");
const loginError = document.getElementById("loginError");

// 이미 로그인했으면 대시보드로 보내고, 아니면 로그인 폼을 보여 줍니다.
async function checkAlreadyLoggedIn() {
  try {
    const response = await apiFetch("/auth/me", { redirectOnUnauthorized: false });
    if (response.ok) {
      location.replace(DASHBOARD_PAGE); // 화면은 숨긴 채로 이동합니다.
      return;
    }
    // 401: 로그인하지 않은 상태이므로 폼을 보여 줍니다.
  } catch (error) {
    // 서버가 꺼져 있는 경우입니다. 폼은 보여 주고, 로그인을 누르면 오류를 안내합니다.
    console.error("로그인 여부 확인 실패:", error);
  }

  document.body.classList.remove("auth-pending");
  empNoInput.focus();
}

async function login(event) {
  event.preventDefault(); // 폼의 기본 동작인 페이지 이동(새로고침)을 막습니다.

  // 버튼이 비활성이면 Enter도 submit되지 않지만, 혹시 모를 중복 요청을 한 번 더 막습니다.
  if (loginButton.disabled) {
    return;
  }

  const empNo = empNoInput.value.trim();
  const password = passwordInput.value; // 비밀번호는 공백도 글자일 수 있으므로 trim하지 않습니다.

  // 서버 LoginRequest의 @NotBlank 문구와 같습니다. 빈 값은 서버에 보내지 않고 바로 안내합니다.
  if (empNo === "") {
    showLoginError("사번을 입력해 주세요.", empNoInput);
    return;
  }
  if (password === "") {
    showLoginError("비밀번호를 입력해 주세요.", passwordInput);
    return;
  }

  hideLoginError();
  setLoggingIn(true);
  let succeeded = false;

  try {
    const response = await apiFetch("/auth/login", {
      method: "POST",
      body: JSON.stringify({ empNo, password }),
      redirectOnUnauthorized: false,
    });

    // 401(사번·비밀번호 틀림), 400(검증 실패) 모두 서버 문구를 그대로 보여 줍니다.
    if (!response.ok) {
      showLoginError((await readErrorMessage(response)) ?? LOGIN_FAILURE_MESSAGE, passwordInput);
      passwordInput.select(); // 다시 입력하기 쉽게 비밀번호를 선택해 둡니다.
      return;
    }

    succeeded = true;
    // 로그인하면 항상 대시보드로 갑니다. 방문 기록을 남기지 않아 뒤로가기로 로그인 화면에 돌아오지 않습니다.
    location.replace(DASHBOARD_PAGE);
  } catch (error) {
    // 서버가 꺼져 있거나 네트워크가 끊긴 경우입니다. fetch는 이때만 오류를 던집니다.
    console.error("로그인 실패:", error);
    showLoginError(LOGIN_FAILURE_MESSAGE);
  } finally {
    // 성공했으면 화면을 떠나는 중이므로 버튼을 막아 둔 채로 둡니다.
    if (!succeeded) {
      setLoggingIn(false);
    }
  }
}

// 기다리는 동안 버튼을 막고 글자를 바꿉니다. (jQuery의 .prop("disabled", true).text("로그인 중..."))
function setLoggingIn(isLoggingIn) {
  loginButton.disabled = isLoggingIn;
  loginButton.textContent = isLoggingIn ? LOGGING_IN_TEXT : LOGIN_BUTTON_TEXT;
}

// 서버 문구도 textContent로만 넣습니다. (jQuery의 .text())
function showLoginError(text, focusTarget) {
  loginError.textContent = text;
  loginError.hidden = false;
  focusTarget?.focus();
}

function hideLoginError() {
  loginError.textContent = "";
  loginError.hidden = true;
}

// 로그인 버튼 클릭과 입력칸의 Enter가 모두 submit으로 옵니다.
loginForm.addEventListener("submit", login);

checkAlreadyLoggedIn();
