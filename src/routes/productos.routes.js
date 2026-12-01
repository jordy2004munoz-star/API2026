import { Router } from "express"
import { getProductos, getProductoXID, postInsertarproducto, putProducto, patchProducto, deleteProducto } from '../controladores/productosCtrl.js';

const router=Router();

router.get('/productos',getProductos)
router.get('/productos/:id',getProductoXID)
router.post('/productos', postInsertarproducto);
router.put('/productos/:id', putProducto);
router.put('/productos/:id', patchProducto);
router.delete('/productos/:id', deleteProducto);


export default router;