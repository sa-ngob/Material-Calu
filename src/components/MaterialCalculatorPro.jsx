import React, { useState, useEffect, useMemo, useRef } from 'react';
import { Calculator, FileText, History, Printer, Save, Plus, Trash2, ChevronLeft, Image as ImageIcon, Upload, PieChart, Layers, X, ListChecks } from 'lucide-react';

const API_BASE = '/api';

export default function MaterialCalculatorPro() {
    // --- State Management ---
    const [activeTab, setActiveTab] = useState('input');
    const [loading, setLoading] = useState(false);

    // Header Data
    const [headerData, setHeaderData] = useState({
        customer: '',
        model: '',
        qty: 5000,
        remark: '',
        date: new Date().toISOString().split('T')[0],
        rev: '0'
    });

    // Material Config
    const [lossPercent, setLossPercent] = useState(3);
    const [materials, setMaterials] = useState([
        { id: 1, name: 'RPP', percent: 80 },
        { id: 2, name: 'T067', percent: 19.8 },
        { id: 3, name: 'R5425', percent: 0.2 }
    ]);

    // Parts Data
    const [parts, setParts] = useState([
        { id: 1, name: '', partWt: 0, runnerWt: 0 }
    ]);

    // Image & History
    const [partImage, setPartImage] = useState(null);
    const [partImageFile, setPartImageFile] = useState(null);
    const [savedHistory, setSavedHistory] = useState([]);
    const [additionalItems, setAdditionalItems] = useState([
        { id: 1, name: '', qty: '', unit: 'kg' }
    ]);
    const fileInputRef = useRef(null);

    // Colors for Chart
    const chartColors = ['#eab308', '#3b82f6', '#ef4444', '#10b981', '#8b5cf6', '#06b6d4', '#f97316', '#ec4899'];

    // Load history from API on mount
    useEffect(() => {
        fetchHistory();
    }, []);

    const fetchHistory = async () => {
        try {
            const res = await fetch(`${API_BASE}/calculations`);
            if (res.ok) {
                const data = await res.json();
                setSavedHistory(data);
            }
        } catch (err) {
            // Fallback to localStorage if API is not available
            console.warn('API not available, using localStorage fallback:', err.message);
            const localHistory = localStorage.getItem('materialCalcHistoryPro');
            if (localHistory) {
                setSavedHistory(JSON.parse(localHistory));
            }
        }
    };

    // --- Calculations ---
    const calculationResult = useMemo(() => {
        const qty = parseFloat(headerData.qty) || 0;
        const lossMultiplier = 1 + (parseFloat(lossPercent) / 100);

        let rows = parts.map(part => {
            const pWt = parseFloat(part.partWt) || 0;
            const rWt = parseFloat(part.runnerWt) || 0;
            const totalWt = pWt + rWt;
            const wtWithLoss = totalWt * lossMultiplier;

            const matUsages = materials.map(mat => {
                const percent = parseFloat(mat.percent) || 0;
                const usageGrams = wtWithLoss * qty * (percent / 100);
                return { matId: mat.id, usageGrams };
            });

            return {
                ...part,
                totalWt,
                wtWithLoss,
                matUsages
            };
        });

        let totalMatUsagesGrams = {};
        let grandTotalGrams = 0;
        materials.forEach(m => totalMatUsagesGrams[m.id] = 0);

        rows.forEach(row => {
            row.matUsages.forEach(mu => {
                totalMatUsagesGrams[mu.matId] += mu.usageGrams;
                grandTotalGrams += mu.usageGrams;
            });
        });

        return { rows, totalMatUsagesGrams, grandTotalGrams, qty };
    }, [parts, materials, lossPercent, headerData.qty]);

    // --- Handlers ---
    const handlePrint = () => {
        setTimeout(() => {
            window.print();
        }, 150);
    };

    const handleSave = async () => {
        setLoading(true);
        try {
            // Upload image first if exists
            let imageUrl = partImage;
            if (partImageFile) {
                const formData = new FormData();
                formData.append('image', partImageFile);
                const uploadRes = await fetch(`${API_BASE}/upload`, { method: 'POST', body: formData });
                if (uploadRes.ok) {
                    const uploadData = await uploadRes.json();
                    imageUrl = uploadData.url;
                }
            }

            const payload = {
                customer: headerData.customer,
                model: headerData.model,
                qty: parseInt(headerData.qty) || 0,
                remark: headerData.remark,
                calc_date: headerData.date,
                rev: headerData.rev,
                loss_percent: parseFloat(lossPercent) || 0,
                materials: materials,
                parts: parts,
                part_image_url: imageUrl,
                additional_items: additionalItems,
                result_summary: {
                    grandTotalGrams: calculationResult.grandTotalGrams,
                    grandTotalKg: calculationResult.grandTotalGrams / 1000,
                    totalMatUsagesGrams: calculationResult.totalMatUsagesGrams
                }
            };

            const res = await fetch(`${API_BASE}/calculations`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });

            if (res.ok) {
                alert('บันทึกข้อมูลเรียบร้อยแล้ว ✓');
                await fetchHistory();
                setActiveTab('history');
            } else {
                throw new Error('Save failed');
            }
        } catch (err) {
            // Fallback to localStorage
            console.warn('API save failed, using localStorage fallback:', err.message);
            const newRecord = {
                id: Date.now(),
                saveDate: new Date().toLocaleString('th-TH'),
                headerData: { ...headerData },
                lossPercent,
                materials: JSON.parse(JSON.stringify(materials)),
                parts: JSON.parse(JSON.stringify(parts)),
                partImage
            };
            const updatedHistory = [newRecord, ...savedHistory];
            setSavedHistory(updatedHistory);
            localStorage.setItem('materialCalcHistoryPro', JSON.stringify(updatedHistory));
            alert('บันทึกข้อมูลเรียบร้อยแล้ว (offline mode)');
            setActiveTab('history');
        } finally {
            setLoading(false);
        }
    };

    const loadFromHistory = (record) => {
        // Handle both API format and localStorage format
        if (record.headerData) {
            // localStorage format
            setHeaderData(record.headerData);
            setLossPercent(record.lossPercent);
            setMaterials(record.materials);
            setParts(record.parts);
            setPartImage(record.partImage || record.part_image_url || null);
            setAdditionalItems(record.additionalItems || [{ id: 1, name: '', qty: '', unit: 'kg' }]);
        } else {
            // API format
            setHeaderData({
                customer: record.customer || '',
                model: record.model || '',
                qty: record.qty || 0,
                remark: record.remark || '',
                date: record.calc_date ? record.calc_date.split('T')[0] : new Date().toISOString().split('T')[0],
                rev: record.rev || '0'
            });
            setLossPercent(record.loss_percent || 3);
            setMaterials(record.materials || []);
            setParts(record.parts || []);
            setPartImage(record.part_image_url || null);
            setAdditionalItems(record.additional_items || [{ id: 1, name: '', qty: '', unit: 'kg' }]);
        }
        setPartImageFile(null);
        setActiveTab('report');
    };

    const deleteHistory = async (id) => {
        if (!window.confirm('คุณต้องการลบประวัตินี้ใช่หรือไม่?')) return;

        try {
            const res = await fetch(`${API_BASE}/calculations/${id}`, { method: 'DELETE' });
            if (res.ok) {
                await fetchHistory();
            } else {
                throw new Error('Delete failed');
            }
        } catch (err) {
            // Fallback localStorage
            const updated = savedHistory.filter(h => h.id !== id);
            setSavedHistory(updated);
            localStorage.setItem('materialCalcHistoryPro', JSON.stringify(updated));
        }
    };

    const handleImageUpload = (e) => {
        const file = e.target.files[0];
        if (file) {
            setPartImageFile(file);
            const imageUrl = URL.createObjectURL(file);
            setPartImage(imageUrl);
        }
    };

    const removeImage = (e) => {
        e.stopPropagation();
        setPartImage(null);
        setPartImageFile(null);
        if (fileInputRef.current) fileInputRef.current.value = '';
    };

    // Material Handlers
    const addMaterial = () => {
        setMaterials([...materials, { id: Date.now(), name: '', percent: 0 }]);
    };

    const removeMaterial = (id) => {
        if (materials.length > 1) {
            setMaterials(materials.filter(m => m.id !== id));
        } else {
            alert('ต้องมีวัตถุดิบอย่างน้อย 1 ชนิด');
        }
    };

    const formatNum = (num, decimals = 2) => Number(num).toLocaleString('en-US', { minimumFractionDigits: decimals, maximumFractionDigits: decimals });

    // Generate Conic Gradient for Donut Chart
    const generateConicGradient = () => {
        let gradient = [];
        let currentStr = 0;
        materials.forEach((mat, i) => {
            const p = parseFloat(mat.percent) || 0;
            const color = chartColors[i % chartColors.length];
            gradient.push(`${color} ${currentStr}% ${currentStr + p}%`);
            currentStr += p;
        });
        return gradient.length > 0 ? `conic-gradient(${gradient.join(', ')})` : 'bg-slate-200';
    };

    // --- Renders ---

    // 1. Input View
    const renderInput = () => (
        <div className="space-y-6 print:hidden animate-in">

            {/* General Info & Image Upload Card */}
            <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-200">
                <h2 className="text-xl font-bold text-slate-800 mb-5 flex items-center gap-2">
                    <FileText size={24} className="text-blue-600" /> ข้อมูลทั่วไป & รูปภาพชิ้นงาน
                </h2>

                <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                    {/* Left: Inputs */}
                    <div className="lg:col-span-2 grid grid-cols-1 sm:grid-cols-2 gap-5 content-start">
                        <div><label className="block text-sm font-medium text-slate-700 mb-1">Customer</label><input type="text" value={headerData.customer} onChange={e => setHeaderData({ ...headerData, customer: e.target.value })} className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none transition-all" /></div>
                        <div><label className="block text-sm font-medium text-slate-700 mb-1">Model</label><input type="text" value={headerData.model} onChange={e => setHeaderData({ ...headerData, model: e.target.value })} className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none transition-all" /></div>
                        <div><label className="block text-sm font-medium text-slate-700 mb-1">Q'ty (จำนวนผลิต)</label><input type="number" value={headerData.qty} onChange={e => setHeaderData({ ...headerData, qty: e.target.value })} className="w-full p-2.5 bg-blue-50 text-blue-900 border border-blue-200 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none font-bold text-lg transition-all" /></div>
                        <div><label className="block text-sm font-medium text-slate-700 mb-1">Remark</label><input type="text" value={headerData.remark} onChange={e => setHeaderData({ ...headerData, remark: e.target.value })} className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none transition-all" /></div>
                        <div><label className="block text-sm font-medium text-slate-700 mb-1">Date</label><input type="date" value={headerData.date} onChange={e => setHeaderData({ ...headerData, date: e.target.value })} className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none transition-all" /></div>
                        <div><label className="block text-sm font-medium text-slate-700 mb-1">Rev.</label><input type="text" value={headerData.rev} onChange={e => setHeaderData({ ...headerData, rev: e.target.value })} className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none transition-all" /></div>
                    </div>

                    {/* Right: Image Upload */}
                    <div className="lg:col-span-1 flex flex-col justify-start">
                        <label className="block text-sm font-medium text-slate-700 mb-1">รูปภาพอ้างอิง (แสดงใน Report)</label>
                        <div
                            className="w-full h-48 rounded-2xl border-2 border-dashed border-slate-300 bg-slate-50 flex items-center justify-center relative overflow-hidden group cursor-pointer hover:bg-slate-100 transition-colors"
                            onClick={() => fileInputRef.current?.click()}
                        >
                            {partImage ? (
                                <>
                                    <img src={partImage} alt="Part" className="w-full h-full object-contain p-2 bg-white" />
                                    <div className="absolute inset-0 bg-black/40 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                                        <span className="text-white font-medium flex items-center gap-2"><Upload size={18} /> เปลี่ยนรูปภาพ</span>
                                    </div>
                                </>
                            ) : (
                                <div className="text-center text-slate-400 flex flex-col items-center p-4">
                                    <div className="w-12 h-12 bg-white rounded-full flex items-center justify-center shadow-sm mb-3 group-hover:scale-110 transition-transform">
                                        <ImageIcon size={24} className="text-blue-500" />
                                    </div>
                                    <span className="text-sm font-bold text-slate-600 mb-1">คลิกเพื่ออัปโหลดรูปภาพ</span>
                                    <span className="text-xs text-slate-400">(รองรับไฟล์ .JPG, .PNG)</span>
                                </div>
                            )}
                            <input type="file" ref={fileInputRef} onChange={handleImageUpload} accept="image/*" className="hidden" />
                        </div>
                        {partImage && (
                            <button onClick={removeImage} className="mt-2 text-sm text-red-500 hover:text-red-700 flex items-center justify-center gap-1 font-medium self-center">
                                <X size={14} /> ลบรูปภาพนี้
                            </button>
                        )}
                    </div>
                </div>
            </div>

            {/* Materials Setup Card */}
            <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-200">
                <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center mb-5 gap-4 border-b border-slate-100 pb-4">
                    <div className="flex items-center gap-3">
                        <div className="p-2 bg-emerald-100 text-emerald-600 rounded-lg">
                            <PieChart size={24} />
                        </div>
                        <div>
                            <h2 className="text-xl font-bold text-slate-800">สัดส่วนพลาสติกและส่วนผสม</h2>
                            <p className="text-sm text-slate-500">สามารถแก้ไขชื่อ เพิ่ม หรือลบรายการได้</p>
                        </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-3">
                        <div className="flex items-center gap-2 bg-orange-50 px-3 py-1.5 rounded-xl border border-orange-200">
                            <span className="text-sm font-bold text-orange-800">เผื่อ Loss Process (%)</span>
                            <input type="number" value={lossPercent} onChange={e => setLossPercent(e.target.value)} className="w-16 p-1 text-center border border-orange-200 rounded-lg font-bold outline-none focus:border-orange-500 focus:ring-1 focus:ring-orange-500 text-orange-900" />
                        </div>
                        <button onClick={addMaterial} className="bg-slate-800 hover:bg-slate-900 text-white px-4 py-2 rounded-xl text-sm font-semibold flex items-center gap-2 transition-colors shadow-sm">
                            <Plus size={16} /> เพิ่มส่วนผสม
                        </button>
                    </div>
                </div>

                <div className="space-y-3">
                    {materials.map((mat, index) => (
                        <div key={mat.id} className="flex flex-wrap sm:flex-nowrap gap-3 items-center bg-slate-50 p-3 rounded-xl border border-slate-200 group hover:border-emerald-300 transition-colors">
                            <div className="w-5 h-5 rounded-full shrink-0 shadow-sm ml-1" style={{ backgroundColor: chartColors[index % chartColors.length] }}></div>

                            <div className="flex-1 min-w-[200px]">
                                <input
                                    type="text"
                                    value={mat.name}
                                    onChange={e => { const newMats = [...materials]; newMats[index].name = e.target.value; setMaterials(newMats); }}
                                    className="w-full p-2.5 bg-white border border-slate-200 rounded-lg outline-none font-semibold text-slate-700 focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 transition-all placeholder:font-normal"
                                    placeholder="พิมพ์ชื่อพลาสติก/ส่วนผสม เช่น RPP, T067, สี, UV..."
                                />
                            </div>

                            <div className="relative w-32 shrink-0">
                                <input
                                    type="number"
                                    value={mat.percent}
                                    onChange={e => { const newMats = [...materials]; newMats[index].percent = e.target.value; setMaterials(newMats); }}
                                    className="w-full p-2.5 pr-8 bg-white border border-slate-200 rounded-lg focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 outline-none text-right font-black text-emerald-700 transition-all"
                                />
                                <span className="absolute right-3 top-2.5 text-slate-400 font-bold">%</span>
                            </div>

                            <button onClick={() => removeMaterial(mat.id)} className="p-2.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors bg-white border border-slate-200 shrink-0" title="ลบรายการนี้">
                                <Trash2 size={18} />
                            </button>
                        </div>
                    ))}

                    {/* Summary Warning */}
                    {materials.reduce((sum, m) => sum + (parseFloat(m.percent) || 0), 0) !== 100 && (
                        <div className="text-sm text-red-500 font-medium px-2 flex items-center gap-2">
                            * คำเตือน: ผลรวมสัดส่วนเปอร์เซ็นต์ปัจจุบันคือ {materials.reduce((sum, m) => sum + (parseFloat(m.percent) || 0), 0)}% (ควรเท่ากับ 100%)
                        </div>
                    )}
                </div>
            </div>

            {/* Parts List Card */}
            <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-200">
                <div className="flex justify-between items-center mb-5">
                    <div className="flex items-center gap-3">
                        <div className="p-2 bg-indigo-100 text-indigo-600 rounded-lg">
                            <Layers size={24} />
                        </div>
                        <h2 className="text-xl font-bold text-slate-800">รายการชิ้นงาน (Parts List)</h2>
                    </div>
                    <button onClick={() => setParts([...parts, { id: Date.now(), name: '', partWt: 0, runnerWt: 0 }])} className="bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 px-4 py-2 rounded-xl text-sm font-bold flex items-center gap-2 transition-colors">
                        <Plus size={16} /> เพิ่มชิ้นงาน
                    </button>
                </div>

                <div className="overflow-x-auto rounded-xl border border-slate-200">
                    <table className="w-full text-sm text-left">
                        <thead className="bg-slate-50 text-slate-700 font-semibold border-b border-slate-200">
                            <tr>
                                <th className="p-4 w-12 text-center">#</th>
                                <th className="p-4">ชื่อชิ้นงาน</th>
                                <th className="p-4 w-40 text-right">น้ำหนักชิ้นงาน (g)</th>
                                <th className="p-4 w-40 text-right">น้ำหนัก Runner (g)</th>
                                <th className="p-4 w-20 text-center">ลบ</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                            {parts.map((part, index) => (
                                <tr key={part.id} className="hover:bg-blue-50/30 transition-colors">
                                    <td className="p-4 text-center text-slate-400 font-medium">{index + 1}</td>
                                    <td className="p-2"><input type="text" value={part.name} onChange={e => setParts(parts.map(p => p.id === part.id ? { ...p, name: e.target.value } : p))} className="w-full p-2.5 border border-transparent hover:border-slate-300 focus:border-blue-500 focus:bg-white rounded-lg outline-none bg-transparent transition-all" placeholder="พิมพ์ชื่อชิ้นงาน..." /></td>
                                    <td className="p-2"><input type="number" value={part.partWt} onChange={e => setParts(parts.map(p => p.id === part.id ? { ...p, partWt: e.target.value } : p))} className="w-full p-2.5 border border-transparent hover:border-slate-300 focus:border-blue-500 focus:bg-white rounded-lg outline-none bg-transparent text-right font-semibold transition-all" /></td>
                                    <td className="p-2"><input type="number" value={part.runnerWt} onChange={e => setParts(parts.map(p => p.id === part.id ? { ...p, runnerWt: e.target.value } : p))} className="w-full p-2.5 border border-transparent hover:border-slate-300 focus:border-blue-500 focus:bg-white rounded-lg outline-none bg-transparent text-right font-semibold transition-all" /></td>
                                    <td className="p-2 text-center"><button onClick={() => setParts(parts.filter(p => p.id !== part.id))} className="p-2.5 text-red-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"><Trash2 size={18} /></button></td>
                                </tr>
                            ))}
                            {parts.length === 0 && (
                                <tr><td colSpan="5" className="p-6 text-center text-slate-400">ยังไม่มีรายการชิ้นงาน กดปุ่ม "เพิ่มชิ้นงาน" ด้านบน</td></tr>
                            )}
                        </tbody>
                    </table>
                </div>
            </div>

            {/* Additional Items Checklist Card */}
            <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-200">
                <div className="flex justify-between items-center mb-5 border-b border-slate-100 pb-4">
                    <div className="flex items-center gap-3">
                        <div className="p-2 bg-violet-100 text-violet-600 rounded-lg">
                            <ListChecks size={24} />
                        </div>
                        <div>
                            <h2 className="text-xl font-bold text-slate-800">รายการที่ต้องจัดเตรียม</h2>
                            <p className="text-sm text-slate-500">เพิ่มรายการวัตถุดิบ/อุปกรณ์ที่ต้องสั่งซื้อ (แสดงใน Report)</p>
                        </div>
                    </div>
                    <button
                        onClick={() => setAdditionalItems([...additionalItems, { id: Date.now(), name: '', qty: '', unit: 'kg' }])}
                        className="bg-violet-50 hover:bg-violet-100 text-violet-700 border border-violet-200 px-4 py-2 rounded-xl text-sm font-bold flex items-center gap-2 transition-colors"
                    >
                        <Plus size={16} /> เพิ่มรายการ
                    </button>
                </div>

                <div className="space-y-2">
                    {additionalItems.map((item, index) => (
                        <div key={item.id} className="flex gap-3 items-center">
                            <div className="w-7 h-7 flex items-center justify-center rounded-full bg-violet-100 text-violet-700 font-black text-sm shrink-0">
                                {index + 1}
                            </div>
                            <input
                                type="text"
                                value={item.name}
                                onChange={e => setAdditionalItems(additionalItems.map(i => i.id === item.id ? { ...i, name: e.target.value } : i))}
                                placeholder="ชื่อรายการ เช่น เม็ดพลาสติก RPP, สีดำ, กล่องบรรจุ..."
                                className="flex-1 p-2.5 bg-slate-50 border border-slate-200 rounded-lg outline-none focus:ring-2 focus:ring-violet-400 transition-all text-sm"
                            />
                            <input
                                type="text"
                                value={item.qty}
                                onChange={e => setAdditionalItems(additionalItems.map(i => i.id === item.id ? { ...i, qty: e.target.value } : i))}
                                placeholder="จำนวน"
                                className="w-28 p-2.5 bg-slate-50 border border-slate-200 rounded-lg outline-none focus:ring-2 focus:ring-violet-400 transition-all text-sm text-right font-semibold"
                            />
                            <input
                                type="text"
                                value={item.unit}
                                onChange={e => setAdditionalItems(additionalItems.map(i => i.id === item.id ? { ...i, unit: e.target.value } : i))}
                                placeholder="หน่วย"
                                className="w-20 p-2.5 bg-slate-50 border border-slate-200 rounded-lg outline-none focus:ring-2 focus:ring-violet-400 transition-all text-sm text-center"
                            />
                            <button
                                onClick={() => setAdditionalItems(additionalItems.filter(i => i.id !== item.id))}
                                className="p-2.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors border border-slate-200 bg-white shrink-0"
                            >
                                <Trash2 size={16} />
                            </button>
                        </div>
                    ))}
                    {additionalItems.length === 0 && (
                        <p className="text-center text-slate-400 text-sm py-4">กดปุ่ม "เพิ่มรายการ" เพื่อเพิ่มรายการที่ต้องจัดเตรียม</p>
                    )}
                </div>
            </div>

            <div className="flex justify-end pt-2 pb-10">
                <button onClick={() => setActiveTab('report')} className="bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white px-8 py-4 rounded-xl font-bold text-lg flex items-center gap-2 shadow-xl shadow-blue-200 transition-all hover:-translate-y-1 active:translate-y-0">
                    <FileText size={24} /> ตรวจสอบและออกรายงาน
                </button>
            </div>
        </div>
    );

    // 2. Modern Report View
    const renderReport = () => (
        <div className="space-y-4 animate-in">

            {/* Control Bar */}
            <div className="flex flex-col sm:flex-row justify-between items-center bg-white p-4 rounded-2xl shadow-sm border border-slate-200 print:hidden mb-6 gap-4 sticky top-4 z-10">
                <button onClick={() => setActiveTab('input')} className="text-slate-600 hover:text-slate-900 flex items-center gap-1.5 font-bold bg-slate-100 hover:bg-slate-200 px-5 py-2.5 rounded-xl transition-all w-full sm:w-auto justify-center">
                    <ChevronLeft size={20} /> กลับไปแก้ไข
                </button>
                <div className="flex gap-2 w-full sm:w-auto">
                    <button onClick={handleSave} disabled={loading} className="flex-1 sm:flex-none bg-emerald-50 text-emerald-700 hover:bg-emerald-100 px-6 py-2.5 rounded-xl font-bold flex items-center justify-center gap-2 transition-colors border border-emerald-200 disabled:opacity-50">
                        <Save size={18} /> {loading ? 'กำลังบันทึก...' : 'บันทึกเก็บไว้'}
                    </button>
                    <button onClick={handlePrint} className="flex-1 sm:flex-none bg-slate-900 hover:bg-black text-white px-6 py-2.5 rounded-xl font-bold flex items-center justify-center gap-2 shadow-md transition-colors">
                        <Printer size={18} /> สั่งพิมพ์ (Print A4)
                    </button>
                </div>
            </div>

            {/* --- START REPORT / PRINT AREA --- */}
            <div className="report-print-container bg-white shadow-2xl rounded-2xl overflow-hidden print:shadow-none print:rounded-none mx-auto border border-slate-200 print:border-none">
                <style>{`
          @media print {
            @page { size: A4 landscape; margin: 10mm; }
            body, html { background: white !important; margin: 0 !important; padding: 0 !important; }
            .report-print-container { 
              width: 100% !important; height: auto !important; margin: 0 !important; padding: 0 !important;
              -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important;
            }
          }
        `}</style>

                <div className="p-6 md:p-8 print:p-0 h-full flex flex-col">

                    {/* Header Section */}
                    <div className="flex flex-col md:flex-row print:flex-row justify-between items-start border-b-2 border-slate-800 pb-4 mb-6 print:pb-2 print:mb-4 gap-6">
                        <div className="w-full md:w-1/2 print:w-[55%]">
                            <h1 className="text-2xl print:text-xl font-black text-slate-900 tracking-tight">การคำนวณปริมาณการใช้เม็ดพลาสติก</h1>
                            <p className="text-slate-500 text-sm font-medium mb-4 print:mb-2">MATERIAL USAGE REPORT</p>

                            <div className="grid grid-cols-2 gap-y-2 gap-x-4 text-sm print:text-xs">
                                <div className="flex gap-2"><span className="text-slate-500 w-20">Customer:</span><span className="font-bold text-slate-800">{headerData.customer}</span></div>
                                <div className="flex gap-2"><span className="text-slate-500 w-12">Model:</span><span className="font-bold text-slate-800">{headerData.model}</span></div>
                                <div className="flex gap-2"><span className="text-slate-500 w-20">Q'ty:</span><span className="font-black text-blue-700 text-base print:text-sm">{formatNum(headerData.qty, 0)}</span></div>
                                <div className="flex gap-2"><span className="text-slate-500 w-12">Remark:</span><span className="font-medium text-slate-700 truncate">{headerData.remark}</span></div>
                            </div>
                        </div>

                        <div className="w-full md:w-1/2 print:w-[45%] flex flex-col items-end gap-2">
                            <div className="flex gap-4 text-sm print:text-xs font-semibold">
                                <span className="text-slate-500">Date: <span className="text-slate-900">{headerData.date}</span></span>
                                <span className="text-slate-500">Rev: <span className="text-slate-900">{headerData.rev}</span></span>
                            </div>

                            {/* Display Image Only in Report */}
                            <div className="w-full max-w-sm h-64 print:h-48 rounded-lg border border-slate-300 bg-white flex items-center justify-center p-1">
                                {partImage ? (
                                    <img src={partImage} alt="Part" className="w-full h-full object-contain" />
                                ) : (
                                    <span className="text-slate-300 text-sm font-medium">รูปภาพ (ไม่ได้อัปโหลด)</span>
                                )}
                            </div>
                        </div>
                    </div>

                    {/* Table Data (Excel Style) */}
                    <div className="border border-slate-800 rounded-lg overflow-hidden flex-1 flex flex-col print:rounded-none">

                        {/* Table Headers */}
                        <div className="flex text-center font-bold bg-slate-200 border-b border-slate-800 text-xs print:text-[10px]">
                            <div className="w-2/12 p-2 border-r border-slate-800 flex items-center justify-center">ชื่อชิ้นงาน</div>
                            <div className="w-1/12 p-2 border-r border-slate-800 flex items-center justify-center">น้ำหนัก<br />ชิ้นงาน (g)</div>
                            <div className="w-1/12 p-2 border-r border-slate-800 flex items-center justify-center">น้ำหนัก<br />Runner (g)</div>
                            <div className="w-1/12 p-2 border-r border-slate-800 flex items-center justify-center bg-slate-300">Total (g)</div>
                            <div className="w-1/12 p-2 border-r border-slate-800 flex items-center justify-center text-orange-700 bg-orange-100">ปริมาณใช้/ชิ้น<br />+{lossPercent}% Loss</div>
                            <div className="w-1/12 p-2 border-r border-slate-800 flex items-center justify-center">จำนวนผลิต<br />(ชิ้น)</div>
                            {/* Dynamic Material Headers */}
                            {materials.map((m, i) => (
                                <div key={i} className="flex-1 p-2 border-r border-slate-800 last:border-0 flex flex-col items-center justify-center bg-slate-100">
                                    <span className="text-slate-800 truncate w-full" title={m.name}>{m.name}</span>
                                    <span className="text-blue-600">{m.percent}%</span>
                                </div>
                            ))}
                        </div>

                        {/* Table Rows */}
                        <div className="flex-1 bg-white divide-y divide-slate-300">
                            {calculationResult.rows.map((row, index) => (
                                <div key={index} className="flex text-right text-xs print:text-[10px] hover:bg-blue-50">
                                    <div className="w-2/12 p-2 border-r border-slate-300 text-left font-medium text-slate-800 truncate" title={row.name}>{row.name}</div>
                                    <div className="w-1/12 p-2 border-r border-slate-300">{formatNum(row.partWt)}</div>
                                    <div className="w-1/12 p-2 border-r border-slate-300">{formatNum(row.runnerWt)}</div>
                                    <div className="w-1/12 p-2 border-r border-slate-300 font-bold bg-slate-50">{formatNum(row.totalWt)}</div>
                                    <div className="w-1/12 p-2 border-r border-slate-300 font-bold text-orange-700 bg-orange-50/50">{formatNum(row.wtWithLoss)}</div>
                                    <div className="w-1/12 p-2 border-r border-slate-300 text-center bg-blue-50/30">{formatNum(calculationResult.qty, 0)}</div>
                                    {row.matUsages.map((mu, i) => (
                                        <div key={i} className="flex-1 p-2 border-r border-slate-300 last:border-0 text-slate-700 font-medium">
                                            {formatNum(mu.usageGrams)}
                                        </div>
                                    ))}
                                </div>
                            ))}
                        </div>

                        {/* Summary Grams Row */}
                        <div className="flex font-bold text-right text-xs print:text-[10px] border-t-2 border-slate-800 bg-slate-50">
                            <div className="w-7/12 p-2 border-r border-slate-800 text-left italic text-slate-500 flex items-center">
                                ปริมาณการใช้แมท มีการบวกเพิ่ม {lossPercent}% เป็นค่าเผื่อการสูญเสียในกระบวนการผลิต (หน่วย: กรัม)
                            </div>
                            {materials.map((m, i) => (
                                <div key={i} className="flex-1 p-2 border-r border-slate-800 last:border-r-0 bg-yellow-300 text-slate-900">
                                    {formatNum(calculationResult.totalMatUsagesGrams[m.id])}
                                </div>
                            ))}
                            <div className="w-8 p-2 text-center bg-white border-l border-slate-800">g.</div>
                        </div>

                        {/* Summary Kilograms Row */}
                        <div className="flex font-black text-right text-sm print:text-xs border-t border-slate-800 bg-emerald-100">
                            <div className="w-7/12 p-2 border-r border-slate-800 text-right text-emerald-800 uppercase tracking-widest">
                                รวมสุทธิ (Net Kg)
                            </div>
                            {materials.map((m, i) => (
                                <div key={i} className="flex-1 p-2 border-r border-slate-800 last:border-r-0 text-emerald-700">
                                    {formatNum(calculationResult.totalMatUsagesGrams[m.id] / 1000)}
                                </div>
                            ))}
                            <div className="w-8 p-2 text-center bg-white border-l border-slate-800 text-emerald-600">kg.</div>
                        </div>
                    </div>

                    {/* Footer Visual Summary (Donut & Net Kgs) */}
                    <div className="mt-6 print:mt-4 flex flex-col md:flex-row print:flex-row items-center justify-between gap-6 bg-slate-50 p-4 rounded-xl border border-slate-200 print:bg-transparent print:border-none print:p-0">

                        <div className="flex items-center gap-4">
                            <div className="relative w-20 h-20 print:w-16 print:h-16 shrink-0">
                                <div className="w-full h-full rounded-full shadow-sm border border-slate-200" style={{ background: generateConicGradient() }}></div>
                                <div className="absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 w-10 h-10 print:w-8 print:h-8 bg-slate-50 print:bg-white rounded-full"></div>
                            </div>
                            <div>
                                <span className="block text-xs text-slate-500 font-bold mb-1 uppercase tracking-wider">สัดส่วนส่วนผสม</span>
                                <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs font-bold">
                                    {materials.map((m, i) => (
                                        <div key={m.id} className="flex items-center gap-1.5">
                                            <div className="w-2.5 h-2.5 rounded-sm" style={{ backgroundColor: chartColors[i % chartColors.length] }}></div>
                                            <span className="text-slate-700">{m.name} {m.percent}%</span>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        </div>

                        <div className="bg-slate-900 text-white px-6 py-3 rounded-lg shadow-md flex items-center gap-4 border-2 border-slate-800 print:border-slate-400 print:bg-white print:text-slate-900 print:shadow-none">
                            <span className="text-sm font-bold uppercase tracking-widest print:text-slate-500">Total Requirement</span>
                            <div className="flex items-baseline gap-1">
                                <span className="text-2xl font-black text-emerald-400 print:text-slate-900">{formatNum(calculationResult.grandTotalGrams / 1000)}</span>
                                <span className="text-sm font-bold text-slate-400 print:text-slate-600">Kgs.</span>
                            </div>
                        </div>

                    </div>

                    {/* Material Requisition / Purchase Order Section — Auto Generated */}
                    <div className="mt-6 print:mt-4 border-t-2 border-slate-800 pt-4">
                        <h3 className="font-black text-base text-slate-800 mb-3 print:text-sm tracking-wide">
                            รายการที่ต้องเบิกหรือสั่งซื้อ
                        </h3>
                        <table className="w-full text-sm print:text-xs border-collapse">
                            <thead>
                                <tr className="border-b border-slate-300">
                                    <th className="text-right pr-4 py-1.5 w-10 text-slate-400 font-semibold"></th>
                                    <th className="text-left py-1.5 text-slate-500 font-semibold w-1/3">รายการ</th>
                                    <th className="text-right py-1.5 pr-3 text-slate-500 font-semibold">จำนวน</th>
                                    <th className="text-left py-1.5 pl-1 text-slate-500 font-semibold w-12">หน่วย</th>
                                </tr>
                            </thead>
                            <tbody>
                                {/* Auto-generated rows from material calculation */}
                                {materials.map((m, i) => (
                                    <tr key={m.id} className="border-b border-dashed border-slate-200 hover:bg-slate-50">
                                        <td className="text-right pr-4 py-1.5 text-slate-400 font-semibold">{i + 1}</td>
                                        <td className="py-1.5 font-semibold text-slate-800">{m.name}</td>
                                        <td className="text-right py-1.5 pr-3 font-black text-slate-900">
                                            {formatNum(calculationResult.totalMatUsagesGrams[m.id] / 1000)}
                                        </td>
                                        <td className="py-1.5 pl-1 text-slate-500">Kg</td>
                                    </tr>
                                ))}
                                {/* Additional manual items */}
                                {additionalItems
                                    .filter(item => item.name.trim())
                                    .map((item, idx) => (
                                        <tr key={item.id} className="border-b border-dashed border-slate-200 hover:bg-slate-50">
                                            <td className="text-right pr-4 py-1.5 text-slate-400 font-semibold">{materials.length + idx + 1}</td>
                                            <td className="py-1.5 font-semibold text-slate-800">{item.name}</td>
                                            <td className="text-right py-1.5 pr-3 font-black text-slate-900">{item.qty}</td>
                                            <td className="py-1.5 pl-1 text-slate-500">{item.unit}</td>
                                        </tr>
                                    ))
                                }
                                {/* Empty placeholder rows (always show at least 1 empty) */}
                                {Array.from({ length: Math.max(1, 3 - (materials.length + additionalItems.filter(i => i.name.trim()).length)) }).map((_, i) => (
                                    <tr key={`empty-${i}`} className="border-b border-dashed border-slate-200">
                                        <td className="text-right pr-4 py-2 text-slate-300 font-semibold">
                                            {materials.length + additionalItems.filter(x => x.name.trim()).length + i + 1}
                                        </td>
                                        <td className="py-2"></td>
                                        <td className="py-2"></td>
                                        <td className="py-2"></td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>

                </div>
            </div>
            {/* --- END REPORT / PRINT AREA --- */}
        </div>
    );

    // 3. History View
    const renderHistory = () => (
        <div className="bg-white p-6 md:p-8 rounded-2xl shadow-sm border border-slate-200 print:hidden animate-in">
            <div className="flex justify-between items-center mb-8 border-b border-slate-100 pb-4">
                <h2 className="text-2xl font-bold text-slate-800 flex items-center gap-3">
                    <History size={28} className="text-blue-600" /> ประวัติการจัดทำรายงาน
                </h2>
            </div>

            {savedHistory.length === 0 ? (
                <div className="text-center py-16 text-slate-400 bg-slate-50 rounded-2xl border-2 border-dashed border-slate-200">
                    <History size={64} className="mx-auto mb-4 text-slate-300" />
                    <p className="text-lg font-medium">ยังไม่มีประวัติการบันทึก</p>
                    <p className="text-sm mt-1">กดบันทึกในหน้ารายงานเพื่อเก็บประวัติไว้ดูย้อนหลัง</p>
                </div>
            ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                    {savedHistory.map((record) => (
                        <div key={record.id} className="bg-white border border-slate-200 rounded-2xl p-5 hover:shadow-lg transition-all hover:border-blue-200 group">
                            <div className="flex justify-between items-start mb-4">
                                <div className="bg-blue-50 text-blue-700 text-xs font-bold px-3 py-1 rounded-full">
                                    {record.saveDate || (record.created_at ? new Date(record.created_at).toLocaleString('th-TH') : '-')}
                                </div>
                                <button onClick={() => deleteHistory(record.id)} className="text-slate-300 hover:text-red-500 transition-colors">
                                    <Trash2 size={18} />
                                </button>
                            </div>

                            <h3 className="font-bold text-lg text-slate-800 mb-1 truncate">{record.customer || record.headerData?.customer || '-'}</h3>
                            <p className="text-slate-500 text-sm mb-4 truncate">Model: {record.model || record.headerData?.model || '-'}</p>

                            <div className="flex justify-between items-end mt-4 pt-4 border-t border-slate-100">
                                <div>
                                    <span className="block text-xs text-slate-400 font-medium">ยอดผลิต</span>
                                    <span className="font-bold text-slate-700">{formatNum(record.qty || record.headerData?.qty || 0, 0)} <span className="text-xs font-normal">ชิ้น</span></span>
                                </div>
                                <button onClick={() => loadFromHistory(record)} className="bg-slate-900 text-white hover:bg-blue-600 px-4 py-2 rounded-xl text-sm font-bold transition-colors">
                                    เปิดรายงาน
                                </button>
                            </div>
                        </div>
                    ))}
                </div>
            )}
        </div>
    );

    return (
        <div className="min-h-screen bg-slate-100 p-4 md:p-8 font-sans text-slate-800 selection:bg-blue-200 print:bg-white print:p-0">
            <div className="max-w-6xl mx-auto print:max-w-none print:m-0">

                {/* Navigation Tabs (Hidden in Print) */}
                <div className="flex flex-wrap gap-2 mb-8 print:hidden">
                    <button
                        onClick={() => setActiveTab('input')}
                        className={`px-6 py-3 rounded-xl font-bold flex items-center gap-2 transition-all ${activeTab === 'input' ? 'bg-white text-blue-700 shadow-sm border border-blue-100' : 'text-slate-500 hover:bg-white/60 hover:text-slate-800'}`}
                    >
                        <Calculator size={20} /> <span className="hidden sm:inline">1. ข้อมูล & คำนวณ</span><span className="sm:hidden">ข้อมูล</span>
                    </button>
                    <button
                        onClick={() => setActiveTab('report')}
                        className={`px-6 py-3 rounded-xl font-bold flex items-center gap-2 transition-all ${activeTab === 'report' ? 'bg-white text-blue-700 shadow-sm border border-blue-100' : 'text-slate-500 hover:bg-white/60 hover:text-slate-800'}`}
                    >
                        <FileText size={20} /> <span className="hidden sm:inline">2. ตรวจสอบรายงาน</span><span className="sm:hidden">รายงาน</span>
                    </button>
                    <button
                        onClick={() => setActiveTab('history')}
                        className={`px-6 py-3 rounded-xl font-bold flex items-center gap-2 transition-all ${activeTab === 'history' ? 'bg-white text-blue-700 shadow-sm border border-blue-100' : 'text-slate-500 hover:bg-white/60 hover:text-slate-800'}`}
                    >
                        <History size={20} /> <span className="hidden sm:inline">3. ประวัติย้อนหลัง</span><span className="sm:hidden">ประวัติ</span>
                    </button>
                </div>

                {/* Content Area */}
                {activeTab === 'input' && renderInput()}
                {activeTab === 'report' && renderReport()}
                {activeTab === 'history' && renderHistory()}

            </div>
        </div>
    );
}
