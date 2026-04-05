// ================================================
// AUTO-DETECT CONNECTION - Just run this!
// It will try all connection formats and tell you which works
// ================================================

const express = require('express');
const oracledb = require('oracledb');
const cors = require('cors');

const app = express();
const PORT = 3000;

app.use(cors());
app.use(express.json());
app.use(express.static('public'));

// All possible connection strings to try
const connectionStrings = [
    'localhost/ORCL',
    'ORCL',
    'localhost:1521/ORCL',
    '//localhost/ORCL',
    '//localhost:1521/ORCL',
    '127.0.0.1/ORCL',
    '127.0.0.1:1521/ORCL'
];

let pool;
let workingConfig = null;

async function tryConnection(connectString) {
    const config = {
        user: 'sys',
        password: 'admin123',
        connectString: connectString,
        privilege: oracledb.SYSDBA
    };
    
    try {
        const testPool = await oracledb.createPool(config);
        const connection = await testPool.getConnection();
        await connection.execute('SELECT 1 FROM DUAL');
        await connection.close();
        await testPool.close();
        return true;
    } catch (err) {
        return false;
    }
}

async function findWorkingConnection() {
    console.log('🔍 Testing connection strings...\n');
    
    for (let i = 0; i < connectionStrings.length; i++) {
        const connectString = connectionStrings[i];
        process.stdout.write(`Testing "${connectString}"... `);
        
        const works = await tryConnection(connectString);
        
        if (works) {
            console.log('✓ WORKS!');
            workingConfig = {
                user: 'sys',
                password: 'subhanisW@77',
                connectString: connectString,
                privilege: oracledb.SYSDBA
            };
            return true;
        } else {
            console.log('✗ Failed');
        }
    }
    
    return false;
}

async function initialize() {
    const found = await findWorkingConnection();
    
    if (!found) {
        console.error('\n❌ Could not find working connection string!');
        console.error('\n💡 Try these manually:');
        console.error('1. Check if Oracle service is running (Services -> OracleServiceORCL)');
        console.error('2. Run: lsnrctl status (to see available services)');
        process.exit(1);
    }
    
    console.log('\n✅ SUCCESS! Working connection found!');
    console.log('📝 Use this in your server.js:');
    console.log(`\nconst dbConfig = {
    user: 'sys',
    password: 'subhanisW@77',
    connectString: '${workingConfig.connectString}',
    privilege: oracledb.SYSDBA
};\n`);
    
    try {
        pool = await oracledb.createPool(workingConfig);
        console.log(`✓ Server running on http://localhost:${PORT}`);
        console.log('✓ Database connected successfully!\n');
        console.log('🎉 Open your browser to http://localhost:3000');
        console.log('🔑 Login with: admin / admin123\n');
    } catch (err) {
        console.error('Error creating pool:', err);
        process.exit(1);
    }
}

// API Endpoints (same as before)
app.get('/api/test-connection', async (req, res) => {
    let connection;
    try {
        connection = await oracledb.getConnection();
        const result = await connection.execute('SELECT SYSDATE FROM DUAL');
        res.json({ 
            success: true, 
            message: 'Database connected successfully',
            serverDate: result.rows[0][0],
            connectionString: workingConfig.connectString
        });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    } finally {
        if (connection) await connection.close();
    }
});

app.post('/api/login', async (req, res) => {
    const { username, password, role } = req.body;
    let connection;
    try {
        connection = await oracledb.getConnection();
        const result = await connection.execute(
            `SELECT id, username, role, full_name, email 
             FROM users WHERE username = :username AND password = :password AND role = :role`,
            { username, password, role },
            { outFormat: oracledb.OUT_FORMAT_OBJECT }
        );
        if (result.rows.length > 0) {
            res.json({ success: true, user: result.rows[0] });
        } else {
            res.json({ success: false, message: 'Invalid credentials' });
        }
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    } finally {
        if (connection) await connection.close();
    }
});

app.get('/api/users', async (req, res) => {
    let connection;
    try {
        connection = await oracledb.getConnection();
        const result = await connection.execute(
            'SELECT id, username, role, full_name, email, created_date FROM users ORDER BY id',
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

app.get('/api/users/role/:role', async (req, res) => {
    const { role } = req.params;
    let connection;
    try {
        connection = await oracledb.getConnection();
        const result = await connection.execute(
            'SELECT id, username, role, full_name, email FROM users WHERE role = :role ORDER BY id',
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
        await connection.execute(
            'INSERT INTO users (username, password, role, full_name, email) VALUES (:username, :password, :role, :fullName, :email)',
            { username, password, role, fullName, email },
            { autoCommit: true }
        );
        res.json({ success: true, message: 'User added successfully' });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    } finally {
        if (connection) await connection.close();
    }
});

app.put('/api/users/:id', async (req, res) => {
    const { id } = req.params;
    const { fullName, email } = req.body;
    let connection;
    try {
        connection = await oracledb.getConnection();
        const result = await connection.execute(
            'UPDATE users SET full_name = :fullName, email = :email WHERE id = :id',
            { fullName, email, id },
            { autoCommit: true }
        );
        if (result.rowsAffected > 0) {
            res.json({ success: true, message: 'User updated successfully' });
        } else {
            res.json({ success: false, message: 'User not found' });
        }
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    } finally {
        if (connection) await connection.close();
    }
});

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
        if (result.rowsAffected > 0) {
            res.json({ success: true, message: 'User deleted successfully' });
        } else {
            res.json({ success: false, message: 'User not found' });
        }
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    } finally {
        if (connection) await connection.close();
    }
});

app.get('/api/stats', async (req, res) => {
    let connection;
    try {
        connection = await oracledb.getConnection();
        const result = await connection.execute(
            `SELECT COUNT(*) as total,
                    SUM(CASE WHEN role = 'student' THEN 1 ELSE 0 END) as students,
                    SUM(CASE WHEN role = 'teacher' THEN 1 ELSE 0 END) as teachers
             FROM users`,
            {},
            { outFormat: oracledb.OUT_FORMAT_OBJECT }
        );
        res.json({ 
            success: true, 
            stats: {
                total: result.rows[0].TOTAL,
                students: result.rows[0].STUDENTS,
                teachers: result.rows[0].TEACHERS
            }
        });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    } finally {
        if (connection) await connection.close();
    }
});

initialize().then(() => {
    app.listen(PORT);
});
