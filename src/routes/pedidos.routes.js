
import { Router } from "express";

import {
    getPedidos,
    getPedidoXID,
    postPedido,
    patchEstadoPedido,
    deletePedido
} from "../controladores/pedidosCtrl.js";

import { verificarToken } from "../middlewares/auth.middleware.js";

const router = Router();

// Todas las rutas de pedidos requieren autenticación
router.use(verificarToken);

// GET
router.get("/pedidos", getPedidos);
router.get("/pedidos/:id", getPedidoXID);

// POST
router.post("/pedidos", postPedido);

// PATCH
router.patch("/pedidos/:id/estado", patchEstadoPedido);

// DELETE
router.delete("/pedidos/:id", deletePedido);

export default router;
