// ================================================
// FAHEEM STUDENT MANAGEMENT SYSTEM - Backend Server
// Node.js + Express + Oracle Database 19c
// COMPLETE WORKING VERSION WITH MANUAL ID GENERATION
// ================================================

const express = require('express');
const oracledb = require('oracledb');
const cors = require('cors');
const path = require('path');
const bcrypt = require('bcryptjs');

const app = express();
const PORT = 3000;

// Configuration
const SALT_ROUNDS = 10;
const MAX_LOGIN_ATTEMPTS = 3;
const LOCK_DURATION_MINUTES = 30;

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.static('public'));

// ================================================
// ORACLE DATABASE CONFIGURATION
// UPDATE THESE VALUES WITH YOUR DATABASE CREDENTIALS
// ================================================
const dbConfig = {
    user: 'sys',
    password: 'admin123',        // <-- CHANGE THIS TO YOUR SYS PASSWORD
    connectString: 'localhost/ORCL',  // <-- CHANGE IF YOUR SERVICE NAME IS DIFFERENT
    privilege: oracledb.SYSDBA
};

// Connection pool
let pool;

async function initialize() {
    try {
        pool = await oracledb.createPool(dbConfig);
        console.log('==============================================');
        console.log('  FAHEEM STUDENT MANAGEMENT SYSTEM');
        console.log('==============================================');
        console.log('');
        console.log('  Database: Connected');
        console.log('  Server: http://localhost:' + PORT);
        console.log('');
        console.log('  SETUP STEPS:');
        console.log('  1. Run SQL: @1_setup_database.sql');
        console.log('  2. Setup Passwords: http://localhost:' + PORT + '/api/setup-passwords');
        console.log('  3. Login: http://localhost:' + PORT);
        console.log('');
        console.log('==============================================');
    } catch (err) {
        console.error('Database connection failed:', err.message);
        console.log('\nTROUBLESHOOTING:');
        console.log('1. Check Oracle service is running');
        console.log('2. Verify password in dbConfig');
        console.log('3. Check connectString (try: localhost:1521/ORCL)');
        process.exit(1);
    }
}

// ================================================
// HELPER FUNCTIONS
// ================================================

// Get next ID from sequence (REPLACES TRIGGER FUNCTIONALITY)
async function getNextId(connection, sequenceName) {
    const result = await connection.execute(
        `SELECT ${sequenceName}.NEXTVAL FROM DUAL`,
        {},
        { outFormat: oracledb.OUT_FORMAT_OBJECT }
    );
    return result.rows[0].NEXTVAL;
}

// Hash password
async function hashPassword(password) {
    return await bcrypt.hash(password, SALT_ROUNDS);
}

// Verify password
async function verifyPassword(password, hashedPassword) {
    return await bcrypt.compare(password, hashedPassword);
}

// Get failed login attempts count
async function getFailedAttempts(connection, username) {
    const result = await connection.execute(
        `SELECT COUNT(*) as count 
         FROM login_attempts 
         WHERE username = :username 
         AND success = 0 
         AND attempt_time > SYSDATE - (1/24/60 * 30)`,
        { username },
        { outFormat: oracledb.OUT_FORMAT_OBJECT }
    );
    return result.rows[0].COUNT;
}

// Record login attempt with manual ID
async function recordLoginAttempt(connection, username, ipAddress, success) {
    const nextId = await getNextId(connection, 'login_attempts_seq');
    await connection.execute(
        `INSERT INTO login_attempts (id, username, ip_address, success) 
         VALUES (:id, :username, :ipAddress, :success)`,
        { id: nextId, username, ipAddress: ipAddress || 'unknown', success: success ? 1 : 0 },
        { autoCommit: true }
    );
}

// Lock user account
async function lockUserAccount(connection, username) {
    const lockUntil = new Date();
    lockUntil.setMinutes(lockUntil.getMinutes() + LOCK_DURATION_MINUTES);
    
    await connection.execute(
        `UPDATE users 
         SET is_locked = 1, lock_until = :lockUntil 
         WHERE username = :username`,
        { lockUntil, username },
        { autoCommit: true }
    );
}

