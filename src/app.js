import express from 'express';
import cors from 'cors';

// Importar rutas
import authRoutes from './routes/auth.routes.js';
import clientesRoutes from './routes/clientes.routes.js';
import productosRoutes from './routes/productos.routes.js';
import pedidosRoutes from './routes/pedidos.routes.js';
const app = express();

// Configuración CORS
const corsOptions = {
    origin: [
        'http://localhost:8100',
        'http://127.0.0.1:8100'
    ],
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
    allowedHeaders: [
        'Content-Type',
        'Authorization'
    ],
    credentials: false
};

// Middlewares
app.use(cors(corsOptions));
app.use(express.json());

// Rutas API
app.use('/api', authRoutes);
app.use('/api', clientesRoutes);
app.use('/api', productosRoutes);
app.use('/api', pedidosRoutes);
 
// Endpoint no encontrado
app.use((req, res) => {
    res.status(404).json({
        message: 'Endpoint not found'
    });
});

export default app;
