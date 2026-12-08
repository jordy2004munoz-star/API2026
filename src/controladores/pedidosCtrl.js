import { conpg } from "../bd.js";

// LISTAR PEDIDOS
export const getPedidos = async (req, res) => {
    try {
        const { estado } = req.query;
        const estadosValidos = ["PENDIENTE", "APROBADO", "ENTREGADO", "ANULADO"];

        if (estado && !estadosValidos.includes(estado)) {
            return res.status(400).json({
                message: "Estado de pedido no válido"
            });
        }

        const valores = [];
        let filtro = "";

        if (estado) {
            valores.push(estado);
            filtro = `WHERE p.ped_estado = $${valores.length}`;
        }

        const result = await conpg.query(
            `SELECT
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
             ${filtro}
             ORDER BY p.ped_fecha DESC`,
            valores
        );

        return res.json({
            total: result.rowCount,
            data: result.rows
        });
    } catch (error) {
        console.error("Error al listar pedidos:", error);
        return res.status(500).json({
            message: "Error al consultar los pedidos"
        });
    }
};

// CONSULTAR PEDIDO POR ID
export const getPedidoXID = async (req, res) => {
    try {
        const { id } = req.params;

        const pedidoResult = await conpg.query(
            `SELECT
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
             WHERE p.ped_id = $1`,
            [id]
        );

        if (pedidoResult.rowCount === 0) {
            return res.status(404).json({
                message: "Pedido no encontrado"
            });
        }

        const detallesResult = await conpg.query(
            `SELECT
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
             WHERE d.ped_id = $1
             ORDER BY d.det_id`,
            [id]
        );

        return res.json({
            data: {
                ...pedidoResult.rows[0],
                detalles: detallesResult.rows
            }
        });
    } catch (error) {
        console.error("Error al consultar pedido:", error);
        return res.status(500).json({
            message: "Error al consultar el pedido"
        });
    }
};

