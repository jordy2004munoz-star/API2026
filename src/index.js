import  app  from "./app.js"
import { PORT } from "./config.js";

const port = Number(PORT) || 3000;

app.listen(port, "0.0.0.0", () => {
    console.log(`Servidor escuchando en el puerto ${port}`);
});