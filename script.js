// =========================
// Supabase 연결 설정
// =========================

const SUPABASE_URL = "https://qbqjiqiqxpvrwslisfmz.supabase.co";
const SUPABASE_KEY = "sb_publishable_80BQKRwDwdaNaRTJ6nNXAA_OXf2dYq7";

let db = null;

// 현재 로그인한 사용자 ID
let currentUserId = null;

// 인증 및 데이터 처리 상태
let authBusy = false;
let dataBusy = false;
let dataReady = false;

// 목록 불러오기 상태
let listLoading = false;

// 내역 저장 상태 (이번 추가 기능)
let isSaving = false;

// 계정 변경 시 이전 요청을 구분
let sessionVersion = 0;

// 가계부 내역 배열
let transactions = [];


// =========================
// 로그인 관련 HTML 요소
// =========================

const authLoading = document.getElementById("auth-loading");
const authSection = document.getElementById("auth-section");
const appSection = document.getElementById("app-section");
const authForm = document.getElementById("auth-form");

const emailInput = document.getElementById("email");
const passwordInput = document.getElementById("password");

const loginBtn = document.getElementById("login-btn");
const signupBtn = document.getElementById("signup-btn");
const logoutBtn = document.getElementById("logout-btn");

const authMessage = document.getElementById("auth-message");
const userEmail = document.getElementById("user-email");


// =========================
// 가계부 HTML 요소
// =========================

const dateInput = document.getElementById("date");
const typeInput = document.getElementById("type");
const categoryInput = document.getElementById("category");
const descriptionInput = document.getElementById("description");
const amountInput = document.getElementById("amount");
const addBtn = document.getElementById("add-btn");

const transactionList = document.getElementById("transaction-list");
const inputSection = document.querySelector(".input-section");
const summarySection = document.querySelector(".summary-section");
const listSection = document.querySelector(".list-section");

const totalIncome = document.getElementById("total-income");
const totalExpense = document.getElementById("total-expense");
const totalBalance = document.getElementById("total-balance");

// 기존 추가 버튼의 글자 저장 (이번 추가 기능)
const originalAddBtnText = addBtn.textContent.trim();


// =========================
// 카테고리 설정
// =========================

const categories = {
    income: ["월급", "용돈", "기타"],
    expense: ["식비", "교통", "쇼핑", "생활", "기타"]
};

const categoryEmojis = {
    "월급": "💵",
    "용돈": "💰",
    "식비": "🍚",
    "교통": "🚌",
    "쇼핑": "🛍️",
    "생활": "🏠",
    "기타": "📦"
};


// =========================
// 오늘 날짜 자동 입력
// =========================

const today = new Date();

const year = today.getFullYear();
const month = String(today.getMonth() + 1).padStart(2, "0");
const day = String(today.getDate()).padStart(2, "0");

dateInput.value = `${year}-${month}-${day}`;


// =========================
// 카테고리 자동 변경
// =========================

function updateCategories() {

    categoryInput.replaceChildren();

    categories[typeInput.value].forEach(category => {

        const option = document.createElement("option");

        option.value = category;

        option.textContent =
            categoryEmojis[category] + " " + category;

        categoryInput.appendChild(option);
    });
}

typeInput.addEventListener("change", updateCategories);

updateCategories();


// =========================
// 금액 실시간 쉼표 표시
// =========================

amountInput.type = "text";
amountInput.inputMode = "numeric";

amountInput.addEventListener("input", function () {

    // 커서 앞에 있는 숫자 개수 확인
    const digitCount = amountInput.value
        .slice(0, amountInput.selectionStart)
        .replace(/[^0-9]/g, "").length;

    // 숫자 이외의 문자 제거
    const digits = amountInput.value
        .replace(/[^0-9]/g, "")
        .replace(/^0+(?=\d)/, "");

    // 천 단위 쉼표 추가
    const formatted = digits.replace(
        /\B(?=(\d{3})+(?!\d))/g,
        ","
    );

    amountInput.value = formatted;

    // 커서 위치 유지
    let position = 0;
    let count = 0;

    while (
        position < formatted.length &&
        count < digitCount
    ) {

        if (/[0-9]/.test(formatted[position])) {
            count++;
        }

        position++;
    }

    amountInput.setSelectionRange(position, position);
});


