import { Router } from "express";
import multer from "multer";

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

const almacenamiento = multer.memoryStorage();

const subirImagen = multer({
    storage: almacenamiento,
    limits: {
        fileSize: 5 * 1024 * 1024 // 5 MB
    },
    fileFilter: (req, file, callback) => {
        if (!file.mimetype.startsWith("image/")) {
            return callback(new Error("Solo se permiten imágenes"));
        }

        callback(null, true);
    }
});

// Consultas públicas para el catálogo.
router.get("/productos", getProductos);
router.get("/productos/:id", getProductoXID);

// Registrar producto con imagen opcional.
router.post(
    "/productos",
    verificarToken,
    subirImagen.single("prod_imagen"),
    postInsertarproducto
);

router.put("/productos/:id", verificarToken, putProducto);
router.patch("/productos/:id", verificarToken, patchProducto);
router.delete("/productos/:id", verificarToken, deleteProducto);

export default router;