
import { conmysql } from "../bd.js";

// ==========================================
// GET: LISTAR TODOS LOS PEDIDOS
// ==========================================
export const getPedidos = async (req, res) => {
    try {
        const { estado } = req.query;

        let sql = `
            SELECT
                p.*,
                c.cli_nombre,
                u.usr_nombre,
                (
                    SELECT COALESCE(SUM(d.det_subtotal), 0)
                    FROM pedidos_detalle d
                    WHERE d.ped_id = p.ped_id
                ) AS total,
                (
                    SELECT COUNT(*)
                    FROM pedidos_detalle d
                    WHERE d.ped_id = p.ped_id
                ) AS cantidad_productos
            FROM pedidos p
            INNER JOIN clientes c ON p.cli_id = c.cli_id
            INNER JOIN usuarios u ON p.usr_id = u.usr_id
        `;

        const params = [];

        if (estado) {
            const estadosValidos = [
                "PENDIENTE",
                "APROBADO",
                "ENTREGADO",
                "ANULADO"
            ];

            if (!estadosValidos.includes(estado)) {
                return res.status(400).json({
                    message: "Estado de pedido no válido"
                });
            }

            sql += " WHERE p.ped_estado = ?";
            params.push(estado);
        }

        sql += " ORDER BY p.ped_fecha DESC";

        const [result] = await conmysql.query(sql, params);

        return res.json({
            total: result.length,
            data: result
        });

    } catch (error) {
        console.error("Error al listar pedidos:", error);

        return res.status(500).json({
            message: "Error al consultar los pedidos"
        });
    }
};


// ==========================================
// GET: CONSULTAR PEDIDO POR ID
// ==========================================
export const getPedidoXID = async (req, res) => {
    try {
        const { id } = req.params;

        const [pedidos] = await conmysql.query(`
            SELECT
                p.*,
                c.cli_nombre,
                c.cli_identificacion,
                c.cli_telefono,
                c.cli_correo,
                u.usr_nombre,
                (
                    SELECT COALESCE(SUM(d.det_subtotal), 0)
                    FROM pedidos_detalle d
                    WHERE d.ped_id = p.ped_id
                ) AS total
            FROM pedidos p
            INNER JOIN clientes c ON p.cli_id = c.cli_id
            INNER JOIN usuarios u ON p.usr_id = u.usr_id
            WHERE p.ped_id = ?
        `, [id]);

        if (pedidos.length === 0) {
            return res.status(404).json({
                message: "Pedido no encontrado"
            });
        }

        const [detalles] = await conmysql.query(`
            SELECT
                d.det_id,
                d.ped_id,
                d.prod_id,
                pr.prod_codigo,
                pr.prod_nombre,
                d.det_cantidad,
                d.det_precio,
                d.det_subtotal
            FROM pedidos_detalle d
            INNER JOIN productos pr ON d.prod_id = pr.prod_id
            WHERE d.ped_id = ?
        `, [id]);

        return res.json({
            data: {
                ...pedidos[0],
                detalles
            }
        });

    } catch (error) {
        console.error("Error al consultar pedido:", error);

        return res.status(500).json({
            message: "Error al consultar el pedido"
        });
    }
};


// ==========================================
// POST: REGISTRAR UN NUEVO PEDIDO
// ==========================================
export const postPedido = async (req, res) => {
    const conexion = await conmysql.getConnection();

    try {
        const { cli_id, ped_observacion, detalles } = req.body;

        // Validaciones iniciales
        if (!cli_id || !Array.isArray(detalles) || detalles.length === 0) {
            return res.status(400).json({
                message: "Debe seleccionar un cliente y agregar productos"
            });
        }

        // El usuario se obtiene del JWT, no del formulario
        const usr_id = req.usuario.id;

        // Combinar productos repetidos
        const productos = new Map();

        for (const item of detalles) {
            const prod_id = Number(item.prod_id);
            const cantidad = Number(item.det_cantidad);

            if (
                !Number.isInteger(prod_id) ||
                prod_id <= 0 ||
                !Number.isInteger(cantidad) ||
                cantidad <= 0
            ) {
                return res.status(400).json({
                    message: "Los productos y cantidades deben ser válidos"
                });
            }

            productos.set(
                prod_id,
                (productos.get(prod_id) || 0) + cantidad
            );
        }

        await conexion.beginTransaction();

        // Verificar cliente
        const [clientes] = await conexion.query(
            `SELECT cli_id FROM clientes
             WHERE cli_id = ? AND cli_activo = 1`,
            [cli_id]
        );

        if (clientes.length === 0) {
            await conexion.rollback();

            return res.status(404).json({
                message: "Cliente no encontrado o inactivo"
            });
        }

        // Verificar productos y obtener precios reales
        const detallesPedido = [];

        for (const [prod_id, cantidad] of productos) {
            const [productosBD] = await conexion.query(
                `SELECT prod_id, prod_nombre, prod_precio,
                        prod_stock, prod_activo
                 FROM productos
                 WHERE prod_id = ?`,
                [prod_id]
            );

            if (
                productosBD.length === 0 ||
                productosBD[0].prod_activo !== 1
            ) {
                await conexion.rollback();

                return res.status(404).json({
                    message: `El producto ${prod_id} no existe o está inactivo`
                });
            }

            const producto = productosBD[0];

            if (producto.prod_stock < cantidad) {
                await conexion.rollback();

                return res.status(400).json({
                    message: `Stock insuficiente para ${producto.prod_nombre}`,
                    stock_disponible: producto.prod_stock,
                    cantidad_solicitada: cantidad
                });
            }

            detallesPedido.push({
                prod_id,
                cantidad,
                precio: producto.prod_precio
            });
        }

        // Generar número de pedido
        const ped_numero = `PED-${Date.now()}`;

        // Insertar cabecera
        const [pedido] = await conexion.query(
            `INSERT INTO pedidos
                (ped_numero, cli_id, usr_id, ped_observacion)
             VALUES (?, ?, ?, ?)`,
            [
                ped_numero,
                cli_id,
                usr_id,
                ped_observacion || null
            ]
        );

        const ped_id = pedido.insertId;

        // Insertar detalles
        for (const detalle of detallesPedido) {
            await conexion.query(
                `INSERT INTO pedidos_detalle
                    (ped_id, prod_id, det_cantidad, det_precio)
                 VALUES (?, ?, ?, ?)`,
                [
                    ped_id,
                    detalle.prod_id,
                    detalle.cantidad,
                    detalle.precio
                ]
            );
        }

        await conexion.commit();

        return res.status(201).json({
            message: "Pedido registrado correctamente",
            data: {
                ped_id,
                ped_numero,
                ped_estado: "PENDIENTE",
                total_productos: detallesPedido.length
            }
        });

    } catch (error) {
        await conexion.rollback();

        console.error("Error al registrar pedido:", error);

        return res.status(500).json({
            message: "Error al registrar el pedido"
        });

    } finally {
        conexion.release();
    }
};


