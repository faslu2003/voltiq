import User from "../src/models/User.js";

export const authenticateUser = async (req, res, next) => {
    if (!req.session.user) {
        return res.redirect("/signin");
    }

    next();
};

export const authenticateAdmin = async (req, res, next) => {
    if (!req.session.admin) {
        return res.redirect("/admin/signin");
    }

    next();
};

export const checkBlocked = async (req, res, next) => {
    try {
        const user = await User.findById(req.session.user.id);

        if (user.isBlocked) {
            req.session.error = "Your account has been blocked. Please contact support.";

            delete req.session.user;
            return res.redirect("/signin");
        }

        next();
    } catch (err) {
        console.error(err);
        return res.status(500).send("Something went wrong.");
    }
};

export const trackActivity = async (req, res, next) => {
    try {
        const userId = req.session.user.id;

        const now = Date.now();
        const interval = 5 * 60 * 1000;

        if (
            !req.session.user.lastActivityUpdate ||
            now - req.session.user.lastActivityUpdate >= interval
        ) {
            await User.findByIdAndUpdate(
                userId,
                {
                    $max: { lastActive: new Date(now) }
                },
                { timestamps: false }
            );

            req.session.user.lastActivityUpdate = now;
        }
    } catch (err) {
        console.log(err);
    }

    next();
};
