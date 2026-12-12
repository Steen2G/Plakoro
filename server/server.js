require('dotenv').config();

const express = require('express');
const cors = require('cors');

// Importar rutas
const healthRoutes = require('./routes/healthRoutes');
const authRoutes = require('./routes/authRoutes');
const characterRoutes = require('./routes/characterRoutes');
const attackRoutes = require('./routes/attackRoutes');

const app = express();
const PORT = process.env.PORT || 3000;

// Middlewares
app.use(cors({
    origin: process.env.CLIENT_ORIGIN
}));

app.use(express.json());

// Rutas
app.use('/api/health', healthRoutes);
app.use('/api/auth', authRoutes);
app.use('/api/personajes', characterRoutes);
app.use('/api/ataques', attackRoutes);

// Iniciar servidor
app.listen(PORT, () => {
    console.log(`Servidor Plakoro activo en http://localhost:${PORT}`);
});