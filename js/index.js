// 대시보드. 지금은 환영 문구만 보여 줍니다.
// requireLogin()은 layout.js가 먼저 불렀으므로 /auth/me를 다시 요청하지 않고 같은 결과를 받습니다.
async function showWelcome() {
  const user = await requireLogin();
  document.getElementById("welcomeText").textContent = user
    ? `${formatLoginUser(user)}님 환영합니다.`
    : "사용자 정보를 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.";
}

showWelcome();