// =========================
// 잔액 부족 경고 메시지
// =========================

const warningMessage = document.createElement("div");

warningMessage.id = "warning-message";

warningMessage.textContent =
    "⚠️ 지출이 수입보다 많아요";

warningMessage.setAttribute("role", "alert");

Object.assign(warningMessage.style, {
    backgroundColor: "#fff0f0",
    color: "#dc2626",
    border: "1px solid #f5caca",
    borderRadius: "14px",
    padding: "18px",
    marginBottom: "24px",
    textAlign: "center",
    fontWeight: "bold",
    fontSize: "15px",
    boxShadow: "0 4px 15px rgba(220, 38, 38, 0.05)"
});

warningMessage.hidden = true;

summarySection.after(warningMessage);


// =========================
// 내역 목록 하단 영역
// =========================

const listFooter = document.createElement("div");

Object.assign(listFooter.style, {
    display: "flex",
    flexWrap: "wrap",
    alignItems: "center",
    justifyContent: "space-between",
    gap: "12px",
    marginTop: "18px",
    paddingTop: "16px",
    borderTop: "1px solid #eeeeee"
});


// 내역 건수 표시
const recordCount = document.createElement("span");

recordCount.setAttribute("aria-live", "polite");

recordCount.style.fontSize = "13px";
recordCount.style.color = "#666666";


// 전체 삭제 버튼
const deleteAllBtn = document.createElement("button");

deleteAllBtn.type = "button";
deleteAllBtn.className = "delete-btn";
deleteAllBtn.textContent = "🗑️ 전체 삭제";

deleteAllBtn.style.color = "#dc2626";
deleteAllBtn.style.fontSize = "13px";
deleteAllBtn.style.fontWeight = "bold";


// 목록 하단에 배치
listFooter.append(recordCount, deleteAllBtn);

listSection.appendChild(listFooter);


// =========================
// DB 처리 상태 메시지
// =========================

const dataMessage = document.createElement("p");

dataMessage.setAttribute("role", "status");

Object.assign(dataMessage.style, {
    fontSize: "14px",
    textAlign: "center",
    lineHeight: "1.6",
    color: "#96846b"
});

dataMessage.hidden = true;

inputSection.before(dataMessage);


// DB 처리 메시지 표시
function showDataMessage(message, isError = false) {

    dataMessage.textContent = message;

    dataMessage.style.color =
        isError ? "#dc2626" : "#96846b";

    dataMessage.hidden = !message;
}


// =========================
// 금액 표시 함수
// =========================

function formatMoney(amount) {

    return amount.toLocaleString("ko-KR") + "원";
}


// =========================
// 현재 로그인 계정 확인
// =========================

function isCurrentSession(userId, version) {

    return (
        currentUserId === userId &&
        sessionVersion === version
    );
}


// ========================================
// 버튼 활성화 및 비활성화
// 이번 수정 핵심 기능
// ========================================

function updateControls() {

    const disabled =
        !currentUserId ||
        !dataReady ||
        dataBusy ||
        listLoading ||
        isSaving;

    // 추가 버튼 잠금 상태
    addBtn.disabled = disabled;

    // 저장 중이면 버튼 글자 변경
    // 저장이 끝나면 기존 글자로 복원
    addBtn.textContent = isSaving
        ? "저장 중..."
        : originalAddBtnText;

    // 저장 중 상태 표시
    addBtn.setAttribute(
        "aria-busy",
        String(isSaving)
    );

    // 비활성화된 버튼은 흐리게 표시
    addBtn.style.opacity =
        disabled ? "0.5" : "1";

    addBtn.style.cursor =
        disabled ? "not-allowed" : "pointer";


    // 전체 삭제 버튼 상태
    deleteAllBtn.disabled =
        disabled || transactions.length === 0;

    deleteAllBtn.style.opacity =
        deleteAllBtn.disabled ? "0.5" : "1";

    deleteAllBtn.style.cursor =
        deleteAllBtn.disabled ? "not-allowed" : "pointer";


    // 개별 삭제 버튼 상태
    transactionList
        .querySelectorAll(".delete-btn")
        .forEach(button => {

            button.disabled = disabled;

            button.style.opacity =
                disabled ? "0.5" : "1";

            button.style.cursor =
                disabled ? "not-allowed" : "pointer";
        });
}


