import express from "express";
import cors from "cors";

import authRoutes from "./routes/auth.routes.js";
import clientesRoutes from "./routes/clientes.routes.js";
import productosRoutes from "./routes/productos.routes.js";
import pedidosRoutes from "./routes/pedidos.routes.js";

const app = express();

const corsOptions = {
    origin: [
        "http://localhost:8100",
        "http://127.0.0.1:8100",
        "capacitor://localhost",
        "http://localhost",
        "https://localhost"
    ],
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
    credentials: false
};

app.use(cors(corsOptions));
app.use(express.json());

app.get("/", (req, res) => {
    res.json({
        message: "API2026 funcionando correctamente"
    });
});

app.get("/api/health", (req, res) => {
    res.json({
        status: "ok",
        message: "API disponible"
    });
});

app.use("/api", authRoutes);
app.use("/api", clientesRoutes);
app.use("/api", productosRoutes);
app.use("/api", pedidosRoutes);

app.use((req, res) => {
    res.status(404).json({
        message: "Endpoint not found"
    });
});

export default app;
