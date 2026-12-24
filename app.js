let tg = window.Telegram?.WebApp

tg?.ready()
tg?.expand()

const API_URL = "https://mymoneyanalis.onrender.com/api"

const cloudMode = Boolean(tg?.initData) ||
    Boolean(tg?.platform && tg.platform !== "unknown")

let cloudReady = false
let cloudBusy = false

function readLocal(key, fallback) {
    try {
        const value = localStorage.getItem(key)
        return value === null ? fallback : JSON.parse(value)
    } catch {
        return fallback
    }
}

function saveLocal(key, value) {
    if (!cloudMode) {
        try {
            localStorage.setItem(key, JSON.stringify(value))
        } catch (error) {
            console.warn("Qurilmaga saqlash imkoni bo'lmadi.")
        }
    }
}

function readLocalTheme() {
    try {
        return localStorage.getItem("theme") === "light"
            ? "light"
            : "dark"
    } catch {
        return "dark"
    }
}

async function apiFetch(path, method = "GET", body) {
    if (!tg?.initData) {
        throw new Error("Telegramdagi bot orqali ilovani qayta oching.")
    }

    const controller = new AbortController()
    const timeout = setTimeout(() => controller.abort(), 90000)

    try {
        const response = await fetch(API_URL + path, {
            method,
            headers: {
                "x-telegram-init-data": tg.initData,
                ...(body !== undefined
                    ? { "Content-Type": "application/json" }
                    : {})
            },
            body: body !== undefined
                ? JSON.stringify(body)
                : undefined,
            signal: controller.signal,
            cache: "no-store"
        })

        if (response.status === 401) {
            throw new Error(
                "Telegram orqali tasdiqlash amalga oshmadi. Ilovani yopib, qayta oching."
            )
        }

        if (!response.ok) {
            throw new Error(
                "Server so'rovni bajara olmadi (HTTP " +
                response.status + ")."
            )
        }

        return await response.json()

    } catch (error) {
        if (
            error.name === "AbortError" ||
            error instanceof TypeError
        ) {
            throw new Error(
                "Serverga ulanib bo'lmadi. Internetni tekshiring va qayta yuklang."
            )
        }

        throw error

    } finally {
        clearTimeout(timeout)
    }
}

const syncNotice = document.createElement("div")

syncNotice.setAttribute("role", "status")

syncNotice.style.cssText =
    "margin:0 0 16px;padding:12px;border:1px solid #64748b;border-radius:12px;font-size:13px;line-height:1.5;"

const syncText = document.createElement("div")
const retryButton = document.createElement("button")

retryButton.textContent = "Qayta yuklash"

retryButton.style.cssText =
    "width:100%;margin-top:10px;background:#374151;display:none;"

syncNotice.append(syncText, retryButton)

document.querySelector(".header").after(syncNotice)

function setNotice(text, canRetry = false) {
    syncNotice.style.display = "block"
    syncText.textContent = text

    retryButton.style.display =
        canRetry ? "block" : "none"
}

function refreshControls() {
    const disabled =
        cloudMode && (!cloudReady || cloudBusy)

    document.querySelectorAll(
        "#addIncome, #addExpense, #saveBtn, #saveLimit, #addGoal, #themeBtn, " +
        "#exportExcel, #history .actions button, #goalsList button, " +
        "#addIncomeCategory, #editIncomeCategory, #deleteIncomeCategory"
    ).forEach(button => {
        button.disabled = disabled
        button.style.opacity = disabled ? "0.55" : ""
    })

    retryButton.disabled = cloudBusy
}

function legacyDataExists() {
    if (readLocal("legacyMigrationDone", false)) {
        return false
    }

    return (readLocal("transactions", []) || []).length > 0 ||
        (readLocal("goals", []) || []).length > 0 ||
        Number(readLocal("monthlyLimit", 0)) > 0
}

function readyNotice() {
    syncNotice.style.display = "none"
}

