let tg = window.Telegram?.WebApp

tg?.ready()
tg?.expand()

let balance = document.querySelector("#balance")
let income = document.querySelector("#income")
let expense = document.querySelector("#expense")
let history = document.querySelector("#history")

let addIncome = document.querySelector("#addIncome")
let addExpense = document.querySelector("#addExpense")

let transactions = JSON.parse(localStorage.getItem("transactions")) || []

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
        date.textContent = new Date(item.date).toLocaleDateString()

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

    income.textContent = totalIncome.toLocaleString() + " so'm"
    expense.textContent = totalExpense.toLocaleString() + " so'm"

    balance.textContent =
        (totalIncome - totalExpense).toLocaleString() + " so'm"

    localStorage.setItem("transactions", JSON.stringify(transactions))

    analytics()
    renderLimit()
    searchInput.dispatchEvent(new Event("input"))
}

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
    "Biznes",
    "Boshqa"
]

let expenseCategories = [
    "Ovqat",
    "Transport",
    "Kiyim",
    "O'yin",
    "Internet",
    "Ta'lim",
    "Boshqa"
]

function openModal(type) {
    editIndex = -1

    selectedType = type

    modal.classList.add("active")

    amount.value = ""
    description.value = ""
    category.innerHTML = ""

    let categories = []

    if (type === "income") {
        modalTitle.textContent = "Kirim qo'shish"
        categories = incomeCategories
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
    modal.classList.remove("active")
})

saveBtn.addEventListener("click", function () {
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

    if (editIndex === -1) {
        transactions.push(transaction)
    } else {
        transaction.date = transactions[editIndex].date
        transactions[editIndex] = transaction
    }

    editIndex = -1

    render()

    modal.classList.remove("active")
})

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
    let categories = {}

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

    periodIncome.textContent = totalIncome.toLocaleString() + " so'm"
    periodExpense.textContent = totalExpense.toLocaleString() + " so'm"

    let percent = 0

    if (totalIncome > 0) {
        percent = (totalIncome - totalExpense) / totalIncome * 100
    }

    savingPercent.textContent = percent.toFixed(1) + "%"

    categoryList.innerHTML = ""

    for (let name in categories) {
        let item = document.createElement("div")

        item.classList.add("category-item")

        item.textContent = `${name}: ${categories[name].toLocaleString()} so'm`

        categoryList.appendChild(item)
    }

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

function deleteTransaction(index) {
    if (confirm("Bu operatsiyani o'chirmoqchimisiz?")) {
        transactions.splice(index, 1)
        render()
    }
}

function editTransaction(index) {
    let item = transactions[index]

    openModal(item.type)

    editIndex = index

    modalTitle.textContent = "Operatsiyani tahrirlash"

    amount.value = item.amount
    category.value = item.category || "Boshqa"
    description.value = item.name
}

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

let addGoal = document.querySelector("#addGoal")
let goalsList = document.querySelector("#goalsList")

let goals = JSON.parse(localStorage.getItem("goals")) || []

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

        save.addEventListener("click", function () {
            let money = Number(input.value)

            if (!Number.isFinite(money) || money <= 0) return

            goals[index].saved += money

            renderGoals()
        })

        remove.addEventListener("click", function () {
            if (confirm("Maqsadni o'chirmoqchimisiz?")) {
                goals.splice(index, 1)

                renderGoals()
            }
        })

        goalsList.appendChild(card)
    })

    localStorage.setItem("goals", JSON.stringify(goals))
}

addGoal.addEventListener("click", function () {
    let name = prompt("Maqsadingiz nomi?")

    if (!name || !name.trim()) return

    let target = Number(prompt("Qancha pul yig'moqchisiz?"))

    if (!Number.isFinite(target) || target <= 0) return

    goals.push({
        name: name.trim(),
        target: target,
        saved: 0
    })

    renderGoals()
})

renderGoals()

let limitInfo = document.querySelector("#limitInfo")
let limitBar = document.querySelector("#limitBar")
let limitPercent = document.querySelector("#limitPercent")
let limitRemaining = document.querySelector("#limitRemaining")
let limitWarning = document.querySelector("#limitWarning")
let limitInput = document.querySelector("#limitInput")
let saveLimit = document.querySelector("#saveLimit")

let monthlyLimit = Number(localStorage.getItem("monthlyLimit")) || 0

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
        return
    }

    let percent = monthlyExpense / monthlyLimit * 100

    limitInfo.textContent =
        monthlyExpense.toLocaleString() + " / " +
        monthlyLimit.toLocaleString() + " so'm"

    limitPercent.textContent = percent.toFixed(1) + "%"

    limitBar.style.width = Math.min(percent, 100) + "%"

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

saveLimit.addEventListener("click", function () {
    let money = Number(limitInput.value)

    if (!Number.isFinite(money) || money <= 0) {
        return
    }

    monthlyLimit = money

    localStorage.setItem("monthlyLimit", monthlyLimit)

    limitInput.value = ""

    renderLimit()
})

renderLimit()

if (tg) {
    tg.ready()
    tg.expand()

    let user = tg.initDataUnsafe?.user

    if (user) {
        document.querySelector("#userName").textContent =
            user.first_name

        if (user.photo_url) {
            let avatar = document.querySelector("#avatar")
            let img = document.createElement("img")

            img.src = user.photo_url
            avatar.textContent = ""
            avatar.appendChild(img)
        }
    }
}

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

let exportExcel = document.querySelector("#exportExcel")

exportExcel.addEventListener("click", function () {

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

let themeBtn = document.querySelector("#themeBtn")

let theme = localStorage.getItem("theme") || "dark"

function renderTheme() {

    if (theme === "light") {
        document.body.classList.add("light")

        themeBtn.textContent = "🌙 Tungi rejim"

    } else {
        document.body.classList.remove("light")

        themeBtn.textContent = "☀️ Kunduzgi rejim"
    }

    localStorage.setItem("theme", theme)
}

themeBtn.addEventListener("click", function () {

    if (theme === "dark") {
        theme = "light"
    } else {
        theme = "dark"
    }

    renderTheme()
    analytics()
})

renderTheme()

render()