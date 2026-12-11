// 글로벌 메뉴바(GNB, 상단)와 로컬 메뉴바(LNB, 왼쪽)를 그립니다.
// HTML에는 <header id="gnb">, <nav id="lnb"> 빈 자리만 두고 내용은 여기서 채웁니다. (JSP의 <%@ include %> 대신)
// api.js(requireLogin, apiFetch, LOGIN_PAGE, DASHBOARD_PAGE)와 common.js(formatLoginUser) 뒤에 로드합니다.

// 메뉴는 이 배열에만 정의합니다. 하위 메뉴를 추가할 때는 children에 한 줄만 넣습니다.
// - 대메뉴 url: 있으면 GNB에서 누를 때 그 화면으로 이동, 없으면 LNB만 펼칩니다.
// - lnbTitle: LNB 맨 위 제목
// - 하위 메뉴 url: null이면 아직 없는 화면이므로 "준비 중"으로 표시하고 누르면 이동하지 않습니다.
const MENUS = [
  {
    name: "복무",
    lnbTitle: "복무",
    children: [
      { name: "근태현황", url: null },
      { name: "휴가신청", url: null },
    ],
  },
  {
    name: "공지사항",
    lnbTitle: "공지",
    url: "notice-list.html",
    children: [
      { name: "공지사항", url: "notice-list.html" },
    ],
  },
];

const gnbElement = document.getElementById("gnb");
const lnbElement = document.getElementById("lnb");

// "/notice-list.html?page=2" → "notice-list.html". Live Server의 "/"는 대시보드(index.html)입니다.
function getCurrentPage() {
  return location.pathname.split("/").pop() || DASHBOARD_PAGE;
}

// 지금 화면이 속한 대메뉴입니다. 대시보드처럼 어느 메뉴에도 없으면 null입니다.
function findCurrentMenu() {
  const currentPage = getCurrentPage();
  return MENUS.find((menu) => menu.children.some((child) => child.url === currentPage)) ?? null;
}

// 로고 | 대메뉴 | (오른쪽) 이름(역할) 로그아웃
function renderGnb() {
  const logo = document.createElement("a");
  logo.className = "gnb-logo";
  logo.href = DASHBOARD_PAGE;
  logo.textContent = "Worklog";

  const menuNav = document.createElement("nav");
  menuNav.setAttribute("aria-label", "대메뉴");
  const menuList = document.createElement("ul");
  menuList.className = "gnb-menu";
  menuList.append(...MENUS.map(createGnbItem));
  menuNav.append(menuList);

  const userArea = document.createElement("div");
  userArea.className = "gnb-user";
  const userName = document.createElement("span");
  userName.id = "gnbUserName";
  const logoutButton = document.createElement("button");
  logoutButton.type = "button";
  logoutButton.id = "logoutButton";
  logoutButton.className = "button";
  logoutButton.textContent = "로그아웃";
  logoutButton.addEventListener("click", logout);
  userArea.append(userName, logoutButton);

  gnbElement.replaceChildren(logo, menuNav, userArea);
}

// 이동할 화면이 있는 대메뉴는 링크(<a>), 없는 대메뉴는 LNB만 펼치는 버튼입니다.
function createGnbItem(menu) {
  const item = document.createElement("li");
  const control = document.createElement(menu.url ? "a" : "button");
  control.className = "gnb-menu-item";
  control.textContent = menu.name;

  if (menu.url) {
    control.href = menu.url; // 이동한 화면에서 findCurrentMenu()가 LNB를 다시 그립니다.
  } else {
    control.type = "button";
    control.addEventListener("click", () => selectMenu(menu));
  }

  control.dataset.menuName = menu.name; // 선택 표시(is-active)를 찾을 때 씁니다.
  item.append(control);
  return item;
}

// GNB에서 선택 표시를 옮기고 LNB를 그 메뉴로 바꿉니다.
function selectMenu(menu) {
  gnbElement.querySelectorAll(".gnb-menu-item").forEach((control) => {
    control.classList.toggle("is-active", menu !== null && control.dataset.menuName === menu.name);
  });
  renderLnb(menu);
}

function renderLnb(menu) {
  if (menu === null) {
    const empty = document.createElement("p");
    empty.className = "lnb-empty";
    empty.textContent = "위 메뉴를 선택하세요.";
    lnbElement.replaceChildren(empty);
    return;
  }

  const title = document.createElement("p");
  title.className = "lnb-title";
  title.textContent = menu.lnbTitle;

  const list = document.createElement("ul");
  list.className = "lnb-list";
  list.append(...menu.children.map(createLnbItem));

  lnbElement.replaceChildren(title, list);
}

function createLnbItem(child) {
  const item = document.createElement("li");

  // 아직 없는 화면: 링크가 아니므로 눌러도 이동하지 않습니다.
  if (child.url === null) {
    const disabled = document.createElement("span");
    disabled.className = "lnb-item lnb-item-disabled";
    disabled.setAttribute("aria-disabled", "true");
    const badge = document.createElement("span");
    badge.className = "lnb-badge";
    badge.textContent = "준비 중";
    disabled.append(child.name, badge);
    item.append(disabled);
    return item;
  }

  const link = document.createElement("a");
  link.className = "lnb-item";
  link.href = child.url;
  link.textContent = child.name;
  if (child.url === getCurrentPage()) {
    link.setAttribute("aria-current", "page"); // CSS 강조와 스크린리더 안내에 함께 쓰입니다.
  }
  item.append(link);
  return item;
}

// 서버에서 세션을 지운 뒤 로그인 화면으로 갑니다. 실패하면 세션이 남아 있으므로 이동하지 않고 알립니다.
async function logout() {
  const logoutButton = document.getElementById("logoutButton");
  logoutButton.disabled = true; // 두 번 누르는 것을 막습니다.

  try {
    const response = await apiFetch("/auth/logout", { method: "POST" });
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }
    location.replace(LOGIN_PAGE); // 방문 기록을 남기지 않습니다.
  } catch (error) {
    console.error("로그아웃 실패:", error);
    alert("로그아웃하지 못했습니다. 잠시 후 다시 시도해 주세요.");
    logoutButton.disabled = false;
  }
}

async function initLayout() {
  renderGnb();
  selectMenu(findCurrentMenu());

  // 로그인 확인이 끝날 때까지 화면은 숨겨져 있습니다(auth-pending). 사용자 정보를 못 받으면 이름 칸은 비워 둡니다.
  const user = await requireLogin();
  document.getElementById("gnbUserName").textContent = user ? formatLoginUser(user) : "";
}

initLayout();