async function loadCloudData() {
    if (cloudBusy) return

    cloudReady = false
    cloudBusy = true

    refreshControls()

    setNotice(
        "Serverga ulanmoqda. Birinchi yuklanish biroz vaqt olishi mumkin..."
    )

    try {
        const [
            profile,
            remoteTransactions,
            remoteGoals,
            limit
        ] = await Promise.all([
            apiFetch("/profile"),
            apiFetch("/transactions"),
            apiFetch("/goals"),
            apiFetch("/limits")
        ])

        if (
            !profile ||
            !Array.isArray(remoteTransactions) ||
            !Array.isArray(remoteGoals) ||
            !Number.isFinite(limit?.monthlyLimit)
        ) {
            throw new Error("Serverdan kutilmagan ma'lumot keldi.")
        }

        transactions = remoteTransactions

        customIncomeCategories =
            Array.isArray(profile.incomeCategories)
                ? profile.incomeCategories
                : []

        personalIncomeCategories =
            Array.isArray(profile.incomeCategoryList)
                ? profile.incomeCategoryList
                : null

        personalExpenseCategories =
            Array.isArray(profile.expenseCategoryList)
                ? profile.expenseCategoryList
                : null

        goals = remoteGoals
        monthlyLimit = limit.monthlyLimit

        theme = profile.theme === "light"
            ? "light"
            : "dark"

        editIndex = -1

        modal.classList.remove("active")

        showProfile(profile)
        renderTheme()
        renderGoals()
        render()

        cloudReady = true

        readyNotice()

    } catch (error) {
        setNotice(
            error.message +
            " Server ma'lumotlari tasdiqlanmadi.",
            true
        )

    } finally {
        cloudBusy = false
        refreshControls()
    }
}

async function cloudMutation(action) {
    if (!cloudReady || cloudBusy) return false

    cloudBusy = true

    refreshControls()

    setNotice("Serverga saqlanmoqda...")

    try {
        await action()

        readyNotice()

        return true

    } catch (error) {
        cloudReady = false

        setNotice(
            error.message +
            " Natijani tekshirish uchun qayta yuklang. Saqlashni takrorlamang.",
            true
        )

        return false

    } finally {
        cloudBusy = false
        refreshControls()
    }
}

retryButton.addEventListener("click", loadCloudData)


// ASOSIY BO'LIM

let balance = document.querySelector("#balance")
let income = document.querySelector("#income")
let expense = document.querySelector("#expense")
let history = document.querySelector("#history")

let addIncome = document.querySelector("#addIncome")
let addExpense = document.querySelector("#addExpense")

let transactions = cloudMode
    ? []
    : (readLocal("transactions", []) || [])

function render() {
    let totalIncome = 0
    let totalExpense = 0

    history.innerHTML = ""

    transactions.forEach(function (item, index) {

        if (item.type === "income") {
            totalIncome += item.amount
        } else {
            totalExpense += item.amount
        }

        let li = document.createElement("li")

        let info = document.createElement("div")

        info.classList.add("transaction-info")

        let name = document.createElement("h4")

        name.textContent = item.name

        let money = document.createElement("p")

        money.textContent =
            (item.type === "income" ? "+" : "-") +
            item.amount.toLocaleString() + " so'm"

        money.style.color = item.type === "income"
            ? "#4ade80"
            : "#f87171"

        let date = document.createElement("small")

        date.textContent =
            new Date(item.date).toLocaleDateString()

        info.append(name, money, date)

        let actions = document.createElement("div")

        actions.classList.add("actions")

        let editBtn = document.createElement("button")

        editBtn.textContent = "✏️"

        let deleteBtn = document.createElement("button")

        deleteBtn.textContent = "🗑️"

        editBtn.addEventListener("click", function () {
            editTransaction(index)
        })

        deleteBtn.addEventListener("click", function () {
            deleteTransaction(index)
        })

        actions.append(editBtn, deleteBtn)

        li.append(info, actions)

        history.appendChild(li)
    })

    income.textContent =
        totalIncome.toLocaleString() + " so'm"

    expense.textContent =
        totalExpense.toLocaleString() + " so'm"

    balance.textContent =
        (totalIncome - totalExpense).toLocaleString() + " so'm"

    saveLocal("transactions", transactions)

    analytics()
    renderLimit()

    searchInput.dispatchEvent(new Event("input"))

    refreshControls()
}


