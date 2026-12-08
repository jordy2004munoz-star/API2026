import { Router } from "express";
import {
    getProductos,
    getProductoXID,
    postInsertarproducto,
    putProducto,
    patchProducto,
    deleteProducto
} from "../controladores/productosCtrl.js";
import { verificarToken } from "../middlewares/auth.middleware.js";

const router = Router();

// Las consultas de productos son públicas para permitir mostrar el catálogo.
// Las operaciones de escritura requieren autenticación.
router.get("/productos", getProductos);
router.get("/productos/:id", getProductoXID);
router.post("/productos", verificarToken, postInsertarproducto);
router.put("/productos/:id", verificarToken, putProducto);
router.patch("/productos/:id", verificarToken, patchProducto);
router.delete("/productos/:id", verificarToken, deleteProducto);

export default router;