// =========================
// Supabase 데이터 형식 변환
// =========================

function convertTransaction(item) {

    return {
        id: item.id,
        user_id: item.user_id,
        date: item.date,

        // DB의 한글 값을 화면 형식으로 변환
        type: item.type === "수입" ? "income" : "expense",

        category: item.category,
        description: item.description || "",
        amount: Number(item.amount),
        created_at: item.created_at
    };
}


// =========================
// Supabase에서 본인 내역 조회
// =========================

async function fetchTransactions(userId) {

    let result = [];

    // 많은 내역을 여러 번 나누어 조회
    const pageSize = 500;

    let start = 0;

    while (true) {

        const { data, error } = await db
            .from("transactions")
            .select(
                "id, user_id, date, type, category, description, amount, created_at"
            )

            // 로그인한 사용자의 내역만 조회
            .eq("user_id", userId)

            // 최근 날짜 및 등록 시간순 정렬
            .order("date", { ascending: false })
            .order("created_at", { ascending: false })
            .order("id", { ascending: false })

            // 조회할 범위 지정
            .range(start, start + pageSize - 1);


        // 조회 실패 시 오류 전달
        if (error) {
            throw error;
        }

        result.push(...data.map(convertTransaction));

        // 마지막 페이지까지 조회했으면 종료
        if (data.length < pageSize) {
            break;
        }

        start += pageSize;
    }

    return result;
}


// =========================
// DB 내역 불러오기 및 화면 갱신
// =========================

async function reloadTransactions(userId, version) {

    // 계정이 변경되었으면 실행하지 않음
    if (!isCurrentSession(userId, version)) {
        return false;
    }

    // 목록 불러오기 시작
    listLoading = true;

    // 목록에 불러오는 중 메시지 표시
    renderTransactions();

    try {

        // Supabase에서 최신 내역 조회
        const data = await fetchTransactions(userId);

        // 조회 도중 계정이 변경되었는지 확인
        if (!isCurrentSession(userId, version)) {
            return false;
        }

        // 기존 목록을 최신 DB 내역으로 교체
        transactions = data;

        dataReady = true;

        return true;

    } finally {

        // 현재 로그인 계정이 맞는지 확인
        if (isCurrentSession(userId, version)) {

            // 조회 완료 또는 실패 시 로딩 메시지 숨기기
            listLoading = false;

            // 실제 목록 또는 빈 목록 안내 표시
            renderTransactions();
        }
    }
}


// =========================
// 로그인 후 최초 내역 불러오기
// =========================

async function loadTransactions(userId, version) {

    if (!isCurrentSession(userId, version)) {
        return;
    }

    dataBusy = true;
    dataReady = false;

    updateControls();

    showDataMessage("가계부 내역을 불러오고 있어요...");

    try {

        // DB에서 내역 불러오기
        const loaded = await reloadTransactions(
            userId,
            version
        );

        if (!loaded) return;

        showDataMessage("");

    } catch (error) {

        if (!isCurrentSession(userId, version)) {
            return;
        }

        console.error("내역 조회 오류:", error);

        transactions = [];

        dataReady = false;

        showDataMessage(
            "내역을 불러오지 못했어요. 새로고침해주세요.",
            true
        );

        alert(
            "내역을 불러오지 못했어요.\n" +
            error.message
        );

    } finally {

        if (isCurrentSession(userId, version)) {

            dataBusy = false;

            // 로딩 상태 종료
            listLoading = false;

            renderTransactions();
        }
    }
}


// =========================
// 전체 내역 화면 표시
// =========================

