import { conmysql } from "../bd.js"

//listar los clientes "select * from clientes"
export const getClientes=async(req,res)=>{
    try {
        const [result]=await conmysql.query('select * from clientes')
        res.json({
            total: result.length,
            data:result
        })
    } catch (error) {
        return res.status(500).json({message:"error en el servidor"})
    }
}

// buscar por id
export const getClientesXID = async (req, res) => {
    try {
        const [result] = await conmysql.query(
            'SELECT * FROM clientes WHERE cli_id = ?', [req.params.id]
        );     
        if (result.length <= 0) {
            return res.status(404).json({
                total: result.length,
                message: "Cliente no encontrado"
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
export const postInsertarcliente= async(req,res)=>{
    try {
         const {cli_identificacion,cli_nombre,cli_telefono,cli_correo,cli_direccion,cli_pais,cli_ciudad}=req.body
         //console.log(req.body)
         const [result]= await conmysql.query(
            'insert into clientes(cli_identificacion,cli_nombre,cli_telefono,cli_correo,cli_direccion,cli_pais,cli_ciudad) values (?,?,?,?,?,?,?)',
            [cli_identificacion,cli_nombre,cli_telefono,cli_correo,cli_direccion,cli_pais,cli_ciudad]
         )
         res.send({cli_id:result.insertId})

    } catch (error) {
        return res.status(500).json({message:"Error en el servidor"});
    }
}

//put cliente
export const putcliente= async(req,res)=>{
    try {
         const {id}=req.params
         console.log(id)
         const {cli_identificacion,cli_nombre,cli_telefono,cli_correo,cli_direccion,cli_pais,cli_ciudad}=req.body
         console.log(req.body)
         const [result]= await conmysql.query(
            'update clientes set cli_identificacion=?,cli_nombre=?,cli_telefono=?,cli_correo=?,cli_direccion=?,cli_pais=?,cli_ciudad=? where cli_id=? ',
            [cli_identificacion,cli_nombre,cli_telefono,cli_correo,cli_direccion,cli_pais,cli_ciudad,id]
         )
         res.send({message: "cliente modificado"})

    } catch (error) {
        return res.status(500).json({message:"Error en el servidor"});
    }
}

//patch cliente o update
export const patchcliente = async (req, res) => {
    try {
        const { id } = req.params;
        const {cli_identificacion,cli_nombre,cli_telefono,cli_correo,cli_direccion,cli_pais,cli_ciudad} = req.body;
        const [result] = await conmysql.query(
             `update clientes set cli_identificacion = IFNULL(?, cli_identificacion),cli_nombre = IFNULL(?, cli_nombre),cli_telefono = IFNULL(?, cli_telefono),
             cli_correo = IFNULL(?, cli_correo),cli_direccion = IFNULL(?, cli_direccion),cli_pais = IFNULL(?, cli_pais),cli_ciudad = IFNULL(?, cli_ciudad)WHERE cli_id = ?`,
            [cli_identificacion,cli_nombre,cli_telefono,cli_correo,cli_direccion,cli_pais,cli_ciudad,id]
        );
        res.json({
            message: "Cliente actualizado parcialmente"
        });

    } catch (error) {
        console.error(error);
        return res.status(500).json({message: "Error en el servidor"});
    }
};

//delete cliente
export const deletecliente = async (req, res) => {
    try {
        const { id } = req.params;

        const [result] = await conmysql.query(
            'DELETE FROM clientes WHERE cli_id = ?',
            [id]
        );

        if (result.affectedRows <= 0) {
            return res.status(404).json({
                message: "Cliente no encontrado"
            });
        }

        res.json({
            message: "Cliente eliminado"
        });

    } catch (error) {
        console.error(error);
        return res.status(500).json({
            message: "Error en el servidor"
        });
    }
};