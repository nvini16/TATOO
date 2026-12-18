const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });
const fs = require('fs');
const supabase = require('../lib/supabase');

async function testarUpload() {
   const arquivo = new Uint8Array(
    fs.readFileSync(path.join(__dirname, '..', 'images.jpg'))
);

    const { data, error } = await supabase.storage
        .from('agendamento-imagens')
        .upload('teste/images.jpg', arquivo, {
            contentType: 'image/jpeg',
            upsert: false,
        });

    if (error) {
        console.error('Erro no upload:', error);
        return;
    }

    console.log('Upload realizado com sucesso!');
    console.log(data);
}

testarUpload();