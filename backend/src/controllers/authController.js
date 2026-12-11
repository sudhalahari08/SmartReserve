
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const prisma = require("../lib/prisma");

const VALID_ROLES = ["STUDENT", "FACULTY"];

const VALID_DEPARTMENTS = [
    "CSE",
    "IT",
    "ECE",
    "EEE",
    "CIVIL",
    "MECHANICAL",
    "AIML",
    "DS"
];

async function signup(req, res) {
    try {
        const { name, email, password, role, department } = req.body;

        if (!name || !email || !password || !role || !department) {
            return res.status(400).json({
                error: "Name, email, password, role and department are required"
            });
        }

        const normalizedEmail = email.trim().toLowerCase();
        const normalizedRole = role.toUpperCase();
        const normalizedDepartment = department.trim().toUpperCase();

        if (!VALID_ROLES.includes(normalizedRole)) {
            return res.status(400).json({
                error: "Only Student and Faculty registration is allowed"
            });
        }

        if (!VALID_DEPARTMENTS.includes(normalizedDepartment)) {
            return res.status(400).json({
                error: "Invalid department"
            });
        }

        if (password.length < 8) {
            return res.status(400).json({
                error: "Password must contain at least 8 characters"
            });
        }

        const existingUser = await prisma.user.findUnique({
            where: {
                email: normalizedEmail
            }
        });

        if (existingUser) {
            return res.status(400).json({
                error: "Email already registered"
            });
        }

        const hashedPassword = await bcrypt.hash(password, 10);

        const user = await prisma.user.create({
            data: {
                name: name.trim(),
                email: normalizedEmail,
                password: hashedPassword,
                role: normalizedRole,
                department: normalizedDepartment
            }
        });

        return res.status(201).json({
            message: "Registration successful",
            user: {
                id: user.id,
                name: user.name,
                email: user.email,
                role: user.role,
                department: user.department
            }
        });

    } catch (error) {
        console.error("Signup error:", error);

        return res.status(500).json({
            error: "Failed to register user"
        });
    }
}

async function login(req, res) {
    try {
        const { email, password } = req.body;

        if (!email || !password) {
            return res.status(400).json({
                error: "Email and password are required"
            });
        }

        const normalizedEmail = email.trim().toLowerCase();

        const user = await prisma.user.findUnique({
            where: {
                email: normalizedEmail
            }
        });

        if (!user) {
            return res.status(401).json({
                error: "Invalid email or password"
            });
        }

        const isMatch = await bcrypt.compare(
            password,
            user.password
        );

        if (!isMatch) {
            return res.status(401).json({
                error: "Invalid email or password"
            });
        }

        const token = jwt.sign(
            {
                userId: user.id,
                role: user.role,
                department: user.department
            },
            process.env.JWT_SECRET,
            {
                expiresIn: "7d"
            }
        );

        return res.json({
            message: "Login successful",
            token,
            user: {
                id: user.id,
                name: user.name,
                email: user.email,
                role: user.role,
                department: user.department
            }
        });

    } catch (error) {
        console.error("Login error:", error);

        return res.status(500).json({
            error: "Failed to login"
        });
    }
}

module.exports = {
    signup,
    login
};
