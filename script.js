

// 쏠쏠(SSOLSSOL) 가계부 웹앱

// =========================
// HTML 요소 가져오기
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

    // 커서 앞의 숫자 개수 확인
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
// 목록 하단 영역 생성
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


// 내역 건수 및 전체 삭제 버튼 배치
listFooter.append(recordCount, deleteAllBtn);

listSection.appendChild(listFooter);


// =========================
// localStorage 저장 및 불러오기
// =========================

const STORAGE_KEY = "ssolssol.transactions.v1";

let storageReadable = true;


// 저장된 내역 불러오기
function loadTransactions() {

    try {

        const saved = localStorage.getItem(STORAGE_KEY);

        if (saved === null) {
            return [];
        }

        const data = JSON.parse(saved);

        // 저장된 데이터가 올바른지 확인
        if (!Array.isArray(data) || !data.every(item =>
            item &&
            ["income", "expense"].includes(item.type) &&
            categories[item.type].includes(item.category) &&
            typeof item.date === "string" &&
            /^\d{4,}-\d{2}-\d{2}$/.test(item.date) &&
            typeof item.description === "string" &&
            item.description.trim() !== "" &&
            Number.isSafeInteger(item.amount) &&
            item.amount > 0
        )) {
            throw new Error("저장 데이터 형식 오류");
        }

        return data;

    } catch (error) {

        storageReadable = false;

        alert(
            "저장된 내역을 불러올 수 없어요. " +
            "기존 저장 데이터를 보호하기 위해 " +
            "이번 실행에서는 자동 저장하지 않아요."
        );

        return [];
    }
}


// 거래 내역 배열
let transactions = loadTransactions();


// 거래 내역 저장
function saveTransactions() {

    if (!storageReadable) {
        return;
    }

    try {

        localStorage.setItem(
            STORAGE_KEY,
            JSON.stringify(transactions)
        );

    } catch (error) {

        alert(
            "내역을 저장하지 못했어요. " +
            "새로고침하면 변경사항이 사라질 수 있어요."
        );
    }
}


// =========================
// 금액 표시 함수
// =========================

function formatMoney(amount) {

    return amount.toLocaleString("ko-KR") + "원";
}


// =========================
// 전체 내역 화면 표시
// =========================

function renderTransactions() {

    // 기존 화면 목록 비우기
    transactionList.replaceChildren();

    // 최근 날짜순 정렬
    const sorted = [...transactions].sort((a, b) =>
        b.date.localeCompare(a.date)
    );


    // 내역이 없을 때
    if (sorted.length === 0) {

        const row = transactionList.insertRow();

        row.id = "empty-message";

        const cell = row.insertCell();

        cell.colSpan = 6;

        const icon = document.createElement("div");

        icon.className = "empty-icon";
        icon.textContent = "🐾";

        cell.append(icon, "아직 내역이 없어요");
    }


    // 저장된 내역을 표에 표시
    sorted.forEach(item => {

        const row = transactionList.insertRow();

        // 날짜
        row.insertCell().textContent = item.date;

        // 구분
        const typeCell = row.insertCell();

        typeCell.textContent =
            item.type === "income" ? "수입" : "지출";

        typeCell.classList.add(item.type);

        // 카테고리
        row.insertCell().textContent =
            categoryEmojis[item.category] +
            " " + item.category;

        // 내용
        row.insertCell().textContent = item.description;

        // 금액
        const amountCell = row.insertCell();

        amountCell.textContent = formatMoney(item.amount);

        amountCell.classList.add(
            item.type,
            "amount-cell"
        );


        // =========================
        // 개별 삭제 버튼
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


        // 개별 삭제 이벤트
        deleteBtn.addEventListener("click", function () {

            if (!confirm("이 내역을 삭제할까요?")) {
                return;
            }

            // 선택한 내역만 삭제
            transactions = transactions.filter(
                record => record !== item
            );

            // 삭제된 상태 저장
            saveTransactions();

            // 화면 다시 표시
            renderTransactions();
        });

        row.insertCell().appendChild(deleteBtn);
    });


    // 합계 및 내역 건수 갱신
    updateSummary();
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

    totalIncome.textContent = formatMoney(income);

    totalExpense.textContent = formatMoney(expense);

    totalBalance.textContent = formatMoney(balance);


    // 잔액이 마이너스일 경우 빨간색
    totalBalance.classList.toggle(
        "negative",
        balance < 0n
    );


    // 잔액 부족 경고 표시
    warningMessage.hidden = balance >= 0n;


    // =========================
    // 전체 내역 건수 표시
    // =========================

    recordCount.textContent =
        `내역 ${transactions.length}건 - ` +
        `수입 ${incomeCount}건, ` +
        `지출 ${expenseCount}건`;


    // 내역이 없으면 전체 삭제 버튼 비활성화
    deleteAllBtn.disabled = transactions.length === 0;

    deleteAllBtn.style.opacity =
        deleteAllBtn.disabled ? "0.5" : "1";

    deleteAllBtn.style.cursor =
        deleteAllBtn.disabled ? "not-allowed" : "pointer";
}


// =========================
// 내역 추가 함수
// =========================

function addTransaction() {

    // 입력값 가져오기
    const date = dateInput.value;
    const type = typeInput.value;
    const category = categoryInput.value;

    const description = descriptionInput.value.trim();

    // 금액 쉼표 제거
    const rawAmount = amountInput.value
        .replace(/,/g, "")
        .trim();

    const amount = Number(rawAmount);


    // 빈 입력칸 검사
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


    // 새로운 거래 내역 배열에 추가
    transactions.unshift({
        date,
        type,
        category,
        description,
        amount
    });


    // 새로운 내역 자동 저장
    saveTransactions();


    // 화면 다시 표시
    renderTransactions();


    // 내용과 금액 입력칸 초기화
    descriptionInput.value = "";
    amountInput.value = "";


    // 내용 입력칸으로 커서 이동
    descriptionInput.focus();
}


// 추가 버튼 클릭
addBtn.addEventListener("click", addTransaction);


// =========================
// 전체 삭제 기능
// =========================

deleteAllBtn.addEventListener("click", function () {

    // 내역이 없으면 실행하지 않음
    if (transactions.length === 0) {
        return;
    }


    // 전체 삭제 확인
    if (!confirm(
        "모든 내역을 삭제할까요? " +
        "삭제한 내역은 복구할 수 없어요."
    )) {
        return;
    }


    // 모든 거래 내역 삭제
    transactions = [];


    // 삭제된 상태 저장
    saveTransactions();


    // 목록 및 합계 초기화
    renderTransactions();
});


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

        addBtn.click();
    }
});


// =========================
// 홈페이지 실행 시 내역 복원
// =========================

renderTransactions();
