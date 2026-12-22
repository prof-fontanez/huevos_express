// server/middleware/requireAdmin.js
// Use after authenticateToken, which sets req.user from the verified JWT.
export default function requireAdmin(req, res, next) {
    if (!req.user || !req.user.is_admin) {
        return res.status(403).json({ message: 'Admin access required' });
    }
    next();
}