import { conpg } from "../bd.js";

export const getClientes = async (req, res) => {
    try {
        const result = await conpg.query(
            "SELECT * FROM clientes ORDER BY cli_id"
        );

        return res.json({
            total: result.rowCount,
            data: result.rows
        });
    } catch (error) {
        console.error("Error al listar clientes:", error);
        return res.status(500).json({
            message: "Error al consultar los clientes"
        });
    }
};

export const getClientesXID = async (req, res) => {
    try {
        const result = await conpg.query(
            "SELECT * FROM clientes WHERE cli_id = $1",
            [req.params.id]
        );

        if (result.rowCount === 0) {
            return res.status(404).json({
                total: 0,
                message: "Cliente no encontrado"
            });
        }

        return res.json({
            total: result.rowCount,
            data: result.rows
        });
    } catch (error) {
        console.error("Error al consultar cliente:", error);
        return res.status(500).json({
            message: "Error al consultar el cliente"
        });
    }
};

export const postInsertarcliente = async (req, res) => {
    try {
        const {
            cli_identificacion,
            cli_nombre,
            cli_telefono,
            cli_correo,
            cli_direccion,
            cli_pais,
            cli_ciudad
        } = req.body;

        if (!cli_identificacion || !cli_nombre) {
            return res.status(400).json({
                message: "La identificación y el nombre son obligatorios"
            });
        }

        const result = await conpg.query(
            `INSERT INTO clientes
                (cli_identificacion, cli_nombre, cli_telefono, cli_correo,
                 cli_direccion, cli_pais, cli_ciudad)
             VALUES ($1, $2, $3, $4, $5, $6, $7)
             RETURNING cli_id`,
            [
                cli_identificacion,
                cli_nombre,
                cli_telefono ?? null,
                cli_correo ?? null,
                cli_direccion ?? null,
                cli_pais ?? "Ecuador",
                cli_ciudad ?? null
            ]
        );

        return res.status(201).json({
            message: "Cliente creado correctamente",
            cli_id: result.rows[0].cli_id
        });
    } catch (error) {
        console.error("Error al crear cliente:", error);
        if (error.code === "23505") {
            return res.status(409).json({
                message: "Ya existe un cliente con esa identificación"
            });
        }
        return res.status(500).json({
            message: "Error al crear el cliente"
        });
    }
};

export const putcliente = async (req, res) => {
    try {
        const { id } = req.params;
        const {
            cli_identificacion,
            cli_nombre,
            cli_telefono,
            cli_correo,
            cli_direccion,
            cli_pais,
            cli_ciudad
        } = req.body;

        const result = await conpg.query(
            `UPDATE clientes
             SET cli_identificacion = $1,
                 cli_nombre = $2,
                 cli_telefono = $3,
                 cli_correo = $4,
                 cli_direccion = $5,
                 cli_pais = $6,
                 cli_ciudad = $7
             WHERE cli_id = $8
             RETURNING cli_id`,
            [
                cli_identificacion,
                cli_nombre,
                cli_telefono ?? null,
                cli_correo ?? null,
                cli_direccion ?? null,
                cli_pais ?? "Ecuador",
                cli_ciudad ?? null,
                id
            ]
        );

        if (result.rowCount === 0) {
            return res.status(404).json({
                message: "Cliente no encontrado"
            });
        }

        return res.json({
            message: "Cliente modificado correctamente"
        });
    } catch (error) {
        console.error("Error al modificar cliente:", error);
        if (error.code === "23505") {
            return res.status(409).json({
                message: "Ya existe un cliente con esa identificación"
            });
        }
        return res.status(500).json({
            message: "Error al modificar el cliente"
        });
    }
};

export const patchcliente = async (req, res) => {
    try {
        const { id } = req.params;
        const campos = [
            "cli_identificacion",
            "cli_nombre",
            "cli_telefono",
            "cli_correo",
            "cli_direccion",
            "cli_pais",
            "cli_ciudad"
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

        valores.push(id);

        const result = await conpg.query(
            `UPDATE clientes
             SET ${asignaciones.join(", ")}
             WHERE cli_id = $${valores.length}
             RETURNING cli_id`,
            valores
        );

        if (result.rowCount === 0) {
            return res.status(404).json({
                message: "Cliente no encontrado"
            });
        }

        return res.json({
            message: "Cliente actualizado parcialmente"
        });
    } catch (error) {
        console.error("Error al actualizar cliente:", error);
        if (error.code === "23505") {
            return res.status(409).json({
                message: "Ya existe un cliente con esa identificación"
            });
        }
        return res.status(500).json({
            message: "Error al actualizar el cliente"
        });
    }
};

export const deletecliente = async (req, res) => {
    try {
        const result = await conpg.query(
            "DELETE FROM clientes WHERE cli_id = $1 RETURNING cli_id",
            [req.params.id]
        );

        if (result.rowCount === 0) {
            return res.status(404).json({
                message: "Cliente no encontrado"
            });
        }

        return res.json({
            message: "Cliente eliminado correctamente"
        });
    } catch (error) {
        console.error("Error al eliminar cliente:", error);
        if (error.code === "23503") {
            return res.status(409).json({
                message: "No se puede eliminar el cliente porque tiene pedidos relacionados"
            });
        }
        return res.status(500).json({
            message: "Error al eliminar el cliente"
        });
    }
};
