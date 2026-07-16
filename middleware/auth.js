const jwt = require('jsonwebtoken');

/**
 * ميدل وير للتحقق من وجود التوكن وصلاحيته
 */
const verifyToken = (req, res, next) => {
    const authorization = req.headers['authorization'];

    // التحقق من وجود الهيدر وأن يبدأ بكلمة Bearer
    if (!authorization || !authorization.startsWith('Bearer ')) {
        return res.status(401).json({ 
            message: "Access denied. No token provided or format is incorrect." 
        });
    }

    // استخراج التوكن بعد كلمة 'Bearer '
    const token = authorization.split(' ')[1];

    try {
        // التحقق من التوكن باستخدام السر المخزن في البيئة
        const decoded = jwt.verify(token, process.env.JWT_SECRET);
        
        // إضافة بيانات اليوزر للـ request عشان نستخدمها في الروتات اللي جاية
        req.user = decoded; 
        
        next(); // كمل للميدل وير اللي بعده أو للـ Route
    } catch (err) {
        return res.status(401).json({ message: "Invalid or expired token" });
    }
};

/**
 * ميدل وير للتحقق من أن المستخدم "أدمن"
 * ملحوظة: لازم يُستخدم بعد verifyToken مباشرة
 */
const verifyAdmin = (req, res, next) => {
    // req.user بيتم ملئها في الخطوة السابقة (verifyToken)
    if (req.user && req.user.role === 'admin') {
        next();
    } else {
        return res.status(403).json({ 
            message: "Forbidden: You do not have admin privileges" 
        });
    }
};

module.exports = { verifyToken, verifyAdmin };