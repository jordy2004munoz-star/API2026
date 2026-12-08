import { conpg } from "../bd.js";
import { JWT_SECRET } from "../config.js";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";

export const login = async (req, res) => {
    try {
        const { usuario, clave } = req.body;

        if (!usuario || !clave) {
            return res.status(400).json({
                message: "Ingrese usuario y contraseña"
            });
        }

        if (!JWT_SECRET) {
            console.error("JWT_SECRET no está configurado");
            return res.status(500).json({
                message: "La configuración de autenticación está incompleta"
            });
        }

        const consultaUsuario = await conpg.query(
            `SELECT
                u.usr_id,
                u.usr_usuario,
                u.usr_clave,
                u.usr_nombre,
                u.usr_correo,
                u.usr_activo,
                r.rol_id,
                r.rol_nombre
             FROM usuarios u
             INNER JOIN roles r ON u.rol_id = r.rol_id
             WHERE u.usr_usuario = $1
               AND r.rol_activo = TRUE
             LIMIT 1`,
            [usuario]
        );

        if (consultaUsuario.rows.length === 0) {
            return res.status(401).json({
                message: "Usuario o contraseña incorrectos"
            });
        }

        const user = consultaUsuario.rows[0];

        if (user.usr_activo !== true) {
            return res.status(403).json({
                message: "El usuario se encuentra desactivado"
            });
        }

        const passwordCorrecta = await bcrypt.compare(
            clave,
            user.usr_clave
        );

        if (!passwordCorrecta) {
            return res.status(401).json({
                message: "Usuario o contraseña incorrectos"
            });
        }

        const consultaMenus = await conpg.query(
            `SELECT
                m.men_id,
                m.men_nombre,
                m.men_url,
                m.men_icono,
                m.men_padre,
                m.men_orden,
                rm.rme_ver,
                rm.rme_crear,
                rm.rme_editar,
                rm.rme_eliminar
             FROM roles_menus rm
             INNER JOIN menus m ON rm.men_id = m.men_id
             WHERE rm.rol_id = $1
               AND rm.rme_ver = TRUE
               AND m.men_activo = TRUE
             ORDER BY m.men_orden, m.men_id`,
            [user.rol_id]
        );

        const mapa = {};

        consultaMenus.rows.forEach((menu) => {
            mapa[menu.men_id] = {
                id: menu.men_id,
                nombre: menu.men_nombre,
                url: menu.men_url,
                icono: menu.men_icono,
                padre: menu.men_padre,
                orden: menu.men_orden,
                permisos: {
                    ver: menu.rme_ver,
                    crear: menu.rme_crear,
                    editar: menu.rme_editar,
                    eliminar: menu.rme_eliminar
                },
                hijos: []
            };
        });

        const menuFinal = [];

        consultaMenus.rows.forEach((menu) => {
            const elemento = mapa[menu.men_id];

            if (menu.men_padre !== null && mapa[menu.men_padre]) {
                mapa[menu.men_padre].hijos.push(elemento);
            } else {
                menuFinal.push(elemento);
            }
        });

        const token = jwt.sign(
            {
                id: user.usr_id,
                usuario: user.usr_usuario,
                rol_id: user.rol_id,
                rol: user.rol_nombre
            },
            JWT_SECRET,
            { expiresIn: "8h" }
        );

        return res.status(200).json({
            message: "Inicio de sesión exitoso",
            token,
            usuario: {
                id: user.usr_id,
                usuario: user.usr_usuario,
                nombre: user.usr_nombre,
                correo: user.usr_correo,
                rol_id: user.rol_id,
                rol: user.rol_nombre
            },
            menu: menuFinal
        });
    } catch (error) {
        console.error("Error en login:", error);
        return res.status(500).json({
            message: "Error al iniciar sesión"
        });
    }
};
