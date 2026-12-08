import app from "./app.js";
import { PORT } from "./config.js";
import { conpg } from "./bd.js";

const port = Number(PORT) || 3000;

const iniciarServidor = async () => {
    try {
        await conpg.query("SELECT 1");
        console.log("Conexión con PostgreSQL verificada");

        app.listen(port, "0.0.0.0", () => {
            console.log(`API2026 escuchando en el puerto ${port}`);
        });
    } catch (error) {
        console.error("No se pudo conectar con PostgreSQL:", error.message);
        process.exit(1);
    }
};

iniciarServidor();
