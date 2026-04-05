# Faheem Student Management System - Complete Setup Guide

## 📋 Overview

This is a complete Student Management System built with:
- **Backend**: Node.js + Express.js
- **Database**: Oracle Database 19c
- **Frontend**: HTML5 + Tailwind CSS + JavaScript
- **Security**: bcrypt password encryption, login attempt limiting

## 🚨 IMPORTANT: The ORA-01400 Error Fix

The original error `ORA-01400: cannot insert NULL into ("SYS"."LOGIN_ATTEMPTS"."ID")` occurred because:
1. Oracle **does NOT allow triggers in SYS schema** (security restriction)
2. Without triggers, INSERT statements failed because ID was NULL
3. The solution: **Backend handles ID generation manually**

✅ **This version is FIXED and ready to use!**

---

## 📁 File Structure

```
faheem-sms/
├── 0_README_SETUP.md          <- YOU ARE HERE
├── 1_setup_database.sql       <- Database setup script
├── 2_server.js               <- Backend server (FIXED)
├── 3_package.json            <- Node.js dependencies
└── public/                   <- Frontend files
    ├── index.html            <- Login page
    ├── admin.html            <- Admin dashboard
    ├── teacher.html          <- Teacher dashboard
    └── student.html          <- Student dashboard
```

---

## 🛠️ Step-by-Step Setup

### Step 1: Install Node.js Dependencies

Open CMD/PowerShell in your project folder and run:

```bash
npm install
```

This will install:
- `express` - Web framework
- `oracledb` - Oracle database driver
- `bcryptjs` - Password encryption
- `cors` - Cross-origin support

---

### Step 2: Configure Database Connection

Open `2_server.js` and update the database credentials:

```javascript
const dbConfig = {
    user: 'sys',
    password: 'YOUR_SYS_PASSWORD_HERE',  // <-- CHANGE THIS
    connectString: 'localhost/ORCL',      // <-- CHANGE IF NEEDED
    privilege: oracledb.SYSDBA
};
```

**Common connectString formats:**
- `localhost/ORCL`
- `localhost:1521/ORCL`
- `//localhost:1521/ORCL`
- `127.0.0.1/ORCL`

---

### Step 3: Run Database Setup

1. Open SQL*Plus as SYSDBA:
```bash
sqlplus sys/YOUR_PASSWORD@localhost/ORCL as sysdba
```

2. Run the setup script:
```sql
@1_setup_database.sql
```

**Expected output:**
- Tables created successfully
- Sequences created successfully
- Sample data inserted
- You may see "ORA-04089: cannot create triggers" - **THIS IS EXPECTED and OK!**

---

### Step 4: Start the Server

```bash
npm start
```

Or directly:
```bash
node 2_server.js
```

You should see:
```
==============================================
  FAHEEM STUDENT MANAGEMENT SYSTEM
==============================================
  Database: Connected
  Server: http://localhost:3000
==============================================
```

---

### Step 5: Setup Passwords

Open your browser and go to:
```
http://localhost:3000/api/setup-passwords
```

You should see:
```json
{
  "success": true,
  "message": "Passwords setup successfully!",
  "updated": ["admin", "faheem", "sara", "prof_ahmed", "prof_ali"]
}
```

---

### Step 6: Login to the System

Open:
```
http://localhost:3000
```

**Demo Credentials:**

| Username | Password | Role |
|----------|----------|------|
| admin | admin123 | Administrator |
| faheem | faheem123 | Student |
| sara | sara123 | Student |
| prof_ahmed | ahmed123 | Teacher |
| prof_ali | ali123 | Teacher |

---

## 🔧 Troubleshooting

### Error: "ORA-28009: connection as SYS should be as SYSDBA or SYSOPER"
**Fix**: Make sure `privilege: oracledb.SYSDBA` is set in dbConfig

### Error: "ORA-12154: TNS:could not resolve the connect identifier"
**Fix**: Try different connectString formats:
- `localhost:1521/ORCL`
- `//localhost:1521/ORCL`
- Check if Oracle listener is running: `lsnrctl status`

### Error: "NJS-045: cannot load the oracledb add-on binary"
**Fix**: Reinstall oracledb:
```bash
npm uninstall oracledb
npm install oracledb
```

### Error: "Account locked after too many attempts"
**Fix**: Wait 30 minutes OR login as admin and unlock the user from Users tab

---

## 📊 System Features

### Admin Dashboard
- View system statistics
- Manage users (add, delete, unlock)
- Manage courses (add, delete)
- Assign courses to teachers
- Enroll students in courses
- View all marks

### Teacher Dashboard
- View assigned courses
- Allocate marks to students
- View marks given

### Student Dashboard
- View enrolled courses
- View marks with automatic grade calculation
- Track academic performance

---

## 🔐 Security Features

1. **Password Encryption**: All passwords hashed with bcrypt
2. **Login Attempt Limiting**: 3 attempts before 30-minute lock
3. **Account Locking**: Auto-unlock after lock period
4. **Role-Based Access**: Different dashboards for each role

---

## 📝 API Endpoints

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/api/login` | POST | User authentication |
| `/api/setup-passwords` | GET | Initialize passwords |
| `/api/users` | GET/POST | List/Create users |
| `/api/users/:id` | DELETE | Delete user |
| `/api/users/:id/unlock` | POST | Unlock user |
| `/api/courses` | GET/POST | List/Create courses |
| `/api/courses/:id` | DELETE | Delete course |
| `/api/teacher-courses` | GET/POST | List/Assign courses |
| `/api/enrollments` | GET/POST | List/Create enrollments |
| `/api/marks` | GET/POST | List/Create marks |
| `/api/stats` | GET | System statistics |

---

## 🎓 Sample Data Included

**Users:**
- admin (Administrator)
- faheem, sara (Students)
- prof_ahmed, prof_ali (Teachers)

**Courses:**
- CS101: Introduction to Computer Science
- CS201: Data Structures
- MATH101: Calculus I
- ENG101: English Composition

**Enrollments & Marks:** Pre-configured sample data

---

## ✅ Quick Checklist

- [ ] Oracle Database 19c installed and running
- [ ] Node.js installed (v14 or higher)
- [ ] Ran `npm install`
- [ ] Updated database credentials in `2_server.js`
- [ ] Ran `@1_setup_database.sql` in SQL*Plus
- [ ] Started server with `npm start`
- [ ] Visited `/api/setup-passwords`
- [ ] Logged in at `http://localhost:3000`

---

## 📞 Support

If you encounter issues:
1. Check the server console for error messages
2. Verify Oracle is running: `services.msc` → OracleServiceORCL
3. Test connection: `sqlplus sys/password@localhost/ORCL as sysdba`
4. Check the browser console for frontend errors

---

**Happy Learning! 🎓**