// REGISTRAR PEDIDO CON TRANSACCIÓN
export const postPedido = async (req, res) => {
    const { cli_id, ped_observacion, detalles } = req.body;

    if (!cli_id || !Array.isArray(detalles) || detalles.length === 0) {
        return res.status(400).json({
            message: "Debe seleccionar un cliente y agregar productos"
        });
    }

    const usr_id = req.usuario?.id;
    if (!usr_id) {
        return res.status(401).json({
            message: "No se pudo identificar al usuario del token"
        });
    }

    const productosSolicitados = new Map();

    for (const item of detalles) {
        const prod_id = Number(item.prod_id);
        const cantidad = Number(item.det_cantidad);

        if (!Number.isInteger(prod_id) || prod_id <= 0 ||
            !Number.isInteger(cantidad) || cantidad <= 0) {
            return res.status(400).json({
                message: "Los productos y cantidades deben ser válidos"
            });
        }

        productosSolicitados.set(
            prod_id,
            (productosSolicitados.get(prod_id) || 0) + cantidad
        );
    }

    const client = await conpg.connect();

    try {
        await client.query("BEGIN");

        const clienteResult = await client.query(
            `SELECT cli_id FROM clientes
             WHERE cli_id = $1 AND cli_activo = TRUE`,
            [cli_id]
        );

        if (clienteResult.rowCount === 0) {
            await client.query("ROLLBACK");
            return res.status(404).json({
                message: "Cliente no encontrado o inactivo"
            });
        }

        const detallesPedido = [];

        for (const [prod_id, cantidad] of productosSolicitados) {
            const productoResult = await client.query(
                `SELECT prod_id, prod_nombre, prod_precio, prod_stock, prod_activo
                 FROM productos
                 WHERE prod_id = $1
                 FOR UPDATE`,
                [prod_id]
            );

            if (productoResult.rowCount === 0 ||
                productoResult.rows[0].prod_activo !== true) {
                await client.query("ROLLBACK");
                return res.status(404).json({
                    message: `El producto ${prod_id} no existe o está inactivo`
                });
            }

            const producto = productoResult.rows[0];

            if (Number(producto.prod_stock) < cantidad) {
                await client.query("ROLLBACK");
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

        const ped_numero = `PED-${Date.now()}`;

        const pedidoResult = await client.query(
            `INSERT INTO pedidos
                (ped_numero, cli_id, usr_id, ped_observacion)
             VALUES ($1, $2, $3, $4)
             RETURNING ped_id`,
            [ped_numero, cli_id, usr_id, ped_observacion || null]
        );

        const ped_id = pedidoResult.rows[0].ped_id;

        for (const detalle of detallesPedido) {
            await client.query(
                `INSERT INTO pedidos_detalle
                    (ped_id, prod_id, det_cantidad, det_precio)
                 VALUES ($1, $2, $3, $4)`,
                [ped_id, detalle.prod_id, detalle.cantidad, detalle.precio]
            );
        }

        await client.query("COMMIT");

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
        await client.query("ROLLBACK");
        console.error("Error al registrar pedido:", error);
        return res.status(500).json({
            message: "Error al registrar el pedido"
        });
    } finally {
        client.release();
    }
};

// CAMBIAR ESTADO Y ACTUALIZAR STOCK
export const patchEstadoPedido = async (req, res) => {
    const { id } = req.params;
    const { ped_estado } = req.body;

    const estadosValidos = ["APROBADO", "ENTREGADO", "ANULADO"];

    if (!estadosValidos.includes(ped_estado)) {
        return res.status(400).json({
            message: "Estado solicitado no válido"
        });
    }

    const client = await conpg.connect();

    try {
        await client.query("BEGIN");

        const pedidoResult = await client.query(
            `SELECT ped_id, ped_estado
             FROM pedidos
             WHERE ped_id = $1
             FOR UPDATE`,
            [id]
        );

        if (pedidoResult.rowCount === 0) {
            await client.query("ROLLBACK");
            return res.status(404).json({
                message: "Pedido no encontrado"
            });
        }

        const pedido = pedidoResult.rows[0];
        const estadoActual = pedido.ped_estado;

        const transiciones = {
            PENDIENTE: ["APROBADO", "ANULADO"],
            APROBADO: ["ENTREGADO", "ANULADO"],
            ENTREGADO: [],
            ANULADO: []
        };

        if (!transiciones[estadoActual]?.includes(ped_estado)) {
            await client.query("ROLLBACK");
            return res.status(400).json({
                message: `No se puede cambiar de ${estadoActual} a ${ped_estado}`
            });
        }

        const detallesResult = await client.query(
            `SELECT prod_id, det_cantidad
             FROM pedidos_detalle
             WHERE ped_id = $1`,
            [id]
        );

        if (ped_estado === "APROBADO") {
            for (const detalle of detallesResult.rows) {
                const productoResult = await client.query(
                    `SELECT prod_stock, prod_nombre
                     FROM productos
                     WHERE prod_id = $1
                     FOR UPDATE`,
                    [detalle.prod_id]
                );

                if (productoResult.rowCount === 0 ||
                    Number(productoResult.rows[0].prod_stock) < Number(detalle.det_cantidad)) {
                    await client.query("ROLLBACK");
                    return res.status(400).json({
                        message: `Stock insuficiente para el producto ${detalle.prod_id}`
                    });
                }

                await client.query(
                    `UPDATE productos
                     SET prod_stock = prod_stock - $1
                     WHERE prod_id = $2`,
                    [detalle.det_cantidad, detalle.prod_id]
                );
            }
        }

        if (ped_estado === "ANULADO" && estadoActual === "APROBADO") {
            for (const detalle of detallesResult.rows) {
                await client.query(
                    `UPDATE productos
                     SET prod_stock = prod_stock + $1
                     WHERE prod_id = $2`,
                    [detalle.det_cantidad, detalle.prod_id]
                );
            }
        }

        await client.query(
            `UPDATE pedidos
             SET ped_estado = $1
             WHERE ped_id = $2`,
            [ped_estado, id]
        );

        await client.query("COMMIT");

        return res.json({
            message: "Estado del pedido actualizado correctamente",
            data: {
                ped_id: Number(id),
                estado_anterior: estadoActual,
                estado_actual: ped_estado
            }
        });
    } catch (error) {
        await client.query("ROLLBACK");
        console.error("Error al cambiar estado:", error);
        return res.status(500).json({
            message: "Error al actualizar el estado del pedido"
        });
    } finally {
        client.release();
    }
};

// ELIMINAR PEDIDO PENDIENTE
export const deletePedido = async (req, res) => {
    try {
        const result = await conpg.query(
            `DELETE FROM pedidos
             WHERE ped_id = $1
               AND ped_estado = 'PENDIENTE'
             RETURNING ped_id`,
            [req.params.id]
        );

        if (result.rowCount === 0) {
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