// Unlock user account
async function unlockUserAccount(connection, username) {
    await connection.execute(
        `UPDATE users 
         SET is_locked = 0, lock_until = NULL 
         WHERE username = :username`,
        { username },
        { autoCommit: true }
    );
}

// Check if account is locked
async function isAccountLocked(connection, username) {
    const result = await connection.execute(
        `SELECT is_locked, lock_until 
         FROM users 
         WHERE username = :username`,
        { username },
        { outFormat: oracledb.OUT_FORMAT_OBJECT }
    );
    
    if (result.rows.length === 0) return { locked: false };
    
    const user = result.rows[0];
    if (user.IS_LOCKED === 1) {
        if (user.LOCK_UNTIL && new Date() > new Date(user.LOCK_UNTIL)) {
            await unlockUserAccount(connection, username);
            return { locked: false };
        }
        return { locked: true, lockUntil: user.LOCK_UNTIL };
    }
    return { locked: false };
}

// Calculate grade from marks
function calculateGrade(marksObtained, totalMarks) {
    const percentage = (marksObtained / totalMarks) * 100;
    if (percentage >= 90) return 'A+';
    if (percentage >= 85) return 'A';
    if (percentage >= 80) return 'A-';
    if (percentage >= 75) return 'B+';
    if (percentage >= 70) return 'B';
    if (percentage >= 65) return 'B-';
    if (percentage >= 60) return 'C+';
    if (percentage >= 55) return 'C';
    if (percentage >= 50) return 'C-';
    return 'F';
}

// ================================================
// API ENDPOINTS
// ================================================

// Test database connection
app.get('/api/test-connection', async (req, res) => {
    let connection;
    try {
        connection = await oracledb.getConnection();
        const result = await connection.execute('SELECT SYSDATE FROM DUAL');
        res.json({ 
            success: true, 
            message: 'Database connected successfully',
            serverDate: result.rows[0][0]
        });
    } catch (err) {
        console.error('Database test error:', err);
        res.status(500).json({ success: false, message: err.message });
    } finally {
        if (connection) {
            try { await connection.close(); } catch (err) {}
        }
    }
});

// ================================================
// AUTHENTICATION ENDPOINTS
// ================================================

// Login endpoint
app.post('/api/login', async (req, res) => {
    const { username, password, role } = req.body;
    const ipAddress = req.ip || req.connection.remoteAddress;
    let connection;
    
    try {
        connection = await oracledb.getConnection();
        
        // Check if account is locked
        const lockStatus = await isAccountLocked(connection, username);
        if (lockStatus.locked) {
            return res.json({ 
                success: false, 
                message: `Account is locked. Please try after ${new Date(lockStatus.lockUntil).toLocaleString()}`,
                locked: true,
                lockUntil: lockStatus.lockUntil
            });
        }
        
        // Get user with password
        const result = await connection.execute(
            `SELECT id, username, password, role, full_name, email, is_locked 
             FROM users 
             WHERE username = :username 
             AND role = :role`,
            { username, role },
            { outFormat: oracledb.OUT_FORMAT_OBJECT }
        );
        
        if (result.rows.length === 0) {
            await recordLoginAttempt(connection, username, ipAddress, false);
            return res.json({ success: false, message: 'Invalid credentials' });
        }
        
        const user = result.rows[0];
        
        // Verify password with bcrypt
        const isPasswordValid = await verifyPassword(password, user.PASSWORD);
        
        if (!isPasswordValid) {
            await recordLoginAttempt(connection, username, ipAddress, false);
            
            const failedAttempts = await getFailedAttempts(connection, username);
            const remainingAttempts = MAX_LOGIN_ATTEMPTS - failedAttempts;
            
            if (failedAttempts >= MAX_LOGIN_ATTEMPTS) {
                await lockUserAccount(connection, username);
                return res.json({ 
                    success: false, 
                    message: `Too many failed attempts. Account locked for ${LOCK_DURATION_MINUTES} minutes.`,
                    locked: true
                });
            }
            
            return res.json({ 
                success: false, 
                message: `Invalid credentials. ${remainingAttempts} attempts remaining.`
            });
        }
        
        // Successful login - clear failed attempts
        await connection.execute(
            `DELETE FROM login_attempts WHERE username = :username`,
            { username },
            { autoCommit: true }
        );
        
        await recordLoginAttempt(connection, username, ipAddress, true);
        
        res.json({ 
            success: true, 
            user: {
                id: user.ID,
                username: user.USERNAME,
                role: user.ROLE,
                full_name: user.FULL_NAME,
                email: user.EMAIL
            }
        });
    } catch (err) {
        console.error('Login error:', err);
        res.status(500).json({ success: false, message: err.message });
    } finally {
        if (connection) {
            try { await connection.close(); } catch (err) {}
        }
    }
});