// MODAL OYNA

let modal = document.querySelector("#modal")
let modalTitle = document.querySelector("#modalTitle")
let amount = document.querySelector("#amount")
let category = document.querySelector("#category")
let description = document.querySelector("#description")
let saveBtn = document.querySelector("#saveBtn")
let closeBtn = document.querySelector("#closeBtn")

let selectedType = ""
let editIndex = -1

let incomeCategories = [
    "Oylik",
    "Sovg'a",
    "Boshqa"
]


// KATEGORIYALARNI BOSHQARISH

let customIncomeCategories = cloudMode
    ? []
    : readLocal("customIncomeCategories", [])

let personalIncomeCategories = cloudMode
    ? null
    : readLocal("incomeCategoryList", null)

let personalExpenseCategories = cloudMode
    ? null
    : readLocal("expenseCategoryList", null)

let expenseCategories = [
    "Ovqat",
    "Transport",
    "Kiyim",
    "O'yin",
    "Ta'lim",
    "Boshqa"
]

let incomeCategoryBox =
    document.querySelector("#incomeCategoryBox")

let newIncomeCategory =
    document.querySelector("#newIncomeCategory")

let addIncomeCategory =
    document.querySelector("#addIncomeCategory")

let editIncomeCategory =
    document.querySelector("#editIncomeCategory")

let deleteIncomeCategory =
    document.querySelector("#deleteIncomeCategory")

function getCategories(type = selectedType) {

    if (type === "expense") {

        return Array.isArray(personalExpenseCategories)
            ? personalExpenseCategories
            : expenseCategories
    }

    return Array.isArray(personalIncomeCategories)
        ? personalIncomeCategories
        : [...new Set([
            ...incomeCategories,
            ...customIncomeCategories
        ])]
}

function renderCategories(selected) {

    category.innerHTML = ""

    const list = getCategories()

    for (let item of list) {

        const option = document.createElement("option")

        option.textContent = item

        category.appendChild(option)
    }

    category.value = list.includes(selected)
        ? selected
        : list[0]
}

async function saveCategories(list, selected) {

    const isExpense = selectedType === "expense"

    const field = isExpense
        ? "expenseCategoryList"
        : "incomeCategoryList"

    const path = isExpense
        ? "/profile/expense-categories"
        : "/profile/income-categories"

    function updateList(items) {

        if (isExpense) {
            personalExpenseCategories = items
        } else {
            personalIncomeCategories = items
        }
    }

    if (cloudMode) {

        const ok = await cloudMutation(async function () {

            const data = await apiFetch(
                path,
                "PUT",
                { categories: list }
            )

            if (
                !Array.isArray(data[field]) ||
                data[field].length === 0
            ) {
                throw new Error(
                    "Server kategoriya ro'yxatini qaytarmadi."
                )
            }

            updateList(data[field])
        })

        if (!ok) return

    } else {

        updateList(list)

        saveLocal(field, list)
    }

    renderCategories(selected)

    newIncomeCategory.value = ""
}

function canChangeCategories() {

    return ["income", "expense"].includes(selectedType) &&
        (!cloudMode || (cloudReady && !cloudBusy))
}


// KATEGORIYA QO'SHISH

addIncomeCategory.addEventListener("click", async function () {

    if (!canChangeCategories()) return

    const name = newIncomeCategory.value.trim()

    if (!name || name.length > 40) {
        alert("Kategoriya nomini to'g'ri kiriting!")
        return
    }

    const list = getCategories()

    if (list.length >= 100) {
        alert("100 tadan ortiq kategoriya yaratib bo'lmaydi!")
        return
    }

    if (list.some(item =>
        item.toLowerCase() === name.toLowerCase()
    )) {
        alert("Bu kategoriya mavjud!")
        return
    }

    await saveCategories([...list, name], name)
})


