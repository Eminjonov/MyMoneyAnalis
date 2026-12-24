const express = require("express")
const mongoose = require("mongoose")
const Goal = require("../models/goal")
const auth = require("../middleware/auth")

const router = express.Router()

router.use(auth)

// Jamg'armalarni olish

router.get("/", async function (req, res) {
    try {
        const goals = await Goal.find({
            telegramId: req.telegramId
        })

        res.json(goals)

    } catch (error) {
        res.status(500).json({
            message: "Server xatosi"
        })
    }
})

// Yangi jamg'arma yaratish

router.post("/", async function (req, res) {
    try {
        const { name, target } = req.body

        if (
            typeof name !== "string" ||
            !name.trim() ||
            !Number.isFinite(target) ||
            target < 1
        ) {
            return res.status(400).json({
                message: "Ma'lumotlar noto'g'ri"
            })
        }

        const goal = await Goal.create({
            telegramId: req.telegramId,
            name: name.trim(),
            target,
            saved: 0
        })

        res.status(201).json(goal)

    } catch (error) {
        res.status(500).json({
            message: "Saqlashda xatolik"
        })
    }
})

// Jamg'armaga pul qo'shish

router.patch("/:id", async function (req, res) {
    try {
        const { amount } = req.body

        if (
            !mongoose.isValidObjectId(req.params.id) ||
            !Number.isFinite(amount) ||
            amount <= 0
        ) {
            return res.status(400).json({
                message: "Ma'lumotlar noto'g'ri"
            })
        }

        const goal = await Goal.findOneAndUpdate(
            {
                _id: req.params.id,
                telegramId: req.telegramId
            },
            {
                $inc: { saved: amount }
            },
            { new: true }
        )

        if (!goal) {
            return res.status(404).json({
                message: "Jamg'arma topilmadi"
            })
        }

        res.json(goal)

    } catch (error) {
        res.status(500).json({
            message: "Server xatosi"
        })
    }
})

// Jamg'armani o'chirish

router.delete("/:id", async function (req, res) {
    try {
        if (!mongoose.isValidObjectId(req.params.id)) {
            return res.status(400).json({
                message: "ID noto'g'ri"
            })
        }

        const goal = await Goal.findOneAndDelete({
            _id: req.params.id,
            telegramId: req.telegramId
        })

        if (!goal) {
            return res.status(404).json({
                message: "Jamg'arma topilmadi"
            })
        }

        res.json({
            message: "Jamg'arma o'chirildi"
        })

    } catch (error) {
        res.status(500).json({
            message: "Server xatosi"
        })
    }
})

module.exports = router