function renderTransactions() {

    // 기존 목록을 모두 비우기
    transactionList.replaceChildren();

    // 목록의 조회 상태 표시
    transactionList.setAttribute(
        "aria-busy",
        String(listLoading)
    );


    // =========================
    // 내역을 불러오는 중일 때
    // =========================

    if (listLoading) {

        const row = transactionList.insertRow();

        row.id = "loading-message";

        const cell = row.insertCell();

        // 표의 6개 열을 하나로 합치기
        cell.colSpan = 6;

        // 로딩 안내 메시지
        cell.textContent = "⏳ 불러오는 중...";

        cell.setAttribute("role", "status");

        Object.assign(cell.style, {
            padding: "45px 10px",
            textAlign: "center",
            color: "#96846b",
            fontSize: "14px",
            fontWeight: "bold",
            borderBottom: "none"
        });

        // 합계 및 버튼 상태 갱신
        updateSummary();
        updateControls();

        // 빈 목록 메시지가 함께 표시되지 않도록 중단
        return;
    }


    // =========================
    // 최근 날짜순 정렬
    // =========================

    const sorted = [...transactions].sort((a, b) => {

        return (
            b.date.localeCompare(a.date) ||
            String(b.created_at || "").localeCompare(
                String(a.created_at || "")
            )
        );
    });


    // =========================
    // 내역이 없을 때
    // =========================

    if (sorted.length === 0) {

        const row = transactionList.insertRow();

        row.id = "empty-message";

        const cell = row.insertCell();

        cell.colSpan = 6;

        const icon = document.createElement("div");

        icon.className = "empty-icon";
        icon.textContent = "🐾";

        let message = "아직 내역이 없어요";

        // 조회 실패 시 오류 안내
        if (currentUserId && !dataReady) {

            message =
                "내역을 확인하려면 새로고침해주세요";
        }

        cell.append(icon, message);
    }


    // =========================
    // 내역을 표에 표시
    // =========================

    sorted.forEach(item => {

        const row = transactionList.insertRow();

        // 날짜
        row.insertCell().textContent = item.date;

        // 수입 또는 지출
        const typeCell = row.insertCell();

        typeCell.textContent =
            item.type === "income" ? "수입" : "지출";

        typeCell.classList.add(item.type);


        // 카테고리
        row.insertCell().textContent =
            (categoryEmojis[item.category] || "📦") +
            " " + item.category;


        // 내용
        row.insertCell().textContent = item.description;


        // 금액
        const amountCell = row.insertCell();

        amountCell.textContent =
            formatMoney(item.amount);

        amountCell.classList.add(
            item.type,
            "amount-cell"
        );


        // =========================
        // 개별 삭제 버튼 생성
        // =========================

        const deleteBtn = document.createElement("button");

        deleteBtn.type = "button";
        deleteBtn.className = "delete-btn";
        deleteBtn.textContent = "🗑️";
        deleteBtn.title = "내역 삭제";

        deleteBtn.setAttribute(
            "aria-label",
            item.description + " 내역 삭제"
        );


        // 삭제 버튼 클릭
        deleteBtn.addEventListener("click", function () {

            deleteTransaction(item.id);
        });

        row.insertCell().appendChild(deleteBtn);
    });


    // 합계 및 내역 건수 갱신
    updateSummary();

    // 버튼 상태 갱신
    updateControls();
}


// =========================
// 합계 및 내역 건수 계산
// =========================

function updateSummary() {

    let income = 0n;
    let expense = 0n;

    let incomeCount = 0;
    let expenseCount = 0;


    // 수입 및 지출 계산
    transactions.forEach(item => {

        if (item.type === "income") {

            income += BigInt(item.amount);
            incomeCount++;

        } else {

            expense += BigInt(item.amount);
            expenseCount++;
        }
    });


    // 잔액 계산
    const balance = income - expense;

    totalIncome.textContent =
        formatMoney(income);

    totalExpense.textContent =
        formatMoney(expense);

    totalBalance.textContent =
        formatMoney(balance);


    // 잔액이 마이너스일 경우 빨간색
    totalBalance.classList.toggle(
        "negative",
        balance < 0n
    );


    // 잔액 부족 경고 표시
    warningMessage.hidden = balance >= 0n;


    // 전체 내역 건수 표시
    recordCount.textContent =
        `내역 ${transactions.length}건 - ` +
        `수입 ${incomeCount}건, ` +
        `지출 ${expenseCount}건`;
}


// ========================================
// 수입 및 지출 DB에 추가
// 이번 수정 핵심 기능
// ========================================

