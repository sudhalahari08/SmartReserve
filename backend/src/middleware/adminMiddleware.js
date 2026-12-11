
function verifyAdmin(req, res, next) {
    if (!req.user || req.user.role !== "ADMIN") {
        return res.status(403).json({
            error: "Access denied. Admin privileges required."
        });
    }

    next();
}

module.exports = verifyAdmin;