// Setup initial user passwords - RUN THIS FIRST!
app.get('/api/setup-passwords', async (req, res) => {
    let connection;
    
    try {
        connection = await oracledb.getConnection();
        
        const passwords = {
            'admin': 'admin123',
            'faheem': 'faheem123',
            'sara': 'sara123',
            'prof_ahmed': 'ahmed123',
            'prof_ali': 'ali123'
        };
        
        let updated = [];
        for (const [username, password] of Object.entries(passwords)) {
            const hashedPassword = await hashPassword(password);
            const result = await connection.execute(
                `UPDATE users SET password = :password WHERE username = :username`,
                { password: hashedPassword, username },
                { autoCommit: true }
            );
            if (result.rowsAffected > 0) {
                updated.push(username);
            }
        }
        
        res.json({ 
            success: true, 
            message: 'Passwords setup successfully!',
            updated: updated
        });
    } catch (err) {
        console.error('Setup passwords error:', err);
        res.status(500).json({ success: false, message: err.message });
    } finally {
        if (connection) {
            try { await connection.close(); } catch (err) {}
        }
    }
});

// ================================================
// USER MANAGEMENT ENDPOINTS
// ================================================

// Get all users
app.get('/api/users', async (req, res) => {
    let connection;
    try {
        connection = await oracledb.getConnection();
        const result = await connection.execute(
            `SELECT id, username, role, full_name, email, created_date, is_locked, lock_until 
             FROM users ORDER BY id`,
            {},
            { outFormat: oracledb.OUT_FORMAT_OBJECT }
        );
        res.json({ success: true, users: result.rows });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    } finally {
        if (connection) await connection.close();
    }
});

// Get users by role
app.get('/api/users/role/:role', async (req, res) => {
    const { role } = req.params;
    let connection;
    try {
        connection = await oracledb.getConnection();
        const result = await connection.execute(
            `SELECT id, username, role, full_name, email FROM users WHERE role = :role`,
            { role },
            { outFormat: oracledb.OUT_FORMAT_OBJECT }
        );
        res.json({ success: true, users: result.rows });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    } finally {
        if (connection) await connection.close();
    }
});

// Add new user with manual ID
app.post('/api/users', async (req, res) => {
    const { username, password, role, fullName, email } = req.body;
    let connection;
    try {
        connection = await oracledb.getConnection();
        
        const checkResult = await connection.execute(
            'SELECT COUNT(*) as count FROM users WHERE username = :username',
            { username },
            { outFormat: oracledb.OUT_FORMAT_OBJECT }
        );
        
        if (checkResult.rows[0].COUNT > 0) {
            return res.json({ success: false, message: 'Username already exists' });
        }
        
        const hashedPassword = await hashPassword(password);
        const nextId = await getNextId(connection, 'users_seq');
        
        await connection.execute(
            `INSERT INTO users (id, username, password, role, full_name, email) 
             VALUES (:id, :username, :password, :role, :fullName, :email)`,
            { id: nextId, username, password: hashedPassword, role, fullName, email },
            { autoCommit: true }
        );
        
        res.json({ success: true, message: 'User added successfully' });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    } finally {
        if (connection) await connection.close();
    }
});