async function addTransaction() {

    // 로그인 여부 및 중복 저장 방지
    if (
        !currentUserId ||
        !dataReady ||
        dataBusy ||
        listLoading ||
        isSaving
    ) {
        return;
    }


    // 입력값 가져오기
    const date = dateInput.value;
    const type = typeInput.value;
    const category = categoryInput.value;

    const description = descriptionInput.value.trim();

    // 금액에 포함된 쉼표 제거
    const rawAmount = amountInput.value
        .replace(/,/g, "")
        .trim();

    const amount = Number(rawAmount);


    // 빈 입력칸 확인
    if (
        !date ||
        !type ||
        !category ||
        !description ||
        !rawAmount
    ) {

        alert("모든 항목을 입력해주세요.");

        return;
    }


    // 금액 검사
    if (!Number.isSafeInteger(amount) || amount <= 0) {

        alert("올바른 금액을 입력해주세요.");

        amountInput.focus();

        return;
    }


    // PostgreSQL INTEGER 최대값 검사
    if (amount > 2147483647) {

        alert("금액은 2,147,483,647원 이하로 입력해주세요.");

        return;
    }


    // 현재 로그인 계정 정보 저장
    const userId = currentUserId;
    const version = sessionVersion;


    // ====================================
    // 저장 시작 - 이번 추가 기능
    // ====================================

    // 저장 중 상태로 변경
    isSaving = true;

    // 다른 데이터 처리 방지
    dataBusy = true;


    // 추가 버튼 잠금 및 '저장 중...' 표시
    updateControls();

    showDataMessage("내역을 저장하고 있어요...");


    try {

        // Supabase transactions 테이블에 저장
        const { data, error } = await db
            .from("transactions")
            .insert({

                user_id: userId,

                date: date,

                // DB에 맞게 한글로 저장
                type: type === "income" ? "수입" : "지출",

                category: category,

                description: description,

                amount: amount
            })
            .select(
                "id, user_id, date, type, category, description, amount, created_at"
            )
            .single();


        // 저장 실패 시 오류 전달
        if (error) {
            throw error;
        }


        // 저장 중 계정이 변경되었는지 확인
        if (!isCurrentSession(userId, version)) {
            return;
        }


        // 저장된 내역을 화면에 추가
        transactions.unshift(
            convertTransaction(data)
        );

        renderTransactions();


        // 저장에 성공했을 때만 입력창 초기화
        descriptionInput.value = "";
        amountInput.value = "";

        descriptionInput.focus();

        showDataMessage("");

    } catch (error) {

        if (!isCurrentSession(userId, version)) {
            return;
        }

        console.error("DB 저장 오류:", error);

        showDataMessage(
            "내역 저장에 실패했어요.",
            true
        );

        // 저장 실패 시 알림창 표시
        alert(
            "내역을 저장하지 못했어요.\n" +
            error.message
        );

        // 저장에 실패하면 입력한 내용과 금액은 유지

    } finally {

        // ====================================
        // 저장 종료 - 이번 추가 기능
        // ====================================

        // 현재 로그인 계정이 같은 경우에만 상태 복원
        if (isCurrentSession(userId, version)) {

            // 성공 또는 실패에 관계없이 저장 상태 종료
            isSaving = false;

            dataBusy = false;

            // 버튼 잠금 해제 및 원래 글자로 복원
            updateControls();
        }
    }
}


// 추가 버튼 클릭
addBtn.addEventListener("click", addTransaction);


// =========================
// 개별 내역 삭제
// =========================