// KATEGORIYANI TAHRIRLASH

editIncomeCategory.addEventListener("click", async function () {

    if (!canChangeCategories()) return

    const oldName = category.value

    const newName = newIncomeCategory.value.trim()

    if (!newName || newName.length > 40) {
        alert("Yangi kategoriya nomini yozing!")
        return
    }

    const list = getCategories()

    if (!list.includes(oldName)) {
        alert("Bu kategoriya joriy ro'yxatda mavjud emas!")
        return
    }

    if (list.some(item =>
        item !== oldName &&
        item.toLowerCase() === newName.toLowerCase()
    )) {
        alert("Bunday kategoriya mavjud!")
        return
    }

    await saveCategories(
        list.map(item =>
            item === oldName ? newName : item
        ),
        newName
    )
})


// KATEGORIYANI O'CHIRISH

deleteIncomeCategory.addEventListener("click", async function () {

    if (!canChangeCategories()) return

    const selected = category.value

    const list = getCategories()

    if (!list.includes(selected)) return

    if (list.length <= 1) {
        alert("Kamida bitta kategoriya qolishi kerak!")
        return
    }

    if (!confirm(
        selected + " kategoriyasini o'chirmoqchimisiz?"
    )) return

    const updated = list.filter(item =>
        item !== selected
    )

    await saveCategories(updated, updated[0])
})

function openModal(type) {

    if (cloudMode && (!cloudReady || cloudBusy)) return

    editIndex = -1
    selectedType = type

   categories = getCategories("income")
   categories = getCategories("expense")
    newIncomeCategory.value = ""

    modal.classList.add("active")

    amount.value = ""
    description.value = ""
    category.innerHTML = ""

    let categories = []

    if (type === "income") {

        modalTitle.textContent = "Kirim qo'shish"

        categories = getIncomeCategories()

    } else {

        modalTitle.textContent = "Chiqim qo'shish"

        categories = expenseCategories
    }

    for (let item of categories) {

        let option = document.createElement("option")

        option.textContent = item

        category.appendChild(option)
    }
}

addIncome.addEventListener("click", function () {
    openModal("income")
})

addExpense.addEventListener("click", function () {
    openModal("expense")
})

closeBtn.addEventListener("click", function () {

    if (cloudBusy) return

    modal.classList.remove("active")
})


// KIRIM VA CHIQIMNI SAQLASH

saveBtn.addEventListener("click", async function () {

    let money = Number(amount.value)

    if (!Number.isFinite(money) || money <= 0) {
        alert("Pul miqdorini to'g'ri kiriting!")
        return
    }

    let transaction = {
        type: selectedType,
        amount: money,
        category: category.value,
        name: description.value.trim() || category.value,
        date: new Date().toISOString()
    }

    const index = editIndex

    if (cloudMode) {

        if (money < 1) {
            alert("Pul miqdori kamida 1 so'm bo'lishi kerak.")
            return
        }

        const ok = await cloudMutation(async function () {

            if (index === -1) {

                const saved = await apiFetch(
                    "/transactions",
                    "POST",
                    transaction
                )

                transactions.unshift(saved)

            } else {

                const id = transactions[index]._id

                const updated = await apiFetch(
                    "/transactions/" + encodeURIComponent(id),
                    "PUT",
                    transaction
                )

                transactions[index] = updated
            }

            render()
        })

        if (!ok) return

    } else {

        if (index === -1) {

            transactions.push(transaction)

        } else {

            transaction.date = transactions[index].date

            transactions[index] = transaction
        }

        render()
    }

    editIndex = -1

    modal.classList.remove("active")
})


// MOLIYAVIY ANALIZ

let savingPercent = document.querySelector("#savingPercent")
let categoryList = document.querySelector("#categoryList")
let expenseChart = document.querySelector("#expenseChart")

let chart = null

let filters = document.querySelectorAll(".filter")

let periodIncome = document.querySelector("#periodIncome")
let periodExpense = document.querySelector("#periodExpense")

