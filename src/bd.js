import pg from "pg";
import { DATABASE_URL } from "./config.js";

const { Pool } = pg;

export const conpg = new Pool({
    connectionString: DATABASE_URL,
    ssl: {
        rejectUnauthorized: false
    }
});

conpg.on("connect", () => {
    console.log("Conexión establecida con PostgreSQL");
});

conpg.on("error", (error) => {
    console.error("Error inesperado en PostgreSQL:", error);
});