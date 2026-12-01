
import { conmysql } from '../bd.js';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';

// LOGIN
export const login = async (req, res) => {
    try {
        const { usuario, clave } = req.body;

        if (!usuario || !clave) {
            return res.status(400).json({
                message: 'Ingrese usuario y contraseña'
            });
        }

        // 1. Buscar usuario y rol
        const [usuarios] = await conmysql.query(`
            SELECT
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
            WHERE u.usr_usuario = ?
            AND r.rol_activo = 1
            LIMIT 1
        `, [usuario]);

        if (usuarios.length === 0) {
            return res.status(401).json({
                message: 'Usuario o contraseña incorrectos'
            });
        }

        const user = usuarios[0];

        // 2. Verificar si está activo
        if (user.usr_activo !== 1) {
            return res.status(403).json({
                message: 'El usuario se encuentra desactivado'
            });
        }

        // 3. Comparar contraseña
        const passwordCorrecta = await bcrypt.compare(
            clave,
            user.usr_clave
        );

        if (!passwordCorrecta) {
            return res.status(401).json({
                message: 'Usuario o contraseña incorrectos'
            });
        }

        // 4. Consultar los menús permitidos para su rol
        const [menus] = await conmysql.query(`
            SELECT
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
            INNER JOIN menus m
                ON rm.men_id = m.men_id
            WHERE rm.rol_id = ?
              AND rm.rme_ver = 1
              AND m.men_activo = 1
            ORDER BY m.men_orden, m.men_id
        `, [user.rol_id]);

        // 5. Construir menú jerárquico
        const mapa = {};

        menus.forEach(menu => {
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

        menus.forEach(menu => {
            const elemento = mapa[menu.men_id];

            if (
                menu.men_padre !== null &&
                mapa[menu.men_padre]
            ) {
                mapa[menu.men_padre].hijos.push(elemento);
            } else {
                menuFinal.push(elemento);
            }
        });

        // 6. Generar token
        const token = jwt.sign(
            {
                id: user.usr_id,
                usuario: user.usr_usuario,
                rol_id: user.rol_id,
                rol: user.rol_nombre
            },
            process.env.JWT_SECRET,
            { expiresIn: '8h' }
        );

        // 7. Respuesta
        return res.status(200).json({
            message: 'Inicio de sesión exitoso',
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
        console.error('Error en login:', error);

        return res.status(500).json({
            message: 'Error al iniciar sesión',
            error: error.message
        });
    }
};
