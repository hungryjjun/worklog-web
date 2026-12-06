// 묻기 모드: 문장 질문 → 서버(AI)가 공지 본문을 근거로 답변 → AI 질문칸 아래에 답변과 근거 공지 표시
// notice-ai-search.js의 aiSearchForm, aiQuestionInput, aiSearchButton, AI_FAILURE_MESSAGE, hideAiMessage와
// notice-list.js의 openNoticePopup을 사용하므로 두 파일 뒤에 로드합니다.

const AI_MODE_ASK = "ask";
const AI_ANSWER_WAITING_TEXT = "답변을 찾는 중...";

// 모드별 질문칸 예시 문구입니다. 키는 라디오 버튼의 value입니다.
const AI_QUESTION_PLACEHOLDERS = {
  find: "예: 올해 인사 공지 보여줘",
  ask: "예: 올해 정보보안 교육 장소 어디야?",
};

const aiAnswerArea = document.getElementById("noticeAiAnswer");
const aiAnswerStatus = document.getElementById("noticeAiAnswerStatus");
const aiAnswerResult = document.getElementById("noticeAiAnswerResult");
const aiAnswerText = document.getElementById("noticeAiAnswerText");
const aiAnswerSources = document.getElementById("noticeAiAnswerSources");
const aiAnswerSourceList = document.getElementById("noticeAiAnswerSourceList");

// 마지막 묻기 요청 번호입니다. 새로 찾기나 묻기를 누르면 번호를 올려, 늦게 온 이전 답변을 버립니다.
let latestAnswerRequestId = 0;

// jQuery의 $("input[name=aiMode]:checked").val()과 같습니다.
function getAiMode() {
  return aiSearchForm.elements.aiMode.value;
}

async function askAi() {
  // 버튼이 비활성(찾기나 묻기를 기다리는 중)이면 Enter로 들어와도 보내지 않습니다.
  if (aiSearchButton.disabled) {
    return;
  }

  const requestId = ++latestAnswerRequestId;
  hideAiMessage(); // 찾기 모드에서 남은 "이렇게 이해했어요"는 이번 질문과 맞지 않으므로 지웁니다.

  const question = aiQuestionInput.value.trim();
  if (question === "") {
    showAnswerStatus("질문을 입력해 주세요.", { isError: true });
    aiQuestionInput.focus();
    return;
  }

  showAnswerStatus(AI_ANSWER_WAITING_TEXT);
  // 찾기와 묻기가 같은 버튼을 쓰므로, 막아 두면 기다리는 동안 둘 다 실행되지 않습니다.
  aiSearchButton.disabled = true;

  try {
    // $.ajax({ type: "POST", contentType: "application/json", data: JSON.stringify(...) })와 같습니다.
    const response = await fetch(`${API_BASE_URL}/notices/ai-answer`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ question }),
    });

    // fetch는 400/502에서 오류를 던지지 않으므로 상태 코드를 직접 나눕니다.
    if (!response.ok) {
      const message = response.status === 400
        ? (await readErrorMessage(response)) ?? "질문을 확인해 주세요."
        : AI_FAILURE_MESSAGE; // 502(AI 실패)와 그 밖의 서버 오류
      if (requestId === latestAnswerRequestId) {
        showAnswerStatus(message, { isError: true });
      }
      return;
    }

    const data = await response.json();
    if (requestId !== latestAnswerRequestId) {
      return; // 그사이 새로 찾기나 묻기를 했으므로 이 답변은 그리지 않습니다.
    }
    renderAnswer(data);
  } catch (error) {
    if (requestId !== latestAnswerRequestId) {
      return;
    }
    // 서버가 꺼져 있거나 네트워크가 끊긴 경우입니다.
    console.error("AI 답변 실패:", error);
    showAnswerStatus(AI_FAILURE_MESSAGE, { isError: true });
  } finally {
    aiSearchButton.disabled = false;
  }
}

// { answer, sources: [{ noticeSeq, title }], message }
// 조건을 못 찾았거나 검색 결과가 없으면 서버는 answer 없이 message만 줍니다.
function renderAnswer({ answer, sources, message }) {
  if (!answer) {
    showAnswerStatus(message ?? "답변을 찾지 못했습니다.");
    return;
  }

  // AI가 준 답변과 제목도 textContent로만 넣습니다. 태그가 섞여 와도 글자로 보입니다. (jQuery의 .text())
  aiAnswerText.textContent = answer;
  aiAnswerSourceList.replaceChildren(...(sources ?? []).map(createSourceItem));
  aiAnswerSources.hidden = aiAnswerSourceList.children.length === 0;

  aiAnswerStatus.hidden = true;
  aiAnswerResult.hidden = false;
  aiAnswerArea.hidden = false;
}

// 목록의 제목 링크와 같은 상세 팝업을 엽니다.
function createSourceItem({ noticeSeq, title }) {
  const item = document.createElement("li");
  const link = document.createElement("a");
  link.href = `notice-detail.html?noticeSeq=${encodeURIComponent(noticeSeq)}`;
  link.textContent = title;
  link.addEventListener("click", (event) => {
    event.preventDefault(); // 기본 동작인 현재 창 이동을 막습니다.
    openNoticePopup(link.href);
  });
  item.append(link);
  return item;
}

// 기다리는 중, 안내(message), 오류를 보여주고 이전 답변은 숨깁니다.
function showAnswerStatus(text, { isError = false } = {}) {
  aiAnswerStatus.textContent = text;
  aiAnswerStatus.classList.toggle("is-error", isError);
  aiAnswerStatus.hidden = false;
  aiAnswerResult.hidden = true;
  aiAnswerArea.hidden = false;
}

// 찾기를 실행하면 이전 묻기 결과를 지우고, 기다리던 묻기 응답도 버립니다.
function clearAnswer() {
  latestAnswerRequestId++;
  aiAnswerArea.hidden = true;
  aiAnswerStatus.textContent = "";
  aiAnswerText.textContent = "";
  aiAnswerSourceList.replaceChildren();
}

function updateQuestionPlaceholder() {
  aiQuestionInput.placeholder = AI_QUESTION_PLACEHOLDERS[getAiMode()];
}

// 버튼 클릭과 질문칸 Enter가 모두 submit으로 옵니다. preventDefault는 notice-ai-search.js가 먼저 합니다.
aiSearchForm.addEventListener("submit", () => {
  if (getAiMode() === AI_MODE_ASK) {
    askAi();
  } else {
    clearAnswer();
  }
});

// 라디오 버튼의 change가 폼까지 올라옵니다. (jQuery의 $(form).on("change", "input[name=aiMode]", ...))
aiSearchForm.addEventListener("change", (event) => {
  if (event.target.name === "aiMode") {
    updateQuestionPlaceholder();
  }
});

// 새로고침·뒤로가기 때 브라우저가 이전에 고른 라디오를 되살릴 수 있어, 처음에도 맞춰 둡니다.
updateQuestionPlaceholder();
