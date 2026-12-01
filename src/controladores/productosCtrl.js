import { conmysql } from "../bd.js"

//listar los productos "select * from productos"
export const getProductos=async (req,res)=>{
        try {
            const [result]= await conmysql.query('select * from productos')
            res.json({
                total: result.length,
                data:result
            });
    } catch (error) {
        return res.status(500).json({message:"Error al consultar productos"})
    }
    }

// buscar por id
export const getProductoXID = async (req, res) => {
    try {
        const [result] = await conmysql.query(
            'SELECT * FROM productos WHERE prod_id = ?', [req.params.id]
        );     
        if (result.length <= 0) {
            return res.status(404).json({
                total: result.length,
                message: "producto no encontrado"
            });
        }
        res.json({
            total: result.length,
            data: result
        });
    } catch (error) {
        console.error(error); // Agrega un log del error
        return res.status(500).json({ message: "Error en el servidor" });
    }
};


//post insertar un cliente
export const postInsertarproducto= async(req,res)=>{
    try {
         const {prod_codigo,prod_nombre,prod_stock,prod_precio,prod_activo,prod_imagen}=req.body
         //console.log(req.body)
         const [result]= await conmysql.query(
            'insert into productos(prod_codigo,prod_nombre,prod_stock,prod_precio,prod_activo,prod_imagen) values (?,?,?,?,?,?)',
            [prod_codigo,prod_nombre,prod_stock,prod_precio,prod_activo,prod_imagen]
         )
         res.send({prod_id:result.insertId})

    } catch (error) {
        return res.status(500).json({message:"Error en el servidor"});
    }
}

//put cliente
export const putProducto= async(req,res)=>{
    try {
         const {id}=req.params
         console.log(id)
         const {prod_codigo,prod_nombre,prod_stock,prod_precio,prod_activo,prod_imagen}=req.body
         console.log(req.body)
         const [result]= await conmysql.query(
            'update productos set prod_codigo=?,prod_nombre=?,prod_stock=?,prod_precio=?,prod_activo=?,prod_imagen=? where prod_id=? ',
            [prod_codigo,prod_nombre,prod_stock,prod_precio,prod_activo,prod_imagen,id]
         )
         res.send({message: "producto modificado"})

    } catch (error) {
        return res.status(500).json({message:"Error en el servidor"});
    }
}

// Actualizar parcialmente un producto (PATCH)
export const patchProducto = async (req, res) => {
    try {
        const { id } = req.params;
        const { prod_codigo, prod_nombre, prod_stock, prod_precio, prod_activo, prod_imagen } = req.body;
        const [result] = await conmysql.query(
            `UPDATE productos SET 
                prod_codigo = IFNULL(?, prod_codigo),
                prod_nombre = IFNULL(?, prod_nombre),
                prod_stock = IFNULL(?, prod_stock),
                prod_precio = IFNULL(?, prod_precio),
                prod_activo = IFNULL(?, prod_activo),
                prod_imagen = IFNULL(?, prod_imagen) 
            WHERE prod_id = ?`,
            [prod_codigo, prod_nombre, prod_stock, prod_precio, prod_activo, prod_imagen, id]
        );
        res.json({
            message: "Producto actualizado parcialmente"
        });
    } catch (error) {
        console.error(error);
        return res.status(500).json({ message: "Error en el servidor" });
    }
};

// Eliminar un producto
export const deleteProducto = async (req, res) => {
    try {
        const { id } = req.params;
        const [result] = await conmysql.query(
            'DELETE FROM productos WHERE prod_id = ?',
            [id]
        );

        if (result.affectedRows <= 0) {
            return res.status(404).json({
                message: "Producto no encontrado"
            });
        }

        res.json({
            message: "Producto eliminado"
        });
    } catch (error) {
        console.error(error);
        return res.status(500).json({
            message: "Error en el servidor"
        });
    }
};