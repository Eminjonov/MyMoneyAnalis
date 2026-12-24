const express = require("express")
const Limit = require("../models/limit")
const auth = require("../middleware/auth")

const router = express.Router()

router.use(auth)

// Oylik limitni olish

router.get("/", async function (req, res) {
    try {
        const limit = await Limit.findOne({
            telegramId: req.telegramId
        })

        res.json({
            monthlyLimit: limit ? limit.monthlyLimit : 0
        })

    } catch (error) {
        res.status(500).json({
            message: "Server xatosi"
        })
    }
})

// Oylik limitni saqlash yoki o'zgartirish

router.put("/", async function (req, res) {
    try {
        const { monthlyLimit } = req.body

        if (
            !Number.isFinite(monthlyLimit) ||
            monthlyLimit < 0
        ) {
            return res.status(400).json({
                message: "Limit noto'g'ri"
            })
        }

        const limit = await Limit.findOneAndUpdate(
            {
                telegramId: req.telegramId
            },
            {
                $set: { monthlyLimit }
            },
            {
                upsert: true,
                new: true,
                runValidators: true
            }
        )

        res.json(limit)

    } catch (error) {
        res.status(500).json({
            message: "Server xatosi"
        })
    }
})

module.exports = router