// Delete user
app.delete('/api/users/:id', async (req, res) => {
    const { id } = req.params;
    let connection;
    try {
        connection = await oracledb.getConnection();
        const result = await connection.execute(
            'DELETE FROM users WHERE id = :id',
            { id },
            { autoCommit: true }
        );
        res.json({ success: result.rowsAffected > 0, message: result.rowsAffected > 0 ? 'User deleted' : 'User not found' });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    } finally {
        if (connection) await connection.close();
    }
});

// Unlock user account
app.post('/api/users/:id/unlock', async (req, res) => {
    const { id } = req.params;
    let connection;
    try {
        connection = await oracledb.getConnection();
        await connection.execute(
            `UPDATE users SET is_locked = 0, lock_until = NULL WHERE id = :id`,
            { id },
            { autoCommit: true }
        );
        res.json({ success: true, message: 'User account unlocked' });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    } finally {
        if (connection) await connection.close();
    }
});

// ================================================
// COURSES ENDPOINTS
// ================================================

// Get all courses
app.get('/api/courses', async (req, res) => {
    let connection;
    try {
        connection = await oracledb.getConnection();
        const result = await connection.execute(
            `SELECT c.*, u.full_name as created_by_name 
             FROM courses c LEFT JOIN users u ON c.created_by = u.id ORDER BY c.id`,
            {},
            { outFormat: oracledb.OUT_FORMAT_OBJECT }
        );
        res.json({ success: true, courses: result.rows });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    } finally {
        if (connection) await connection.close();
    }
});

// Add new course with manual ID
app.post('/api/courses', async (req, res) => {
    const { courseCode, courseName, description, credits, createdBy } = req.body;
    let connection;
    try {
        connection = await oracledb.getConnection();
        
        const checkResult = await connection.execute(
            'SELECT COUNT(*) as count FROM courses WHERE course_code = :courseCode',
            { courseCode },
            { outFormat: oracledb.OUT_FORMAT_OBJECT }
        );
        
        if (checkResult.rows[0].COUNT > 0) {
            return res.json({ success: false, message: 'Course code already exists' });
        }
        
        const nextId = await getNextId(connection, 'courses_seq');
        
        await connection.execute(
            `INSERT INTO courses (id, course_code, course_name, description, credits, created_by) 
             VALUES (:id, :courseCode, :courseName, :description, :credits, :createdBy)`,
            { id: nextId, courseCode, courseName, description, credits, createdBy },
            { autoCommit: true }
        );
        
        res.json({ success: true, message: 'Course added successfully' });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    } finally {
        if (connection) await connection.close();
    }
});

// Delete course
app.delete('/api/courses/:id', async (req, res) => {
    const { id } = req.params;
    let connection;
    try {
        connection = await oracledb.getConnection();
        const result = await connection.execute(
            'DELETE FROM courses WHERE id = :id',
            { id },
            { autoCommit: true }
        );
        res.json({ success: result.rowsAffected > 0, message: result.rowsAffected > 0 ? 'Course deleted' : 'Course not found' });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    } finally {
        if (connection) await connection.close();
    }
});

// ================================================
// TEACHER-COURSE ASSIGNMENT ENDPOINTS
// ================================================

// Get all teacher-course assignments
app.get('/api/teacher-courses', async (req, res) => {
    let connection;
    try {
        connection = await oracledb.getConnection();
        const result = await connection.execute(
            `SELECT tc.*, t.full_name as teacher_name, c.course_code, c.course_name
             FROM teacher_courses tc
             JOIN users t ON tc.teacher_id = t.id
             JOIN courses c ON tc.course_id = c.id
             ORDER BY tc.id`,
            {},
            { outFormat: oracledb.OUT_FORMAT_OBJECT }
        );
        res.json({ success: true, teacherCourses: result.rows });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    } finally {
        if (connection) await connection.close();
    }
});