async function deleteTransaction(id) {

    // 로그인 및 데이터 처리 상태 확인
    if (!currentUserId || !dataReady || dataBusy) {
        return;
    }

    // 삭제할 내역 ID 확인
    if (!id) {

        alert("삭제할 내역을 찾을 수 없어요.");

        return;
    }


    // 삭제 확인 알림
    if (!confirm("이 내역을 삭제할까요?")) {
        return;
    }


    // 현재 로그인한 사용자 ID
    const userId = currentUserId;
    const version = sessionVersion;

    let deleteCompleted = false;


    // 중복 삭제 방지
    dataBusy = true;

    updateControls();

    showDataMessage("내역을 삭제하고 있어요...");


    try {

        // Supabase transactions 테이블에서 삭제
        const { error } = await db
            .from("transactions")
            .delete()

            // 선택한 내역의 ID로 삭제
            .eq("id", id)

            // 로그인한 사용자의 데이터만 삭제
            .eq("user_id", userId);


        if (error) {
            throw error;
        }

        deleteCompleted = true;


        // 계정이 변경되었는지 확인
        if (!isCurrentSession(userId, version)) {
            return;
        }


        // 삭제 후 최신 목록 다시 불러오기
        const loaded = await reloadTransactions(
            userId,
            version
        );

        if (!loaded) return;


        // 삭제한 내역이 DB에 남아 있는지 확인
        const stillExists = transactions.some(
            item => item.id === id
        );

        if (stillExists) {

            showDataMessage(
                "삭제 권한을 확인해주세요.",
                true
            );

            alert(
                "내역이 삭제되지 않았어요. " +
                "Supabase 삭제 권한을 확인해주세요."
            );

            return;
        }


        // 삭제 완료
        showDataMessage("");

    } catch (error) {

        if (!isCurrentSession(userId, version)) {
            return;
        }

        console.error("개별 삭제 오류:", error);


        // 삭제 요청 후 목록 조회에 실패한 경우
        if (deleteCompleted) {

            dataReady = false;

            showDataMessage(
                "삭제 결과를 확인하려면 새로고침해주세요.",
                true
            );

            alert(
                "삭제 요청은 완료되었지만 목록을 불러오지 못했어요.\n" +
                "새로고침 후 확인해주세요.\n" +
                error.message
            );

        } else {

            showDataMessage(
                "내역 삭제에 실패했어요.",
                true
            );

            alert(
                "내역을 삭제하지 못했어요.\n" +
                error.message
            );
        }

    } finally {

        if (isCurrentSession(userId, version)) {

            dataBusy = false;
            listLoading = false;

            renderTransactions();
        }
    }
}


// =========================
// 전체 내역 삭제
// =========================

async function deleteAllTransactions() {

    // 로그인 및 데이터 처리 상태 확인
    if (!currentUserId || !dataReady || dataBusy) {
        return;
    }


    // 삭제할 내역이 없으면 실행하지 않음
    if (transactions.length === 0) {
        return;
    }


    // 전체 삭제 확인 알림
    if (!confirm(
        "모든 내역을 삭제할까요?\n" +
        "삭제한 내역은 복구할 수 없어요."
    )) {

        return;
    }


    // 현재 로그인한 사용자 ID
    const userId = currentUserId;
    const version = sessionVersion;

    let deleteCompleted = false;


    // 중복 삭제 방지
    dataBusy = true;

    updateControls();

    showDataMessage("전체 내역을 삭제하고 있어요...");


    try {

        // Supabase transactions 테이블에서 삭제
        const { error } = await db
            .from("transactions")
            .delete()

            // 현재 로그인한 사용자의 데이터만 삭제
            .eq("user_id", userId);


        if (error) {
            throw error;
        }

        deleteCompleted = true;


        // 계정이 변경되었는지 확인
        if (!isCurrentSession(userId, version)) {
            return;
        }


        // 전체 삭제 후 최신 목록 다시 조회
        const loaded = await reloadTransactions(
            userId,
            version
        );

        if (!loaded) return;


        // 삭제 후 남아 있는 내역 확인
        if (transactions.length > 0) {

            showDataMessage(
                "DB에 남아 있는 내역이 있어요.",
                true
            );

            alert(
                "아직 남아 있는 내역이 있어요.\n" +
                "삭제 권한 또는 다른 기기의 추가 내역을 확인해주세요."
            );

            return;
        }


        // 전체 삭제 완료
        showDataMessage("");

    } catch (error) {

        if (!isCurrentSession(userId, version)) {
            return;
        }

        console.error("전체 삭제 오류:", error);


        // 삭제 요청 후 목록 조회 실패
        if (deleteCompleted) {

            dataReady = false;

            showDataMessage(
                "삭제 결과를 확인하려면 새로고침해주세요.",
                true
            );

            alert(
                "삭제 요청은 완료되었지만 목록을 불러오지 못했어요.\n" +
                "새로고침 후 확인해주세요.\n" +
                error.message
            );

        } else {

            showDataMessage(
                "전체 삭제에 실패했어요.",
                true
            );

            alert(
                "전체 내역을 삭제하지 못했어요.\n" +
                error.message
            );
        }

    } finally {

        if (isCurrentSession(userId, version)) {

            dataBusy = false;
            listLoading = false;

            renderTransactions();
        }
    }
}


// 전체 삭제 버튼 클릭
deleteAllBtn.addEventListener(
    "click",
    deleteAllTransactions
);


// =========================
// Enter 키 등록 기능
// =========================