let selectedPeriod = "all"

for (let button of filters) {

    button.addEventListener("click", function () {

        for (let item of filters) {
            item.classList.remove("active")
        }

        button.classList.add("active")

        selectedPeriod = button.dataset.period

        analytics()
    })
}

function filterTransactions() {

    let now = new Date()

    return transactions.filter(function (item) {

        let date = new Date(item.date)

        if (selectedPeriod === "day") {
            return date.toDateString() === now.toDateString()
        }

        if (selectedPeriod === "week") {

            let week = new Date()

            week.setDate(now.getDate() - 6)

            week.setHours(0, 0, 0, 0)

            return date >= week && date <= now
        }

        if (selectedPeriod === "month") {

            return date.getMonth() === now.getMonth() &&
                date.getFullYear() === now.getFullYear()
        }

        return true
    })
}

function analytics() {

    let totalIncome = 0
    let totalExpense = 0
    let categories = Object.create(null)

    for (let item of filterTransactions()) {

        if (item.type === "income") {

            totalIncome += item.amount

        } else {

            totalExpense += item.amount

            let name = item.category || "Boshqa"

            if (!categories[name]) {
                categories[name] = 0
            }

            categories[name] += item.amount
        }
    }

    periodIncome.textContent =
        totalIncome.toLocaleString() + " so'm"

    periodExpense.textContent =
        totalExpense.toLocaleString() + " so'm"

    let percent = 0

    if (totalIncome > 0) {

        percent =
            (totalIncome - totalExpense) / totalIncome * 100
    }

    savingPercent.textContent =
        percent.toFixed(1) + "%"

    categoryList.innerHTML = ""

    for (let name in categories) {

        let item = document.createElement("div")

        item.classList.add("category-item")

        item.textContent =
            `${name}: ${categories[name].toLocaleString()} so'm`

        categoryList.appendChild(item)
    }

    if (typeof Chart === "undefined") return

    if (chart) {
        chart.destroy()
    }

    chart = new Chart(expenseChart, {

        type: "doughnut",

        data: {

            labels: Object.keys(categories),

            datasets: [{

                data: Object.values(categories),

                backgroundColor: [
                    "#4ade80",
                    "#60a5fa",
                    "#f87171",
                    "#fbbf24",
                    "#a78bfa",
                    "#f472b6",
                    "#94a3b8"
                ],

                borderWidth: 0
            }]
        },

        options: {

            plugins: {

                legend: {

                    labels: {

                        color: document.body.classList.contains("light")
                            ? "#0f172a"
                            : "white"
                    }
                }
            }
        }
    })
}


// OPERATSIYANI O'CHIRISH

async function deleteTransaction(index) {

    if (cloudMode && (!cloudReady || cloudBusy)) return

    if (!confirm("Bu operatsiyani o'chirmoqchimisiz?")) return

    if (cloudMode) {

        await cloudMutation(async function () {

            const id = transactions[index]._id

            await apiFetch(
                "/transactions/" + encodeURIComponent(id),
                "DELETE"
            )

            transactions.splice(index, 1)

            render()
        })

    } else {

        transactions.splice(index, 1)

        render()
    }
}


// OPERATSIYANI TAHRIRLASH

function editTransaction(index) {

    if (cloudMode && (!cloudReady || cloudBusy)) return

    let item = transactions[index]

    openModal(item.type)

    editIndex = index

    modalTitle.textContent = "Operatsiyani tahrirlash"

    amount.value = item.amount

    const oldCategory = item.category || "Boshqa"

    if (![...category.options].some(option =>
        option.value === oldCategory
    )) {

        const option = document.createElement("option")

        option.textContent = oldCategory

        category.appendChild(option)
    }

    category.value = oldCategory

    description.value = item.name
}


// PASTKI NAVIGATSIYA

let navButtons = document.querySelectorAll(".nav-btn")

let pages = document.querySelectorAll(".page")

