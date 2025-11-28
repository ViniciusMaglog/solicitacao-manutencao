import { useState, useEffect } from 'react';
import Head from 'next/head';
import Image from 'next/image';
import imageCompression from 'browser-image-compression';

export default function ManutencaoPage() {
  const [status, setStatus] = useState({ submitting: false, success: false, error: '' });
  const [dataAtual, setDataAtual] = useState('');
  
  // Dados Gerais
  const [formData, setFormData] = useState({
    setor: '',
    solicitante: '',
    urgencia: 'Média',
    copiaEmail: ''
  });

  // Tabela de Itens
  const [items, setItems] = useState([
    { item: '', local: '', tipo: 'Geral', descricao: '' }
  ]);

  useEffect(() => {
    setDataAtual(new Date().toISOString().split('T')[0]);
  }, []);

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const handleItemChange = (index, field, value) => {
    const newItems = [...items];
    newItems[index][field] = value;
    setItems(newItems);
  };

  const addItem = () => {
    setItems([...items, { item: '', local: '', tipo: 'Geral', descricao: '' }]);
  };

  const removeItem = (index) => {
    if (items.length > 1) {
        setItems(items.filter((_, i) => i !== index));
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setStatus({ submitting: true, success: false, error: '' });

    const payload = new FormData();
    
    // Compressão de Imagem
    const fileInput = document.getElementById('foto');
    if (fileInput && fileInput.files.length > 0) {
        const imageFile = fileInput.files[0];
        try {
            const compressedFile = await imageCompression(imageFile, { maxSizeMB: 1, maxWidthOrHeight: 1920, useWebWorker: true });
            payload.append('foto', compressedFile, compressedFile.name);
        } catch (error) {
            console.error(error);
            // Se falhar a compressão, envia o original
            payload.append('foto', imageFile);
        }
    }

    // Campos simples
    payload.append('data', dataAtual);
    payload.append('setor', formData.setor);
    payload.append('solicitante', formData.solicitante);
    payload.append('urgencia', formData.urgencia);
    payload.append('copiaEmail', document.getElementById('enviarCopia').checked ? formData.copiaEmail : '');

    // Itens da Tabela
    payload.append('item_count', items.length);
    items.forEach((item, index) => {
        payload.append(`item_${index}`, item.item);
        payload.append(`local_${index}`, item.local);
        payload.append(`tipo_${index}`, item.tipo);
        payload.append(`descricao_${index}`, item.descricao);
    });

    try {
      const response = await fetch('/api/manutencao', { method: 'POST', body: payload });
      if (!response.ok) throw new Error('Erro ao enviar.');
      
      setStatus({ submitting: false, success: true, error: '' });
      setFormData(prev => ({ ...prev, setor: '', solicitante: '', urgencia: 'Média' }));
      setItems([{ item: '', local: '', tipo: 'Geral', descricao: '' }]);
      if(fileInput) fileInput.value = '';
    } catch (error) {
      setStatus({ submitting: false, success: false, error: error.message });
    }
  };

  // ESTILOS PADRONIZADOS (CYAN)
  const labelStyles = "block font-bold text-gray-700 dark:text-gray-300 text-xs uppercase mb-1";
  const baseInputStyles = "border rounded focus:outline-none focus:ring-2 focus:ring-cyan-500 text-sm border-gray-300 disabled:bg-gray-200 disabled:dark:bg-gray-800 disabled:text-gray-400 disabled:dark:text-gray-600 disabled:cursor-not-allowed";
  
  // Inputs Mobile/Form
  const inputStyles = `w-full px-3 py-3 ${baseInputStyles} bg-gray-50 dark:bg-gray-900 dark:border-gray-600 dark:text-white`;
  
  // Inputs Tabela Desktop (Altura Fixa)
  const tableInputStyles = `w-full h-10 px-2 ${baseInputStyles} bg-transparent dark:text-white dark:border-gray-600`;
  const tableSelectStyles = `w-full h-10 px-2 ${baseInputStyles} bg-transparent dark:bg-gray-800 dark:text-white dark:border-gray-600`;

  return (
    <div className="min-h-screen bg-gray-200 dark:bg-gray-900 p-2 md:p-4 font-sans transition-colors duration-200">
      <Head>
          <title>Manutenção - Maglog</title>
          <meta name="viewport" content="width=device-width, initial-scale=1" />
          <link rel="shortcut icon" href="/favicon.ico" />
      </Head>
      
      <div className="w-full max-w-[95%] mx-auto bg-white dark:bg-gray-800 p-4 md:p-8 rounded-lg shadow-xl border-t-8 border-cyan-900 dark:border-cyan-600">
        
        <div className="flex justify-center mb-4 md:mb-6">
            <Image src="/logo.png" alt="Logo Maglog" width={180} height={60} priority className="w-32 md:w-48 h-auto" />
        </div>

        <h1 className="text-xl md:text-2xl font-bold text-center text-cyan-900 dark:text-cyan-400 mb-6 border-b-2 border-gray-200 dark:border-gray-700 pb-2 uppercase">
            Solicitação de Manutenção
        </h1>

        <form onSubmit={handleSubmit} className="space-y-6">
          
          {/* Dados Iniciais */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 border border-gray-300 dark:border-gray-600 p-4 rounded bg-gray-50 dark:bg-gray-700/30">
             <div>
                <label className={labelStyles}>Data</label>
                <input type="date" value={dataAtual} disabled className={inputStyles} />
             </div>
             <div>
                <label className={labelStyles}>Setor</label>
                <select name="setor" value={formData.setor} onChange={handleInputChange} required className={inputStyles}>
                    <option value="">Selecione...</option>
                    <option value="Logistica">Logística</option>
                    <option value="Transporte">Transporte</option>
                    <option value="Administrativo">Administrativo</option>
                    <option value="Diretoria">Diretoria</option>
                    <option value="Operacional">Operacional</option>
                    <option value="TI">TI</option>
                </select>
             </div>
             <div>
                <label className={labelStyles}>Requisitado Por</label>
                <input type="text" name="solicitante" value={formData.solicitante} onChange={handleInputChange} required className={inputStyles} placeholder="Seu nome" />
             </div>
          </div>

          {/* --- TABELA DESKTOP --- */}
          <div className="hidden md:block overflow-x-auto border border-gray-300 dark:border-gray-600 rounded">
            <table className="w-full text-sm border-collapse min-w-[900px]">
                <thead className="bg-cyan-900 dark:bg-cyan-950 text-white">
                    <tr>
                        <th className="p-2 border border-cyan-800 w-1/5">Item / Equipamento</th>
                        <th className="p-2 border border-cyan-800 w-1/5">Localização</th>
                        <th className="p-2 border border-cyan-800 w-1/6">Tipo</th>
                        <th className="p-2 border border-cyan-800 w-1/3">Descrição Detalhada do Problema</th>
                        <th className="p-2 border border-cyan-800 w-12 text-center">Excluir</th>
                    </tr>
                </thead>
                <tbody className="divide-y divide-gray-200 dark:divide-gray-700">
                    {items.map((row, index) => (
                        <tr key={index} className="bg-white dark:bg-gray-800 align-middle">
                            <td className="p-1 border dark:border-gray-600">
                                <input type="text" value={row.item} onChange={(e) => handleItemChange(index, 'item', e.target.value)} className={tableInputStyles} placeholder="Ex: Ar Condicionado" />
                            </td>
                            <td className="p-1 border dark:border-gray-600">
                                <input type="text" value={row.local} onChange={(e) => handleItemChange(index, 'local', e.target.value)} className={tableInputStyles} placeholder="Ex: Sala 204" />
                            </td>
                            <td className="p-1 border dark:border-gray-600">
                                <select value={row.tipo} onChange={(e) => handleItemChange(index, 'tipo', e.target.value)} className={tableSelectStyles}>
                                    <option value="Geral">Geral</option>
                                    <option value="Elétrica">Elétrica</option>
                                    <option value="Hidráulica">Hidráulica</option>
                                    <option value="Predial">Predial (Parede/Piso)</option>
                                    <option value="Ar Condicionado">Ar Condicionado</option>
                                    <option value="Móveis">Móveis</option>
                                    <option value="TI/Rede">TI / Rede</option>
                                </select>
                            </td>
                            <td className="p-1 border dark:border-gray-600">
                                <input type="text" value={row.descricao} onChange={(e) => handleItemChange(index, 'descricao', e.target.value)} className={tableInputStyles} placeholder="Descreva o defeito..." />
                            </td>
                            <td className="p-1 border dark:border-gray-600">
                                {items.length > 1 && <button type="button" onClick={() => removeItem(index)} className="w-full h-10 flex items-center justify-center text-red-500 hover:text-red-700 font-bold transition-colors">X</button>}
                            </td>
                        </tr>
                    ))}
                </tbody>
            </table>
          </div>

          {/* --- CARDS MOBILE --- */}
          <div className="block md:hidden space-y-4">
            <h3 className="font-bold text-cyan-900 dark:text-cyan-400 text-lg border-b border-gray-300 dark:border-gray-700 pb-2">Itens da Manutenção</h3>
            {items.map((row, index) => (
                <div key={index} className="bg-white dark:bg-gray-700 border border-gray-300 dark:border-gray-600 p-4 rounded shadow-sm">
                    <div className="flex justify-between items-center mb-3 pb-2 border-b border-gray-200 dark:border-gray-600">
                        <span className="font-bold text-gray-600 dark:text-white">Item #{index + 1}</span>
                        {items.length > 1 && <button type="button" onClick={() => removeItem(index)} className="text-red-500 dark:text-red-300 text-sm font-bold border border-red-200 dark:border-red-800 px-2 py-1 rounded hover:bg-red-50 dark:hover:bg-red-900/50">Excluir</button>}
                    </div>
                    <div className="space-y-3">
                        <div><label className={labelStyles}>Item / Equipamento</label><input type="text" value={row.item} onChange={(e) => handleItemChange(index, 'item', e.target.value)} className={inputStyles} /></div>
                        <div><label className={labelStyles}>Localização</label><input type="text" value={row.local} onChange={(e) => handleItemChange(index, 'local', e.target.value)} className={inputStyles} /></div>
                        <div>
                            <label className={labelStyles}>Tipo</label>
                            <select value={row.tipo} onChange={(e) => handleItemChange(index, 'tipo', e.target.value)} className={inputStyles}>
                                <option value="Geral">Geral</option>
                                <option value="Elétrica">Elétrica</option>
                                <option value="Hidráulica">Hidráulica</option>
                                <option value="Predial">Predial</option>
                                <option value="Ar Condicionado">Ar Condicionado</option>
                                <option value="Móveis">Móveis</option>
                                <option value="TI/Rede">TI / Rede</option>
                            </select>
                        </div>
                        <div><label className={labelStyles}>Descrição do Problema</label><textarea rows="2" value={row.descricao} onChange={(e) => handleItemChange(index, 'descricao', e.target.value)} className={inputStyles} /></div>
                    </div>
                </div>
            ))}
          </div>

          <button type="button" onClick={addItem} className="w-full md:w-auto mt-2 text-sm bg-cyan-600 text-white px-6 py-3 rounded hover:bg-cyan-700 transition-colors font-bold">+ Adicionar Outro Item</button>

          {/* Rodapé do Form */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-4">
              <div>
                  <label className={labelStyles}>Nível de Urgência</label>
                  <select name="urgencia" value={formData.urgencia} onChange={handleInputChange} className={inputStyles}>
                      <option value="Baixa">Baixa (Pode aguardar)</option>
                      <option value="Média">Média (Atrapalha o trabalho)</option>
                      <option value="Alta">Alta (Parou o setor / Risco)</option>
                  </select>
              </div>
              <div className="bg-yellow-50 dark:bg-yellow-900/20 p-4 border border-yellow-200 dark:border-yellow-700 rounded">
                  <label className={labelStyles}>Foto do Problema (Opcional)</label>
                  <input id="foto" type="file" accept="image/*" className="block w-full text-sm text-gray-500 dark:text-gray-400 file:mr-4 file:py-2 file:px-4 file:rounded file:border-0 file:bg-cyan-100 dark:file:bg-cyan-900 file:text-cyan-700 dark:file:text-cyan-300 hover:file:bg-cyan-200 dark:hover:file:bg-cyan-800" />
              </div>
          </div>

          <div className="border border-gray-300 dark:border-gray-600 p-4 rounded bg-white dark:bg-gray-800">
            <div className="flex items-center"><input type="checkbox" id="enviarCopia" className="h-5 w-5 text-cyan-600 border-gray-300 rounded focus:ring-cyan-500" /><label htmlFor="enviarCopia" className="ml-2 block text-sm text-gray-900 dark:text-gray-200">Enviar cópia para seu e-mail</label></div>
            <input type="email" name="copiaEmail" value={formData.copiaEmail} onChange={handleInputChange} className={`${inputStyles} mt-3`} placeholder="seu@email.com" />
          </div>

          <div className="text-center pt-4 pb-8">
             <button type="submit" disabled={status.submitting} className="w-full md:w-1/2 px-8 py-4 bg-cyan-900 dark:bg-cyan-700 text-white font-bold rounded shadow hover:bg-cyan-800 dark:hover:bg-cyan-600 disabled:bg-gray-400 dark:disabled:bg-gray-600 transition-colors text-lg">
                {status.submitting ? 'ENVIANDO...' : 'ENVIAR SOLICITAÇÃO'}
             </button>
          </div>

          {status.success && <div className="p-4 bg-green-100 dark:bg-green-900/30 border border-green-200 dark:border-green-800 text-green-700 dark:text-green-300 rounded text-center font-bold mb-8">Solicitação enviada com sucesso!</div>}
          {status.error && <div className="p-4 bg-red-100 dark:bg-red-900/30 border border-red-200 dark:border-red-800 text-red-700 dark:text-red-300 rounded text-center font-bold mb-8">Erro: {status.error}</div>}

        </form>
      </div>
    </div>
  );
}