inputSection.addEventListener("keydown", function (event) {

    // 한글 입력 중에는 실행하지 않음
    if (event.isComposing || event.keyCode === 229) {
        return;
    }

    if (
        event.key === "Enter" &&
        event.target.matches("input")
    ) {

        event.preventDefault();

        // 중복 등록 방지
        if (event.repeat) {
            return;
        }

        // 저장 중이거나 버튼이 잠겨 있으면 등록하지 않음
        if (isSaving || addBtn.disabled) {
            return;
        }

        addBtn.click();
    }
});


// =========================
// 인증 결과 메시지 표시
// =========================

function showAuthMessage(message, type = "") {

    authMessage.textContent = message;

    authMessage.className = type;
}


// =========================
// 로그인 상태에 따른 화면 변경
// =========================

function updateAuthUI(session) {

    const nextUserId = session?.user?.id || null;

    const previousUserId = currentUserId;

    authLoading.hidden = true;


    // 로그인 계정이 변경된 경우
    if (previousUserId !== nextUserId) {

        // 이전 계정의 요청 무효화
        sessionVersion++;

        // 이전 계정 내역 제거
        transactions = [];

        currentUserId = nextUserId;

        dataReady = false;
        dataBusy = Boolean(nextUserId);

        // 이전 계정의 저장 상태 초기화
        isSaving = false;

        // 로그인 직후부터 목록 로딩 메시지 표시
        listLoading = Boolean(nextUserId);

        descriptionInput.value = "";
        amountInput.value = "";

        showDataMessage("");

        renderTransactions();

        authForm.reset();

        showAuthMessage("");
    }


    // 로그인한 경우
    if (nextUserId) {

        currentUserId = nextUserId;

        // 로그인한 이메일 표시
        userEmail.textContent =
            session.user.email || "";

        // 로그인 화면 숨기기
        authSection.hidden = true;

        // 가계부 화면 표시
        appSection.hidden = false;


        // 최초 로그인 또는 계정 변경 시 DB 조회
        if (previousUserId !== nextUserId) {

            const version = sessionVersion;

            // 인증 이벤트가 끝난 뒤 DB 내역 조회
            setTimeout(function () {

                loadTransactions(nextUserId, version);

            }, 0);
        }

    } else {

        // 로그아웃 상태
        currentUserId = null;

        dataReady = false;
        dataBusy = false;

        // 로딩 및 저장 상태 초기화
        listLoading = false;
        isSaving = false;

        // 가계부 화면 숨기기
        appSection.hidden = true;

        // 로그인 화면 표시
        authSection.hidden = false;

        // 사용자 이메일 초기화
        userEmail.textContent = "";

        // 이전 사용자 데이터 초기화
        transactions = [];

        showDataMessage("");

        renderTransactions();
    }

    updateControls();
}


// =========================
// 인증 오류 메시지
// =========================

function getAuthErrorMessage(error) {

    switch (error.code) {

        case "invalid_credentials":
            return "이메일 또는 비밀번호가 올바르지 않아요.";

        case "email_not_confirmed":
            return "이메일 인증을 먼저 완료해주세요.";

        case "user_already_exists":
            return "이미 가입된 이메일이에요.";

        case "weak_password":
            return "비밀번호가 너무 짧거나 안전하지 않아요.";

        case "signup_disabled":
            return "현재 회원가입이 비활성화되어 있어요.";

        case "over_email_send_rate_limit":
        case "over_request_rate_limit":
            return "요청이 너무 많아요. 잠시 후 다시 시도해주세요.";

        default:
            return "인증에 실패했어요. " + error.message;
    }
}


// =========================
// 이메일 회원가입
// =========================

async function signUp(email, password) {

    const { data, error } = await db.auth.signUp({

        email: email,

        password: password
    });

    if (error) {
        throw error;
    }


    // 회원가입 후 바로 로그인된 경우
    if (data.session) {

        updateAuthUI(data.session);

    } else {

        // 비밀번호 입력창 초기화
        passwordInput.value = "";

        showAuthMessage(
            "가입 요청이 완료되었어요. 이메일 인증이 필요한 경우 인증 메일을 확인해주세요.",
            "success"
        );
    }
}


// =========================
// 이메일 로그인
// =========================