for (let button of navButtons) {

    button.addEventListener("click", function () {

        for (let item of navButtons) {
            item.classList.remove("active")
        }

        for (let page of pages) {
            page.classList.remove("active")
        }

        button.classList.add("active")

        let pageId = button.dataset.page

        document.getElementById(pageId).classList.add("active")

        window.scrollTo(0, 0)

        if (pageId === "analyticsPage") {
            analytics()
        }
    })
}


// JAMG'ARMA VA MAQSADLAR

let addGoal = document.querySelector("#addGoal")

let goalsList = document.querySelector("#goalsList")

let goals = cloudMode
    ? []
    : (readLocal("goals", []) || [])

function renderGoals() {

    goalsList.innerHTML = ""

    goals.forEach(function (goal, index) {

        let percent = goal.saved / goal.target * 100

        let card = document.createElement("div")

        card.classList.add("goal-card")

        card.innerHTML = `
            <h3></h3>

            <p>Yig'ilgan: ${goal.saved.toLocaleString()} so'm</p>

            <p>Maqsad: ${goal.target.toLocaleString()} so'm</p>

            <div class="goal-progress">
                <div class="goal-progress-bar"
                    style="width: ${Math.min(percent, 100)}%">
                </div>
            </div>

            <h4>${percent.toFixed(1)}%</h4>

            <p>Qoldi: ${Math.max(0, goal.target - goal.saved).toLocaleString()} so'm</p>

            <input type="number" placeholder="Pul miqdori">

            <button class="save-goal">+ Pul qo'shish</button>

            <button class="delete-goal">O'chirish</button>
        `

        card.querySelector("h3").textContent = goal.name

        let input = card.querySelector("input")

        let save = card.querySelector(".save-goal")

        let remove = card.querySelector(".delete-goal")

        save.addEventListener("click", async function () {

            let money = Number(input.value)

            if (!Number.isFinite(money) || money <= 0) return

            if (cloudMode) {

                await cloudMutation(async function () {

                    const updated = await apiFetch(
                        "/goals/" + encodeURIComponent(goal._id),
                        "PATCH",
                        { amount: money }
                    )

                    goals[index] = updated

                    renderGoals()
                })

            } else {

                goals[index].saved += money

                renderGoals()
            }
        })

        remove.addEventListener("click", async function () {

            if (cloudMode && (!cloudReady || cloudBusy)) return

            if (!confirm("Maqsadni o'chirmoqchimisiz?")) return

            if (cloudMode) {

                await cloudMutation(async function () {

                    await apiFetch(
                        "/goals/" + encodeURIComponent(goal._id),
                        "DELETE"
                    )

                    goals.splice(index, 1)

                    renderGoals()
                })

            } else {

                goals.splice(index, 1)

                renderGoals()
            }
        })

        goalsList.appendChild(card)
    })

    saveLocal("goals", goals)

    refreshControls()
}

addGoal.addEventListener("click", async function () {

    if (cloudMode && (!cloudReady || cloudBusy)) return

    let name = prompt("Maqsadingiz nomi?")

    if (!name || !name.trim()) return

    let target = Number(
        prompt("Qancha pul yig'moqchisiz?")
    )

    if (!Number.isFinite(target) || target < 1) return

    if (cloudMode) {

        await cloudMutation(async function () {

            const goal = await apiFetch(
                "/goals",
                "POST",
                {
                    name: name.trim(),
                    target
                }
            )

            goals.push(goal)

            renderGoals()
        })

    } else {

        goals.push({
            name: name.trim(),
            target,
            saved: 0
        })

        renderGoals()
    }
})


// OYLIK XARAJAT LIMITI

let limitInfo = document.querySelector("#limitInfo")
let limitBar = document.querySelector("#limitBar")
let limitPercent = document.querySelector("#limitPercent")
let limitRemaining = document.querySelector("#limitRemaining")
let limitWarning = document.querySelector("#limitWarning")
let limitInput = document.querySelector("#limitInput")
let saveLimit = document.querySelector("#saveLimit")

let monthlyLimit = cloudMode
    ? 0
    : (Number(readLocal("monthlyLimit", 0)) || 0)

