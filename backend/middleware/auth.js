const crypto = require("crypto")

function auth(req, res, next) {
    try {
        const initData = req.headers["x-telegram-init-data"]

        if (!initData) {
            return res.status(401).json({
                message: "Telegram orqali kiring"
            })
        }

        const params = new URLSearchParams(initData)

        const hash = params.get("hash")

        if (!hash || !/^[a-f0-9]{64}$/i.test(hash)) {
            return res.status(401).json({
                message: "Hash noto'g'ri"
            })
        }

        params.delete("hash")
        params.sort()

        const dataCheckString = Array.from(params.entries())
            .map(([key, value]) => `${key}=${value}`)
            .join("\n")

        const secretKey = crypto
            .createHmac("sha256", "WebAppData")
            .update(process.env.BOT_TOKEN)
            .digest()

        const calculatedHash = crypto
            .createHmac("sha256", secretKey)
            .update(dataCheckString)
            .digest()

        if (!crypto.timingSafeEqual(
            calculatedHash,
            Buffer.from(hash, "hex")
        )) {
            return res.status(401).json({
                message: "Tasdiqlash muvaffaqiyatsiz"
            })
        }

        const authDate = Number(params.get("auth_date"))
        const now = Math.floor(Date.now() / 1000)

        if (
            !Number.isFinite(authDate) ||
            authDate > now + 60 ||
            now - authDate > 86400
        ) {
            return res.status(401).json({
                message: "Ilovani qaytadan oching"
            })
        }

        const user = JSON.parse(params.get("user"))

        if (!user || !user.id) {
            return res.status(401).json({
                message: "Foydalanuvchi topilmadi"
            })
        }

        req.user = user
        req.telegramId = String(user.id)

        next()

    } catch (error) {
        res.status(401).json({
            message: "Autentifikatsiya xatosi"
        })
    }
}

module.exports = auth