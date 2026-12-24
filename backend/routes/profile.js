const express = require("express")
const User = require("../models/user")
const auth = require("../middleware/auth")

const router = express.Router()

router.use(auth)

// Profil ma'lumotlarini olish

router.get("/", async function (req, res) {
    try {
        const user = await User.findOneAndUpdate(
            { telegramId: req.telegramId },
            {
                $set: {
                    firstName: req.user.first_name,
                    lastName: req.user.last_name || "",
                    username: req.user.username || "",
                    photoUrl: req.user.photo_url || ""
                }
            },
            {
                upsert: true,
                new: true,
                runValidators: true
            }
        )

        res.json(user)

    } catch (error) {
        res.status(500).json({
            message: "Server xatosi"
        })
    }
})

// Light va Dark rejimini saqlash

router.patch("/theme", async function (req, res) {
    try {
        const { theme } = req.body

        if (!["light", "dark"].includes(theme)) {
            return res.status(400).json({
                message: "Theme noto'g'ri"
            })
        }

        const user = await User.findOneAndUpdate(
            { telegramId: req.telegramId },
            {
                $set: { theme }
            },
            {
                upsert: true,
                new: true,
                runValidators: true
            }
        )

        res.json(user)

    } catch (error) {
        res.status(500).json({
            message: "Server xatosi"
        })
    }
})

router.put(
    ["/income-categories", "/expense-categories"],
    async function (req, res) {

        try {
            const { categories } = req.body

            const field = req.path === "/expense-categories"
                ? "expenseCategoryList"
                : "incomeCategoryList"

            if (
                !Array.isArray(categories) ||
                categories.length < 1 ||
                categories.length > 100 ||
                categories.some(item =>
                    typeof item !== "string" ||
                    !item.trim() ||
                    item.trim().length > 40
                )
            ) {
                return res.status(400).json({
                    message: "Kategoriya noto'g'ri"
                })
            }

            let list = categories.map(item => item.trim())

            if (
                new Set(
                    list.map(item => item.toLowerCase())
                ).size !== list.length
            ) {
                return res.status(400).json({
                    message: "Bir xil kategoriyalar mavjud"
                })
            }

            const user = await User.findOneAndUpdate(
                { telegramId: req.telegramId },
                {
                    $set: {
                        [field]: list
                    }
                },
                {
                    new: true,
                    runValidators: true
                }
            )

            if (!user) {
                return res.status(404).json({
                    message: "Foydalanuvchi topilmadi"
                })
            }

            res.json({
                [field]: user[field]
            })

        } catch (error) {
            res.status(500).json({
                message: "Server xatosi"
            })
        }
    }
)

module.exports = router