import nodemailer from 'nodemailer';
import formidable from 'formidable';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';

export const config = {
  api: {
    bodyParser: false,
  },
};

const generatePDFBuffer = (fields, tableRows) => {
    const doc = new jsPDF({ orientation: 'landscape' });
    
    // Cabeçalho
    doc.setFontSize(16);
    doc.setFont("helvetica", "bold");
    doc.text("SOLICITAÇÃO DE MANUTENÇÃO", 148, 20, { align: "center" });
    doc.setLineWidth(0.5);
    doc.line(10, 25, 286, 25);

    // Dados Gerais
    doc.setFontSize(10);
    doc.setFont("helvetica", "normal");
    let y = 35;
    
    doc.text(`Solicitante: ${fields.solicitante}`, 15, y);
    doc.text(`Data: ${fields.data}`, 150, y);
    y += 7;
    doc.text(`Setor: ${fields.setor}`, 15, y);
    doc.text(`Urgência: ${fields.urgencia.toUpperCase()}`, 150, y);

    // Tabela de Itens
    const head = [['Item/Equipamento', 'Localização', 'Tipo', 'Descrição do Problema']];
    const body = tableRows.map(row => [
        row.item,
        row.local,
        row.tipo,
        row.descricao
    ]);

    autoTable(doc, {
        startY: y + 15,
        head: head,
        body: body,
        theme: 'grid',
        // COR ALTERADA AQUI (AZUL MAGLOG):
        headStyles: { fillColor: [22, 78, 99], textColor: 255 }, 
        styles: { fontSize: 10, cellPadding: 3 },
        columnStyles: { 
            3: { cellWidth: 100 } 
        }
    });

    return Buffer.from(doc.output('arraybuffer'));
};

async function enviarNotificacaoDiscord(fields, itemCount) {
  const webhookUrl = process.env.DISCORD_WEBHOOK_URL;
  if (!webhookUrl) return;

  const colorMap = { 'Baixa': 0x00FF00, 'Média': 0xFFA500, 'Alta': 0xFF0000 };

  const payload = {
    content: `🔧 **Nova Solicitação de Manutenção**`,
    embeds: [{
        title: `Setor: ${fields.setor}`,
        color: colorMap[fields.urgencia] || 0x999999,
        fields: [
          { name: 'Solicitante', value: fields.solicitante, inline: true },
          { name: 'Urgência', value: fields.urgencia, inline: true },
          { name: 'Qtd. Itens', value: itemCount.toString(), inline: true },
        ],
        footer: { text: 'Sistema Maglog - Manutenção' },
        timestamp: new Date().toISOString(),
    }],
  };

  try {
    await fetch(webhookUrl, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
  } catch (error) { console.error(error); }
}

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ message: 'Método não permitido' });

  const form = formidable({ multiples: true });

  try {
    const { fields, files } = await new Promise((resolve, reject) => {
      form.parse(req, (err, fields, files) => { if (err) reject(err); resolve({ fields, files }); });
    });

    const getVal = (v) => Array.isArray(v) ? v[0] : v;
    
    const dados = {
        data: getVal(fields.data),
        setor: getVal(fields.setor),
        solicitante: getVal(fields.solicitante),
        urgencia: getVal(fields.urgencia),
    };

    const items = [];
    const count = parseInt(getVal(fields.item_count) || '0');
    for (let i = 0; i < count; i++) {
        items.push({
            item: getVal(fields[`item_${i}`]),
            local: getVal(fields[`local_${i}`]),
            tipo: getVal(fields[`tipo_${i}`]),
            descricao: getVal(fields[`descricao_${i}`]),
        });
    }

    const pdfBuffer = generatePDFBuffer(dados, items);
    
    const attachments = [{ filename: `Manutencao_${dados.setor}.pdf`, content: pdfBuffer, contentType: 'application/pdf' }];
    
    if (files.foto) {
        const fileArr = Array.isArray(files.foto) ? files.foto : [files.foto];
        fileArr.forEach(f => attachments.push({ filename: f.originalFilename, path: f.filepath }));
    }

    const transporter = nodemailer.createTransport({
        host: process.env.EMAIL_SERVER_HOST, port: process.env.EMAIL_SERVER_PORT, secure: false,
        auth: { user: process.env.EMAIL_SERVER_USER, pass: process.env.EMAIL_SERVER_PASSWORD },
    });

    const mailOptions = {
        from: `"${dados.solicitante}" <${process.env.EMAIL_FROM}>`,
        to: process.env.EMAIL_TO,
        cc: getVal(fields.copiaEmail) || '',
        subject: `Manutenção - ${dados.setor} - ${dados.urgencia}`,
        html: `<p>Nova solicitação de manutenção recebida.</p>`,
        attachments,
    };

    await transporter.sendMail(mailOptions);
    await enviarNotificacaoDiscord(dados, count);

    return res.status(200).json({ message: 'Enviado com sucesso!' });
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
}