function renderLimit() {

    let now = new Date()

    let monthlyExpense = 0

    for (let item of transactions) {

        let date = new Date(item.date)

        if (
            item.type === "expense" &&
            date.getMonth() === now.getMonth() &&
            date.getFullYear() === now.getFullYear()
        ) {
            monthlyExpense += item.amount
        }
    }

    if (monthlyLimit <= 0) {

        limitInfo.textContent = "Limit belgilanmagan"

        limitPercent.textContent = "0%"

        limitBar.style.width = "0%"

        limitRemaining.textContent = ""

        limitWarning.textContent = ""

        return
    }

    let percent = monthlyExpense / monthlyLimit * 100

    limitInfo.textContent =
        monthlyExpense.toLocaleString() + " / " +
        monthlyLimit.toLocaleString() + " so'm"

    limitPercent.textContent =
        percent.toFixed(1) + "%"

    limitBar.style.width =
        Math.min(percent, 100) + "%"

    let remaining = monthlyLimit - monthlyExpense

    limitRemaining.textContent =
        "Qolgan limit: " +
        Math.max(0, remaining).toLocaleString() + " so'm"

    if (percent >= 100) {

        limitBar.style.background = "#f87171"

        limitWarning.style.color = "#f87171"

        limitWarning.textContent =
            "🚨 Oylik limitga yetdingiz!"

    } else if (percent >= 80) {

        limitBar.style.background = "#fbbf24"

        limitWarning.style.color = "#fbbf24"

        limitWarning.textContent =
            "⚠️ Limit tugashiga oz qoldi!"

    } else {

        limitBar.style.background = "#4ade80"

        limitWarning.style.color = "#4ade80"

        limitWarning.textContent =
            "✓ Xarajatlar limit doirasida"
    }
}

saveLimit.addEventListener("click", async function () {

    if (!limitInput.value.trim()) return

    let money = Number(limitInput.value)

    if (!Number.isFinite(money) || money < 0) return

    if (cloudMode) {

        const ok = await cloudMutation(async function () {

            const updated = await apiFetch(
                "/limits",
                "PUT",
                {
                    monthlyLimit: money
                }
            )

            monthlyLimit = updated.monthlyLimit

            renderLimit()
        })

        if (!ok) return

    } else {

        monthlyLimit = money

        saveLocal("monthlyLimit", monthlyLimit)

        renderLimit()
    }

    limitInput.value = ""
})


// TELEGRAM PROFILI

function showProfile(profile) {

    document.querySelector("#userName").textContent =
        profile.firstName || "MyMoneyAnalis"

    const avatar = document.querySelector("#avatar")

    avatar.textContent = "👤"

    if (
        typeof profile.photoUrl === "string" &&
        profile.photoUrl.startsWith("https://")
    ) {

        const img = document.createElement("img")

        img.alt = "Profil rasmi"

        img.referrerPolicy = "no-referrer"

        img.addEventListener("error", () => {
            avatar.textContent = "👤"
        })

        img.src = profile.photoUrl

        avatar.textContent = ""

        avatar.appendChild(img)
    }
}


// QIDIRUV

let searchInput = document.querySelector("#searchInput")

searchInput.addEventListener("input", function () {

    let search = searchInput.value.toLowerCase().trim()

    let items = history.querySelectorAll("li")

    items.forEach(function (item, index) {

        let transaction = transactions[index]

        let text = (
            transaction.name + " " +
            transaction.category + " " +
            transaction.amount
        ).toLowerCase()

        if (text.includes(search)) {

            item.style.display = "flex"

        } else {

            item.style.display = "none"
        }
    })
})


// EXCEL HISOBOT

let exportExcel = document.querySelector("#exportExcel")