// Get courses assigned to a teacher
app.get('/api/teacher-courses/teacher/:teacherId', async (req, res) => {
    const { teacherId } = req.params;
    let connection;
    try {
        connection = await oracledb.getConnection();
        const result = await connection.execute(
            `SELECT tc.*, c.course_code, c.course_name, c.description, c.credits
             FROM teacher_courses tc
             JOIN courses c ON tc.course_id = c.id
             WHERE tc.teacher_id = :teacherId AND tc.status = 'active'`,
            { teacherId },
            { outFormat: oracledb.OUT_FORMAT_OBJECT }
        );
        res.json({ success: true, courses: result.rows });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    } finally {
        if (connection) await connection.close();
    }
});

// Assign course to teacher with manual ID
app.post('/api/teacher-courses', async (req, res) => {
    const { teacherId, courseId, assignedBy } = req.body;
    let connection;
    try {
        connection = await oracledb.getConnection();
        
        const checkResult = await connection.execute(
            `SELECT COUNT(*) as count FROM teacher_courses 
             WHERE teacher_id = :teacherId AND course_id = :courseId`,
            { teacherId, courseId },
            { outFormat: oracledb.OUT_FORMAT_OBJECT }
        );
        
        if (checkResult.rows[0].COUNT > 0) {
            return res.json({ success: false, message: 'Course already assigned to this teacher' });
        }
        
        const nextId = await getNextId(connection, 'teacher_courses_seq');
        
        await connection.execute(
            `INSERT INTO teacher_courses (id, teacher_id, course_id, assigned_by) 
             VALUES (:id, :teacherId, :courseId, :assignedBy)`,
            { id: nextId, teacherId, courseId, assignedBy: assignedBy || 1 },
            { autoCommit: true }
        );
        
        res.json({ success: true, message: 'Course assigned to teacher successfully' });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    } finally {
        if (connection) await connection.close();
    }
});

// Remove course assignment
app.delete('/api/teacher-courses/:id', async (req, res) => {
    const { id } = req.params;
    let connection;
    try {
        connection = await oracledb.getConnection();
        const result = await connection.execute(
            'DELETE FROM teacher_courses WHERE id = :id',
            { id },
            { autoCommit: true }
        );
        res.json({ success: result.rowsAffected > 0, message: result.rowsAffected > 0 ? 'Assignment removed' : 'Not found' });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    } finally {
        if (connection) await connection.close();
    }
});

// ================================================
// STUDENT ENROLLMENT ENDPOINTS
// ================================================

// Get all enrollments
app.get('/api/enrollments', async (req, res) => {
    let connection;
    try {
        connection = await oracledb.getConnection();
        const result = await connection.execute(
            `SELECT ce.*, s.full_name as student_name, s.username as student_username,
                    c.course_code, c.course_name
             FROM course_enrollments ce
             JOIN users s ON ce.student_id = s.id
             JOIN courses c ON ce.course_id = c.id
             ORDER BY ce.id`,
            {},
            { outFormat: oracledb.OUT_FORMAT_OBJECT }
        );
        res.json({ success: true, enrollments: result.rows });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    } finally {
        if (connection) await connection.close();
    }
});

// Get courses for a student
app.get('/api/enrollments/student/:studentId', async (req, res) => {
    const { studentId } = req.params;
    let connection;
    try {
        connection = await oracledb.getConnection();
        const result = await connection.execute(
            `SELECT ce.*, c.course_code, c.course_name, c.description, c.credits
             FROM course_enrollments ce
             JOIN courses c ON ce.course_id = c.id
             WHERE ce.student_id = :studentId AND ce.status = 'active'`,
            { studentId },
            { outFormat: oracledb.OUT_FORMAT_OBJECT }
        );
        res.json({ success: true, courses: result.rows });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    } finally {
        if (connection) await connection.close();
    }
});