async function signIn(email, password) {

    const { data, error } = await db.auth.signInWithPassword({

        email: email,

        password: password
    });

    if (error) {
        throw error;
    }

    // 로그인 후 가계부 화면 표시
    updateAuthUI(data.session);
}


// =========================
// 로그인 및 회원가입 버튼
// =========================

authForm.addEventListener("submit", async function (event) {

    // 페이지 새로고침 방지
    event.preventDefault();

    // 중복 요청 방지
    if (authBusy) {
        return;
    }


    // Supabase 연결 확인
    if (!db) {

        showAuthMessage(
            "Supabase URL과 Publishable Key를 확인해주세요.",
            "error"
        );

        return;
    }


    const email = emailInput.value.trim();
    const password = passwordInput.value;

    // 회원가입 버튼인지 확인
    const isSignup =
        event.submitter?.id === "signup-btn";


    // 빈 입력칸 확인
    if (!email || !password) {

        showAuthMessage(
            "이메일과 비밀번호를 입력해주세요.",
            "error"
        );

        return;
    }


    // 회원가입 비밀번호 검사
    if (isSignup && password.length < 6) {

        showAuthMessage(
            "비밀번호는 6자리 이상 입력해주세요.",
            "error"
        );

        return;
    }


    // 인증 요청 중 버튼 비활성화
    authBusy = true;

    loginBtn.disabled = true;
    signupBtn.disabled = true;

    showAuthMessage("처리 중입니다...");


    try {

        if (isSignup) {

            await signUp(email, password);

        } else {

            await signIn(email, password);
        }

    } catch (error) {

        console.error("인증 오류:", error);

        showAuthMessage(
            getAuthErrorMessage(error),
            "error"
        );

    } finally {

        authBusy = false;

        loginBtn.disabled = false;
        signupBtn.disabled = false;
    }
});


// =========================
// 로그아웃 기능
// =========================

logoutBtn.addEventListener("click", async function () {

    if (!db || logoutBtn.disabled || authBusy) {
        return;
    }


    // 데이터 처리 중에는 로그아웃 방지
    if (dataBusy || isSaving) {

        alert("데이터 처리가 완료된 후 로그아웃해주세요.");

        return;
    }


    // 로그아웃 확인
    if (!confirm("로그아웃하시겠어요?")) {
        return;
    }


    logoutBtn.disabled = true;


    try {

        const { error } = await db.auth.signOut({

            scope: "local"
        });

        if (error) {
            throw error;
        }


        // 이전 계정 데이터 및 화면 초기화
        updateAuthUI(null);

        showAuthMessage(
            "로그아웃되었습니다.",
            "success"
        );

    } catch (error) {

        console.error("로그아웃 오류:", error);

        alert(
            "로그아웃에 실패했어요.\n" +
            error.message
        );

    } finally {

        logoutBtn.disabled = false;
    }
});


// =========================
// Supabase 초기 연결
// =========================

function initializeAuth() {

    try {

        // URL과 Key 입력 여부 확인
        if (
            !SUPABASE_URL ||
            !SUPABASE_KEY ||
            SUPABASE_URL === "YOUR_SUPABASE_URL" ||
            SUPABASE_KEY === "YOUR_SUPABASE_KEY"
        ) {

            throw new Error(
                "Supabase 연결 정보가 입력되지 않았습니다."
            );
        }


        // Supabase 연결 변수는 소문자 db 사용
        db = window.supabase.createClient(

            SUPABASE_URL,

            SUPABASE_KEY,

            {
                auth: {

                    // 새로고침 후에도 로그인 유지
                    persistSession: true,

                    // 인증 토큰 자동 갱신
                    autoRefreshToken: true,

                    // 이메일 인증 세션 확인
                    detectSessionInUrl: true
                }
            }
        );


        // 로그인 상태 변경 감지
        db.auth.onAuthStateChange(function (event, session) {

            updateAuthUI(session);
        });


    } catch (error) {

        console.error("Supabase 연결 오류:", error);

        db = null;

        updateAuthUI(null);

        showAuthMessage(
            "Supabase URL과 Publishable Key 또는 인터넷 연결을 확인해주세요.",
            "error"
        );
    }
}


// =========================
// 홈페이지 최초 실행
// =========================

// 가계부 화면 초기화
renderTransactions();

// Supabase 연결 및 로그인 상태 확인
initializeAuth();