import { Router } from "express"
import {getClientes,getClientesXID,postInsertarcliente,putcliente,patchcliente,deletecliente} from '../controladores/clientesCtrl.js'
import { verificarToken } from '../middlewares/auth.middleware.js'

const router=Router();

// Todas las rutas de clientes requieren token JWT (Authorization: Bearer <token>)
router.get('/clientes', verificarToken, getClientes)
router.get('/clientes/:id', verificarToken, getClientesXID);
router.post('/clientes', verificarToken, postInsertarcliente);
router.put('/clientes/:id', verificarToken, putcliente);
router.patch('/clientes/:id', verificarToken, patchcliente);
router.delete('/clientes/:id', verificarToken, deletecliente);

export default router;