exportExcel.addEventListener("click", function () {

    if (cloudMode && (!cloudReady || cloudBusy)) return

    if (typeof XLSX === "undefined") {

        alert("Excel kutubxonasi yuklanmadi. Internetni tekshiring.")

        return
    }

    if (transactions.length === 0) {

        alert("Operatsiyalar mavjud emas!")

        return
    }

    let data = transactions.map(function (item) {

        return {

            "Nomi": item.name,

            "Turi": item.type === "income"
                ? "Kirim"
                : "Chiqim",

            "Kategoriya": item.category,

            "Miqdori (so'm)": item.amount,

            "Sana": new Date(item.date).toLocaleDateString()
        }
    })

    let worksheet = XLSX.utils.json_to_sheet(data)

    let workbook = XLSX.utils.book_new()

    worksheet["!cols"] = [
        { wch: 25 },
        { wch: 12 },
        { wch: 20 },
        { wch: 20 },
        { wch: 15 }
    ]

    XLSX.utils.book_append_sheet(
        workbook,
        worksheet,
        "Operatsiyalar"
    )

    XLSX.writeFile(workbook, "MyMoneyAnalis.xlsx")
})


// LIGHT VA DARK MODE

let themeBtn = document.querySelector("#themeBtn")

let theme = cloudMode
    ? "dark"
    : readLocalTheme()

function renderTheme() {

    if (theme === "light") {

        document.body.classList.add("light")

        themeBtn.textContent = "🌙 Tungi rejim"

    } else {

        document.body.classList.remove("light")

        themeBtn.textContent = "☀️ Kunduzgi rejim"
    }

    if (!cloudMode) {

        try {

            localStorage.setItem("theme", theme)

        } catch {

            console.warn(
                "Dizayn rejimini qurilmaga saqlab bo'lmadi."
            )
        }
    }
}

themeBtn.addEventListener("click", async function () {

    const newTheme = theme === "dark"
        ? "light"
        : "dark"

    if (cloudMode) {

        await cloudMutation(async function () {

            const updated = await apiFetch(
                "/profile/theme",
                "PATCH",
                {
                    theme: newTheme
                }
            )

            theme = updated.theme

            renderTheme()

            analytics()
        })

    } else {

        theme = newTheme

        renderTheme()

        analytics()
    }
})


// ILOVANI ISHGA TUSHIRISH

if (cloudMode) {

    loadCloudData()

} else {

    setNotice(
        "Brauzer rejimi: ma'lumotlar faqat shu qurilmada saqlanadi. Server hisobingiz uchun Telegram botdan oching."
    )

    renderTheme()

    renderGoals()

    render()
}


// ESKI MA'LUMOTLARNI KO'CHIRISH

const migrateBtn = document.createElement("button")

migrateBtn.textContent =
    "☁️ Eski ma'lumotlarni ko'chirish"

migrateBtn.style.cssText =
    "width:100%;background:#16a34a;margin-top:15px;"

document.querySelector("#profilePage").appendChild(migrateBtn)

migrateBtn.style.display =
    cloudMode && legacyDataExists() ? "block" : "none"

migrateBtn.addEventListener("click", async function () {

    if (!cloudReady || cloudBusy) {

        alert("Serverga ulanishni kuting!")

        return
    }

    let oldTransactions = readLocal("transactions", [])

    let oldGoals = readLocal("goals", [])

    let oldLimit = Number(readLocal("monthlyLimit", 0))

    let username = document.querySelector("#userName").textContent

    if (!confirm(
        "Bu qurilmadagi eski ma'lumotlar sizniki ekanini tasdiqlang. " +
        username + " hisobiga " +
        oldTransactions.length + " ta operatsiya va " +
        oldGoals.length + " ta maqsad ko'chirilsinmi?"
    )) return

    migrateBtn.disabled = true

    const ok = await cloudMutation(async function () {

        await apiFetch("/migrate", "POST", {
            transactions: oldTransactions,
            goals: oldGoals,
            monthlyLimit: oldLimit
        })

        try {

            localStorage.setItem("legacyMigrationDone", "true")

        } catch {

            // Eski ma'lumotlar o'chirilmaydi
        }

        migrateBtn.style.display = "none"
    })

    migrateBtn.disabled = false

    if (ok) {
        await loadCloudData()
    }
})