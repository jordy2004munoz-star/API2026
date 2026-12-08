import jwt from "jsonwebtoken";
import { JWT_SECRET } from "../config.js";

export const verificarToken = (req, res, next) => {
    try {
        const authorization = req.headers.authorization;

        if (!authorization || !authorization.startsWith("Bearer ")) {
            return res.status(401).json({
                message: "No se proporcionó un token Bearer"
            });
        }

        if (!JWT_SECRET) {
            console.error("JWT_SECRET no está configurado");
            return res.status(500).json({
                message: "La configuración de autenticación está incompleta"
            });
        }

        const token = authorization.substring(7);
        const decoded = jwt.verify(token, JWT_SECRET);

        req.usuario = decoded;
        return next();
    } catch (error) {
        return res.status(401).json({
            message: "Token inválido o expirado"
        });
    }
};
