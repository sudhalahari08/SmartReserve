const bcrypt = require('bcryptjs'); 
const jwt = require('jsonwebtoken'); 
const prisma = require('../lib/prisma'); 
async function signup(req, res) { 
    try { 
        const { 
            name, email, password, role 
        } = req.body; 
        const existingUser = await prisma.user.findUnique({ 
            where: { email } }); 
            if (existingUser) { 
                return res.status(400).json({ error: 'Email already registered' }); 
            } 
            const hashedPassword = await bcrypt.hash(password, 10); 
            const user = await prisma.user.create({ data: { name, email, password: hashedPassword, role: role || 'STUDENT' } }); 
            res.status(201).json({ id: user.id, name: user.name, email: user.email, role: user.role }); 
        }
     catch (error) { res.status(500).json({ error: error.message });
    } 
}
async function login(req, res) { 
    try { 
        const { email, password } = req.body; 
        const user = await prisma.user.findUnique({ where: { email } }); 
        if (!user) { 
            return res.status(401).json({ error: 'Invalid email or password' }); 
        } 
        const isMatch = await bcrypt.compare(password, user.password); 
        if (!isMatch) { 
            return res.status(401).json({ error: 'Invalid email or password' }); 
        } 
        const token = jwt.sign( { userId: user.id, role: user.role }, process.env.JWT_SECRET, { expiresIn: '7d' } ); 
        res.json({ token, user: { id: user.id, name: user.name, email: user.email, role: user.role } }); 
    }
     catch (error) { 
        res.status(500).json({ error: error.message }); 
    } 
} 
module.exports = { signup, login };