// ==========================================
// PATCH: CAMBIAR ESTADO DEL PEDIDO
// ==========================================
export const patchEstadoPedido = async (req, res) => {
    const conexion = await conmysql.getConnection();

    try {
        const { id } = req.params;
        const { ped_estado } = req.body;

        const estadosValidos = [
            "APROBADO",
            "ENTREGADO",
            "ANULADO"
        ];

        if (!estadosValidos.includes(ped_estado)) {
            return res.status(400).json({
                message: "Estado solicitado no válido"
            });
        }

        await conexion.beginTransaction();

        // Bloquear el pedido durante la operación
        const [pedidos] = await conexion.query(
            `SELECT ped_id, ped_estado
             FROM pedidos
             WHERE ped_id = ?
             FOR UPDATE`,
            [id]
        );

        if (pedidos.length === 0) {
            await conexion.rollback();

            return res.status(404).json({
                message: "Pedido no encontrado"
            });
        }

        const pedido = pedidos[0];
        const estadoActual = pedido.ped_estado;

        // Validar transiciones
        const transiciones = {
            PENDIENTE: ["APROBADO", "ANULADO"],
            APROBADO: ["ENTREGADO", "ANULADO"],
            ENTREGADO: [],
            ANULADO: []
        };

        if (!transiciones[estadoActual].includes(ped_estado)) {
            await conexion.rollback();

            return res.status(400).json({
                message: `No se puede cambiar de ${estadoActual} a ${ped_estado}`
            });
        }

        // Consultar detalles del pedido
        const [detalles] = await conexion.query(
            `SELECT prod_id, det_cantidad
             FROM pedidos_detalle
             WHERE ped_id = ?`,
            [id]
        );

        // Al aprobar, descontar stock
        if (ped_estado === "APROBADO") {

            for (const detalle of detalles) {

                const [productos] = await conexion.query(
                    `SELECT prod_stock, prod_nombre
                     FROM productos
                     WHERE prod_id = ?
                     FOR UPDATE`,
                    [detalle.prod_id]
                );

                if (
                    productos.length === 0 ||
                    productos[0].prod_stock < detalle.det_cantidad
                ) {
                    await conexion.rollback();

                    return res.status(400).json({
                        message: `Stock insuficiente para el producto ${detalle.prod_id}`
                    });
                }

                await conexion.query(
                    `UPDATE productos
                     SET prod_stock = prod_stock - ?
                     WHERE prod_id = ?`,
                    [detalle.det_cantidad, detalle.prod_id]
                );
            }
        }

        // Si se anula un pedido aprobado, devolver stock
        if (
            ped_estado === "ANULADO" &&
            estadoActual === "APROBADO"
        ) {
            for (const detalle of detalles) {
                await conexion.query(
                    `UPDATE productos
                     SET prod_stock = prod_stock + ?
                     WHERE prod_id = ?`,
                    [detalle.det_cantidad, detalle.prod_id]
                );
            }
        }

        // Actualizar estado
        await conexion.query(
            `UPDATE pedidos
             SET ped_estado = ?
             WHERE ped_id = ?`,
            [ped_estado, id]
        );

        await conexion.commit();

        return res.json({
            message: "Estado del pedido actualizado correctamente",
            data: {
                ped_id: Number(id),
                estado_anterior: estadoActual,
                estado_actual: ped_estado
            }
        });

    } catch (error) {
        await conexion.rollback();

        console.error("Error al cambiar estado:", error);

        return res.status(500).json({
            message: "Error al actualizar el estado del pedido"
        });

    } finally {
        conexion.release();
    }
};


// ==========================================
// DELETE: ELIMINAR PEDIDO PENDIENTE
// ==========================================
export const deletePedido = async (req, res) => {
    try {
        const { id } = req.params;

        const [result] = await conmysql.query(
            `DELETE FROM pedidos
             WHERE ped_id = ?
             AND ped_estado = 'PENDIENTE'`,
            [id]
        );

        if (result.affectedRows === 0) {
            return res.status(404).json({
                message: "Pedido no encontrado o no se puede eliminar porque ya fue procesado"
            });
        }

        return res.json({
            message: "Pedido eliminado correctamente"
        });

    } catch (error) {
        console.error("Error al eliminar pedido:", error);

        return res.status(500).json({
            message: "Error al eliminar el pedido"
        });
    }
};
