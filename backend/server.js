require('dotenv').config();

const express = require('express');
const cors = require('cors');
const apiRoutes = require('./routes/api');

const PORT = process.env.PORT || 3000;
const app = express();

app.set('trust proxy', 1);

const origensPermitidas = (process.env.CORS_ORIGIN || '')
  .split(',')
  .map((origem) => origem.trim())
  .filter(Boolean);

app.use(
  cors(
    origensPermitidas.length > 0
      ? {
          origin(origem, callback) {
            if (!origem || origensPermitidas.includes(origem)) {
              return callback(null, true);
            }
            return callback(new Error('Origem não permitida pelo CORS.'));
          },
        }
      : undefined
  )
);

app.use(express.json({ limit: '100kb' }));
app.use('/api', apiRoutes);

app.get('/', (req, res) => {
  res.send('Backend do Marsali Tattoo funcionando!');
});

app.use((req, res) => {
  return res.status(404).json({
    erro: 'Rota não encontrada.',
  });
});

app.use((error, req, res, next) => {
  if (res.headersSent) {
    return next(error);
  }

  if (error.type === 'entity.parse.failed') {
    return res.status(400).json({
      erro: 'O corpo da requisição contém JSON inválido.',
    });
  }

  if (error.message === 'Origem não permitida pelo CORS.') {
    return res.status(403).json({
      erro: error.message,
    });
  }

  if (error.code === 'INVALID_FILE_TYPE') {
    return res.status(400).json({
      erro: error.message,
    });
  }

  if (error.code === 'LIMIT_FILE_SIZE') {
    return res.status(413).json({
      erro: 'Cada imagem deve ter no máximo 5 MB.',
    });
  }

  const errosMulter = {
    LIMIT_FILE_COUNT: 'Envie no máximo 5 imagens.',
    LIMIT_PART_COUNT: 'A requisição contém partes demais.',
    LIMIT_FIELD_COUNT: 'A requisição contém campos demais.',
    LIMIT_FIELD_VALUE: 'Um dos campos enviados excede o tamanho permitido.',
    LIMIT_UNEXPECTED_FILE: 'Campo de arquivo inesperado.',
  };

  if (errosMulter[error.code]) {
    return res.status(400).json({
      erro: errosMulter[error.code],
    });
  }

  console.error('Erro na API:', error);

  return res.status(500).json({
    erro: 'Ocorreu um erro interno no servidor.',
  });
});

if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`Servidor rodando na porta ${PORT}`);
  });
}

module.exports = app;