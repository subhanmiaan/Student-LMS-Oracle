const oracledb = require('oracledb');

 1. HARDCODED Credentials (No variables, no secrets)
const user = FAHEEM_APP;
const password = oracle123;
 ⚠️ REPLACE 'ORCLPDB' BELOW WITH EXACTLY WHAT 'lsnrctl status' SHOWED YOU
const connectString = localhost1521ORCLPDB; 

async function checkConnection() {
    console.log(--- DEBUG START ---);
    console.log(`Trying to connect as user  [${user}]`);
    console.log(`Using password             [${password}]`);
    console.log(`Connecting to              [${connectString}]`);
    
    try {
        const connection = await oracledb.getConnection({ user, password, connectString });
        console.log(✅ SUCCESS! Connected to database.);
        
         Let's ask the DB where we are
        const result = await connection.execute(`SELECT sys_context('userenv','con_name') AS DB_CONTAINER FROM dual`);
        console.log(`You are inside container   ${result.rows[0].DB_CONTAINER}`);
        
        await connection.close();
    } catch (err) {
        console.log(❌ FAILED.);
        console.log(Error Message, err.message);
    }
    console.log(--- DEBUG END ---);
}

checkConnection();