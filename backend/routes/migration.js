const express = require("express")
const mongoose = require("mongoose")
const crypto = require("crypto")

const Transaction = require("../models/transaction")
const Goal = require("../models/goal")
const Limit = require("../models/limit")
const auth = require("../middleware/auth")

const router = express.Router()

const Migration = mongoose.model(
    "Migration",
    new mongoose.Schema({
        _id: String,
        fingerprint: String
    }, { timestamps: true })
)

router.use(auth)

router.post("/", async function (req, res) {

    const { transactions, goals, monthlyLimit } = req.body || {}

    if (
        !Array.isArray(transactions) ||
        !Array.isArray(goals) ||
        transactions.length > 500 ||
        goals.length > 100 ||
        !Number.isFinite(monthlyLimit) ||
        monthlyLimit < 0
    ) {
        return res.status(400).json({
            message: "Ma'lumotlar noto'g'ri yoki juda ko'p"
        })
    }

    const telegramId = req.telegramId

    let transactionData = []
    let goalData = []

    for (let item of transactions) {

        if (
            !item ||
            !["income", "expense"].includes(item.type) ||
            !Number.isFinite(item.amount) ||
            item.amount < 1 ||
            typeof item.name !== "string" ||
            !item.date ||
            !Number.isFinite(new Date(item.date).getTime())
        ) {
            return res.status(400).json({
                message: "Eski operatsiyalarda xatolik bor"
            })
        }

        transactionData.push({
            telegramId,
            type: item.type,
            amount: item.amount,
            name: item.name,
            category: typeof item.category === "string"
                ? item.category
                : "Boshqa",
            date: new Date(item.date)
        })
    }

    for (let goal of goals) {

        if (
            !goal ||
            typeof goal.name !== "string" ||
            !goal.name.trim() ||
            !Number.isFinite(goal.target) ||
            goal.target < 1 ||
            !Number.isFinite(goal.saved) ||
            goal.saved < 0
        ) {
            return res.status(400).json({
                message: "Eski jamg'armalarda xatolik bor"
            })
        }

        goalData.push({
            telegramId,
            name: goal.name,
            target: goal.target,
            saved: goal.saved
        })
    }

    const fingerprint = crypto
        .createHash("sha256")
        .update(JSON.stringify({
            transactionData,
            goalData,
            monthlyLimit
        }))
        .digest("hex")

    try {

        await Promise.all([
            Migration.init(),
            Transaction.init(),
            Goal.init(),
            Limit.init()
        ])

        await mongoose.connection.transaction(async function (session) {

            const existing = await Migration.findById(
                telegramId
            ).session(session)

            if (existing) {

                if (existing.fingerprint !== fingerprint) {
                    const error = new Error(
                        "Bu hisobda avval boshqa ma'lumotlar ko'chirilgan"
                    )

                    error.status = 409

                    throw error
                }

                return
            }

            await Migration.create([{
                _id: telegramId,
                fingerprint
            }], { session })

            if (transactionData.length > 0) {
                await Transaction.insertMany(
                    transactionData,
                    { session }
                )
            }

            if (goalData.length > 0) {
                await Goal.insertMany(
                    goalData,
                    { session }
                )
            }

            if (monthlyLimit > 0) {

                await Limit.updateOne(
                    { telegramId },
                    {
                        $setOnInsert: {
                            telegramId,
                            monthlyLimit
                        }
                    },
                    {
                        upsert: true,
                        session
                    }
                )
            }
        })

        res.json({
            message: "Ma'lumotlar ko'chirildi"
        })

    } catch (error) {

        if (error.code === 11000) {

            try {
                const existing = await Migration.findById(telegramId)

                if (existing?.fingerprint === fingerprint) {
                    return res.json({
                        message: "Ma'lumotlar avval ko'chirilgan"
                    })
                }
            } catch {
                // Xatolik javobi pastda qaytariladi
            }
        }

        res.status(error.status === 409 ? 409 : 500).json({
            message: error.status === 409
                ? error.message
                : "Ma'lumotlarni ko'chirishda xatolik"
        })
    }
})

module.exports = router