// Get students in a course
app.get('/api/enrollments/course/:courseId', async (req, res) => {
    const { courseId } = req.params;
    let connection;
    try {
        connection = await oracledb.getConnection();
        const result = await connection.execute(
            `SELECT ce.*, s.id as student_id, s.full_name, s.username, s.email
             FROM course_enrollments ce
             JOIN users s ON ce.student_id = s.id
             WHERE ce.course_id = :courseId AND ce.status = 'active'`,
            { courseId },
            { outFormat: oracledb.OUT_FORMAT_OBJECT }
        );
        res.json({ success: true, students: result.rows });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    } finally {
        if (connection) await connection.close();
    }
});

// Enroll student in course with manual ID
app.post('/api/enrollments', async (req, res) => {
    const { studentId, courseId } = req.body;
    let connection;
    try {
        connection = await oracledb.getConnection();
        
        const checkResult = await connection.execute(
            `SELECT COUNT(*) as count FROM course_enrollments 
             WHERE student_id = :studentId AND course_id = :courseId`,
            { studentId, courseId },
            { outFormat: oracledb.OUT_FORMAT_OBJECT }
        );
        
        if (checkResult.rows[0].COUNT > 0) {
            return res.json({ success: false, message: 'Student already enrolled' });
        }
        
        const nextId = await getNextId(connection, 'course_enrollments_seq');
        
        await connection.execute(
            `INSERT INTO course_enrollments (id, student_id, course_id) 
             VALUES (:id, :studentId, :courseId)`,
            { id: nextId, studentId, courseId },
            { autoCommit: true }
        );
        
        res.json({ success: true, message: 'Student enrolled successfully' });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    } finally {
        if (connection) await connection.close();
    }
});

// ================================================
// MARKS ALLOCATION ENDPOINTS
// ================================================

// Get all marks
app.get('/api/marks', async (req, res) => {
    let connection;
    try {
        connection = await oracledb.getConnection();
        const result = await connection.execute(
            `SELECT m.*, s.full_name as student_name, c.course_code, c.course_name,
                    t.full_name as teacher_name
             FROM marks m
             JOIN users s ON m.student_id = s.id
             JOIN courses c ON m.course_id = c.id
             JOIN users t ON m.teacher_id = t.id
             ORDER BY m.entry_date DESC`,
            {},
            { outFormat: oracledb.OUT_FORMAT_OBJECT }
        );
        res.json({ success: true, marks: result.rows });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    } finally {
        if (connection) await connection.close();
    }
});

// Get marks for a student
app.get('/api/marks/student/:studentId', async (req, res) => {
    const { studentId } = req.params;
    let connection;
    try {
        connection = await oracledb.getConnection();
        const result = await connection.execute(
            `SELECT m.*, c.course_code, c.course_name, t.full_name as teacher_name
             FROM marks m
             JOIN courses c ON m.course_id = c.id
             JOIN users t ON m.teacher_id = t.id
             WHERE m.student_id = :studentId
             ORDER BY m.entry_date DESC`,
            { studentId },
            { outFormat: oracledb.OUT_FORMAT_OBJECT }
        );
        
        // Add grade calculation
        const marksWithGrades = result.rows.map(mark => ({
            ...mark,
            GRADE: calculateGrade(mark.MARKS_OBTAINED, mark.TOTAL_MARKS)
        }));
        
        res.json({ success: true, marks: marksWithGrades });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    } finally {
        if (connection) await connection.close();
    }
});

// Get marks for a course
app.get('/api/marks/course/:courseId', async (req, res) => {
    const { courseId } = req.params;
    let connection;
    try {
        connection = await oracledb.getConnection();
        const result = await connection.execute(
            `SELECT m.*, s.full_name as student_name, s.username, t.full_name as teacher_name
             FROM marks m
             JOIN users s ON m.student_id = s.id
             JOIN users t ON m.teacher_id = t.id
             WHERE m.course_id = :courseId
             ORDER BY m.entry_date DESC`,
            { courseId },
            { outFormat: oracledb.OUT_FORMAT_OBJECT }
        );
        res.json({ success: true, marks: result.rows });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    } finally {
        if (connection) await connection.close();
    }
});

