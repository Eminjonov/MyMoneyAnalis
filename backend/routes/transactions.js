const express = require("express")
const mongoose = require("mongoose")
const Transaction = require("../models/transaction")
const auth = require("../middleware/auth")

const router = express.Router()

router.use(auth)

// Barcha operatsiyalarni olish

router.get("/", async function (req, res) {
    try {
        const transactions = await Transaction.find({
            telegramId: req.telegramId
        }).sort({ date: -1 })

        res.json(transactions)

    } catch (error) {
        res.status(500).json({
            message: "Server xatosi"
        })
    }
})

// Yangi operatsiya qo'shish

router.post("/", async function (req, res) {
    try {
        const { type, amount, category, name } = req.body

        if (
            !["income", "expense"].includes(type) ||
            typeof amount !== "number" ||
            !Number.isFinite(amount) ||
            amount < 1
        ) {
            return res.status(400).json({
                message: "Ma'lumotlar noto'g'ri"
            })
        }

        const transaction = await Transaction.create({
            telegramId: req.telegramId,
            type,
            amount,
            category,
            name
        })

        res.status(201).json(transaction)

    } catch (error) {
        res.status(500).json({
            message: "Saqlashda xatolik"
        })
    }
})

// Operatsiyani tahrirlash

router.put("/:id", async function (req, res) {
    try {
        const { type, amount, category, name } = req.body

        if (
            !mongoose.isValidObjectId(req.params.id) ||
            !["income", "expense"].includes(type) ||
            typeof amount !== "number" ||
            !Number.isFinite(amount) ||
            amount < 1
        ) {
            return res.status(400).json({
                message: "Ma'lumotlar noto'g'ri"
            })
        }

        const transaction = await Transaction.findOneAndUpdate(
            {
                _id: req.params.id,
                telegramId: req.telegramId
            },
            {
                $set: { type, amount, category, name }
            },
            {
                new: true,
                runValidators: true
            }
        )

        if (!transaction) {
            return res.status(404).json({
                message: "Operatsiya topilmadi"
            })
        }

        res.json(transaction)

    } catch (error) {
        res.status(500).json({
            message: "Tahrirlashda xatolik"
        })
    }
})

// Operatsiyani o'chirish

router.delete("/:id", async function (req, res) {
    try {
        if (!mongoose.isValidObjectId(req.params.id)) {
            return res.status(400).json({
                message: "ID noto'g'ri"
            })
        }

        const transaction = await Transaction.findOneAndDelete({
            _id: req.params.id,
            telegramId: req.telegramId
        })

        if (!transaction) {
            return res.status(404).json({
                message: "Operatsiya topilmadi"
            })
        }

        res.json({
            message: "Operatsiya o'chirildi"
        })

    } catch (error) {
        res.status(500).json({
            message: "O'chirishda xatolik"
        })
    }
})

module.exports = router