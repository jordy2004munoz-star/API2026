import { conpg } from "../bd.js";
//import nuevas 
import { conpg } from "../bd.js";
import cloudinary from "../config/cloudinary.js";
import { Readable } from "node:stream";

const subirACloudinary = (archivo) => {
    return new Promise((resolve, reject) => {
        const stream = cloudinary.uploader.upload_stream(
            {
                folder: "appTienda/productos",
                resource_type: "image"
            },
            (error, resultado) => {
                if (error) {
                    return reject(error);
                }

                resolve(resultado.secure_url);
            }
        );

        Readable.from(archivo.buffer).pipe(stream);
    });
};

export const getProductos = async (req, res) => {
    try {
        const result = await conpg.query(
            "SELECT * FROM productos ORDER BY prod_id"
        );
        return res.json({
            total: result.rowCount,
            data: result.rows
        });
    } catch (error) {
        console.error("Error al listar productos:", error);
        return res.status(500).json({
            message: "Error al consultar productos"
        });
    }
};

export const getProductoXID = async (req, res) => {
    try {
        const result = await conpg.query(
            "SELECT * FROM productos WHERE prod_id = $1",
            [req.params.id]
        );

        if (result.rowCount === 0) {
            return res.status(404).json({
                total: 0,
                message: "Producto no encontrado"
            });
        }

        return res.json({
            total: result.rowCount,
            data: result.rows
        });
    } catch (error) {
        console.error("Error al consultar producto:", error);
        return res.status(500).json({
            message: "Error al consultar el producto"
        });
    }
};

export const postInsertarproducto = async (req, res) => {
    try {
        const {
            prod_codigo,
            prod_nombre,
            prod_stock,
            prod_precio,
            prod_activo
        } = req.body;

        if (
            !prod_codigo ||
            !prod_nombre ||
            prod_stock === undefined ||
            prod_precio === undefined
        ) {
            return res.status(400).json({
                message: "Código, nombre, stock y precio son obligatorios"
            });
        }

        let imagenUrl = req.body.prod_imagen || null;

        // Si se seleccionó una imagen, subirla a Cloudinary.
        if (req.file) {
            imagenUrl = await subirACloudinary(req.file);
        }

        const result = await conpg.query(
            `INSERT INTO productos
                (prod_codigo, prod_nombre, prod_stock, prod_precio,
                 prod_activo, prod_imagen)
             VALUES ($1, $2, $3, $4, $5, $6)
             RETURNING prod_id`,
            [
                prod_codigo,
                prod_nombre,
                Number(prod_stock),
                Number(prod_precio),
                prod_activo === undefined
                    ? true
                    : prod_activo === "false" || prod_activo === false
                        ? false
                        : true,
                imagenUrl
            ]
        );

        return res.status(201).json({
            message: "Producto creado correctamente",
            prod_id: result.rows[0].prod_id,
            prod_imagen: imagenUrl
        });

    } catch (error) {
        console.error("Error al crear producto:", error);

        if (error.code === "23505") {
            return res.status(409).json({
                message: "Ya existe un producto con ese código"
            });
        }

        return res.status(500).json({
            message: "Error al crear el producto"
        });
    }
};

export const putProducto = async (req, res) => {
    try {
        const {
            prod_codigo,
            prod_nombre,
            prod_stock,
            prod_precio,
            prod_activo,
            prod_imagen
        } = req.body;

        const result = await conpg.query(
            `UPDATE productos
             SET prod_codigo = $1,
                 prod_nombre = $2,
                 prod_stock = $3,
                 prod_precio = $4,
                 prod_activo = $5,
                 prod_imagen = $6
             WHERE prod_id = $7
             RETURNING prod_id`,
            [
                prod_codigo,
                prod_nombre,
                prod_stock,
                prod_precio,
                prod_activo,
                prod_imagen ?? null,
                req.params.id
            ]
        );

        if (result.rowCount === 0) {
            return res.status(404).json({
                message: "Producto no encontrado"
            });
        }

        return res.json({
            message: "Producto modificado correctamente"
        });
    } catch (error) {
        console.error("Error al modificar producto:", error);
        if (error.code === "23505") {
            return res.status(409).json({
                message: "Ya existe un producto con ese código"
            });
        }
        return res.status(500).json({
            message: "Error al modificar el producto"
        });
    }
};

export const patchProducto = async (req, res) => {
    try {
        const campos = [
            "prod_codigo",
            "prod_nombre",
            "prod_stock",
            "prod_precio",
            "prod_activo",
            "prod_imagen"
        ];
        const asignaciones = [];
        const valores = [];

        for (const campo of campos) {
            if (Object.prototype.hasOwnProperty.call(req.body, campo)) {
                valores.push(req.body[campo]);
                asignaciones.push(`${campo} = $${valores.length}`);
            }
        }

        if (asignaciones.length === 0) {
            return res.status(400).json({
                message: "No se enviaron campos para actualizar"
            });
        }

        valores.push(req.params.id);

        const result = await conpg.query(
            `UPDATE productos
             SET ${asignaciones.join(", ")}
             WHERE prod_id = $${valores.length}
             RETURNING prod_id`,
            valores
        );

        if (result.rowCount === 0) {
            return res.status(404).json({
                message: "Producto no encontrado"
            });
        }

        return res.json({
            message: "Producto actualizado parcialmente"
        });
    } catch (error) {
        console.error("Error al actualizar producto:", error);
        if (error.code === "23505") {
            return res.status(409).json({
                message: "Ya existe un producto con ese código"
            });
        }
        return res.status(500).json({
            message: "Error al actualizar el producto"
        });
    }
};

export const deleteProducto = async (req, res) => {
    try {
        const result = await conpg.query(
            "DELETE FROM productos WHERE prod_id = $1 RETURNING prod_id",
            [req.params.id]
        );

        if (result.rowCount === 0) {
            return res.status(404).json({
                message: "Producto no encontrado"
            });
        }

        return res.json({
            message: "Producto eliminado correctamente"
        });
    } catch (error) {
        console.error("Error al eliminar producto:", error);
        if (error.code === "23503") {
            return res.status(409).json({
                message: "No se puede eliminar el producto porque está relacionado con pedidos"
            });
        }
        return res.status(500).json({
            message: "Error al eliminar el producto"
        });
    }
};