// Allocate marks with manual ID
app.post('/api/marks', async (req, res) => {
    const { studentId, courseId, teacherId, marksObtained, totalMarks, examType, remarks } = req.body;
    let connection;
    try {
        connection = await oracledb.getConnection();
        
        // Check if marks already exist
        const existingMarks = await connection.execute(
            `SELECT id FROM marks 
             WHERE student_id = :studentId AND course_id = :courseId AND exam_type = :examType`,
            { studentId, courseId, examType },
            { outFormat: oracledb.OUT_FORMAT_OBJECT }
        );
        
        if (existingMarks.rows.length > 0) {
            // Update existing marks
            await connection.execute(
                `UPDATE marks SET marks_obtained = :marksObtained, total_marks = :totalMarks, 
                 remarks = :remarks, entry_date = SYSDATE
                 WHERE student_id = :studentId AND course_id = :courseId AND exam_type = :examType`,
                { marksObtained, totalMarks, remarks, studentId, courseId, examType },
                { autoCommit: true }
            );
            return res.json({ success: true, message: 'Marks updated successfully' });
        }
        
        // Insert new marks with manual ID
        const nextId = await getNextId(connection, 'marks_seq');
        
        await connection.execute(
            `INSERT INTO marks (id, student_id, course_id, teacher_id, marks_obtained, total_marks, exam_type, remarks) 
             VALUES (:id, :studentId, :courseId, :teacherId, :marksObtained, :totalMarks, :examType, :remarks)`,
            { id: nextId, studentId, courseId, teacherId, marksObtained, totalMarks, examType, remarks },
            { autoCommit: true }
        );
        
        res.json({ success: true, message: 'Marks allocated successfully' });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    } finally {
        if (connection) await connection.close();
    }
});

// Delete marks
app.delete('/api/marks/:id', async (req, res) => {
    const { id } = req.params;
    let connection;
    try {
        connection = await oracledb.getConnection();
        const result = await connection.execute(
            'DELETE FROM marks WHERE id = :id',
            { id },
            { autoCommit: true }
        );
        res.json({ success: result.rowsAffected > 0, message: result.rowsAffected > 0 ? 'Marks deleted' : 'Not found' });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    } finally {
        if (connection) await connection.close();
    }
});

// ================================================
// STATISTICS
// ================================================

app.get('/api/stats', async (req, res) => {
    let connection;
    try {
        connection = await oracledb.getConnection();
        
        const usersResult = await connection.execute(
            `SELECT COUNT(*) as total,
                SUM(CASE WHEN role = 'student' THEN 1 ELSE 0 END) as students,
                SUM(CASE WHEN role = 'teacher' THEN 1 ELSE 0 END) as teachers
             FROM users`,
            {},
            { outFormat: oracledb.OUT_FORMAT_OBJECT }
        );
        
        const coursesResult = await connection.execute(`SELECT COUNT(*) as total FROM courses`, {}, { outFormat: oracledb.OUT_FORMAT_OBJECT });
        const enrollmentsResult = await connection.execute(`SELECT COUNT(*) as total FROM course_enrollments`, {}, { outFormat: oracledb.OUT_FORMAT_OBJECT });
        const marksResult = await connection.execute(`SELECT COUNT(*) as total FROM marks`, {}, { outFormat: oracledb.OUT_FORMAT_OBJECT });
        
        res.json({ 
            success: true, 
            stats: {
                users: usersResult.rows[0],
                courses: coursesResult.rows[0].TOTAL,
                enrollments: enrollmentsResult.rows[0].TOTAL,
                marks: marksResult.rows[0].TOTAL
            }
        });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    } finally {
        if (connection) await connection.close();
    }
});

// ================================================
// SERVER STARTUP
// ================================================

process.on('SIGTERM', async () => {
    try {
        await pool.close(10);
        process.exit(0);
    } catch (err) {
        process.exit(1);
    }
});

initialize().then(() => {
    app.listen(PORT, () => {
        console.log('');
    });
});
