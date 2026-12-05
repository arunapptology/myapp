const { Client } = require("pg");

const client = new Client({
  host: "127.0.0.1",
  port: 5432,
  user: "postgres",
  password: "postgres",
  database: "appdb",
  ssl: false,
});

async function test() {
  try {
    await client.connect();

    console.log("SUCCESS: PostgreSQL Connected!");

    const result = await client.query(
      "SELECT current_database(), current_user",
    );

    console.log(result.rows);
  } catch (error) {
    console.log("FAILED:", error.message);
  } finally {
    await client.end();
  }
}

test();
