import { useState, useRef, useEffect } from "react";

const TABS = ["简历优化", "论文指导"];

const RESUME_SYSTEM = `你是一位资深职业顾问和简历专家，拥有10年以上的招聘经验。
请对用户提供的简历内容进行深度分析，给出专业、具体、可操作的优化建议。
你的分析必须包含以下几个部分，并用JSON格式返回：
{
  "score": 数字(0-100),
  "summary": "一句话总体评价",
  "strengths": ["优点1", "优点2", "优点3"],
  "improvements": [{"title": "问题标题", "detail": "具体说明和修改建议"}],
  "keywords": ["建议加入的关键词1", "关键词2"],
  "rewritten_summary": "为用户重写的个人简介（100字以内）"
}
只返回JSON，不要有任何其他文字。`;

const PAPER_SYSTEM = `你是一位经验丰富的学术导师，熟悉各学科的论文写作规范和研究方法。
请根据用户的论文主题和需求，给出系统性的学术指导。
你必须用JSON格式返回：
{
  "topic_analysis": "主题分析（2-3句话）",
  "research_questions": ["核心研究问题1", "核心研究问题2", "核心研究问题3"],
  "outline": [{"section": "章节名称", "content": "该章节应包含的内容说明"}],
  "methods": ["推荐研究方法1", "推荐研究方法2"],
  "references_direction": ["参考文献方向1", "参考文献方向2", "参考文献方向3"],
  "tips": "写作注意事项和难点提示"
}
只返回JSON，不要有任何其他文字。`;

const STORAGE_KEY = "ai_assistant_history";
function loadHistory() { try { return JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]"); } catch { return []; } }
function saveHistory(h) { try { localStorage.setItem(STORAGE_KEY, JSON.stringify(h.slice(0, 20))); } catch {} }

async function callClaude(systemPrompt, messages) {
  const apiKey = process.env.REACT_APP_ANTHROPIC_API_KEY;
  const response = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-api-key": apiKey,
      "anthropic-version": "2023-06-01",
      "anthropic-dangerous-direct-browser-access": "true"
    },
    body: JSON.stringify({
      model: "claude-sonnet-4-20250514",
      max_tokens: 1500,
      system: systemPrompt,
      messages,
    }),
  });
  const data = await response.json();
  const text = data.content?.map((i) => i.text || "").join("") || "";
  return JSON.parse(text.replace(/```json|```/g, "").trim());
}

function fileToBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result.split(",")[1]);
    reader.onerror = () => reject(new Error("读取文件失败"));
    reader.readAsDataURL(file);
  });
}

function formatDate(ts) {
  const d = new Date(ts);
  return `${d.getMonth()+1}/${d.getDate()} ${String(d.getHours()).padStart(2,"0")}:${String(d.getMinutes()).padStart(2,"0")}`;
}
function formatDateFull(ts) {
  const d = new Date(ts);
  return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")} ${String(d.getHours()).padStart(2,"0")}:${String(d.getMinutes()).padStart(2,"0")}`;
}

function exportToPDF(type, result, title) {
  const now = formatDateFull(Date.now());
  let html = "";
  if (type === "resume") {
    const scoreColor = result.score >= 80 ? "#16a34a" : result.score >= 60 ? "#ca8a04" : "#dc2626";
    html = `
      <h1 style="font-size:22px;margin-bottom:4px;">简历分析报告</h1>
      <p style="color:#666;font-size:13px;margin-bottom:24px;">生成时间：${now}</p>
      <div style="display:flex;align-items:center;gap:20px;background:#f9f9f7;border-radius:12px;padding:20px;margin-bottom:24px;">
        <div style="width:72px;height:72px;border-radius:50%;border:3px solid ${scoreColor};display:flex;flex-direction:column;align-items:center;justify-content:center;flex-shrink:0;">
          <span style="font-size:24px;font-weight:700;color:${scoreColor};">${result.score}</span>
          <span style="font-size:11px;color:#999;">分</span>
        </div>
        <p style="font-size:15px;color:#333;line-height:1.6;">${result.summary}</p>
      </div>
      <h2 style="font-size:15px;border-left:3px solid #c9a96e;padding-left:10px;margin-bottom:10px;">✅ 简历亮点</h2>
      <ul style="margin-bottom:20px;padding-left:20px;">${result.strengths.map(s=>`<li style="margin-bottom:6px;">${s}</li>`).join("")}</ul>
      <h2 style="font-size:15px;border-left:3px solid #c9a96e;padding-left:10px;margin-bottom:10px;">🔧 优化建议</h2>
      ${result.improvements.map(imp=>`<div style="background:#fafaf8;border-left:3px solid #e5d5b0;padding:12px 14px;margin-bottom:10px;border-radius:0 8px 8px 0;"><strong style="display:block;margin-bottom:4px;">${imp.title}</strong><p style="color:#666;font-size:13px;margin:0;">${imp.detail}</p></div>`).join("")}
      <h2 style="font-size:15px;border-left:3px solid #c9a96e;padding-left:10px;margin:20px 0 10px;">🏷️ 建议关键词</h2>
      <div style="display:flex;flex-wrap:wrap;gap:8px;margin-bottom:20px;">${result.keywords.map(k=>`<span style="background:#f5f0e8;border:1px solid #e5d5b0;border-radius:20px;padding:4px 12px;font-size:12px;color:#a07840;">${k}</span>`).join("")}</div>
      <h2 style="font-size:15px;border-left:3px solid #c9a96e;padding-left:10px;margin-bottom:10px;">✍️ 重写后的个人简介</h2>
      <div style="background:#fafaf8;border:1px solid #e8e4d9;border-radius:10px;padding:14px;font-size:14px;line-height:1.7;">${result.rewritten_summary}</div>`;
  } else {
    html = `
      <h1 style="font-size:22px;margin-bottom:4px;">论文指导报告</h1>
      <p style="color:#666;font-size:13px;margin-bottom:24px;">生成时间：${now} · 主题：${title}</p>
      <h2 style="font-size:15px;border-left:3px solid #c9a96e;padding-left:10px;margin-bottom:10px;">🔍 主题分析</h2>
      <p style="background:#fafaf8;padding:14px;border-radius:10px;font-size:14px;line-height:1.7;margin-bottom:20px;">${result.topic_analysis}</p>
      <h2 style="font-size:15px;border-left:3px solid #c9a96e;padding-left:10px;margin-bottom:10px;">❓ 核心研究问题</h2>
      <ul style="margin-bottom:20px;padding-left:20px;">${result.research_questions.map(q=>`<li style="margin-bottom:6px;">${q}</li>`).join("")}</ul>
      <h2 style="font-size:15px;border-left:3px solid #c9a96e;padding-left:10px;margin-bottom:10px;">📋 论文提纲</h2>
      ${result.outline.map((o,i)=>`<div style="padding:10px 0;border-bottom:1px solid #eee;"><strong>${i+1}. ${o.section}</strong><p style="color:#666;font-size:13px;margin:4px 0 0;">${o.content}</p></div>`).join("")}
      <h2 style="font-size:15px;border-left:3px solid #c9a96e;padding-left:10px;margin:20px 0 10px;">🧪 推荐研究方法</h2>
      <div style="display:flex;flex-wrap:wrap;gap:8px;margin-bottom:20px;">${result.methods.map(m=>`<span style="background:#f5f0e8;border:1px solid #e5d5b0;border-radius:20px;padding:4px 12px;font-size:12px;color:#a07840;">${m}</span>`).join("")}</div>
      <h2 style="font-size:15px;border-left:3px solid #c9a96e;padding-left:10px;margin-bottom:10px;">📚 参考文献方向</h2>
      <ul style="margin-bottom:20px;padding-left:20px;">${result.references_direction.map(r=>`<li style="margin-bottom:6px;">${r}</li>`).join("")}</ul>
      <h2 style="font-size:15px;border-left:3px solid #c9a96e;padding-left:10px;margin-bottom:10px;">💡 导师提示</h2>
      <div style="background:#f0faf0;border:1px solid #c6e8c6;border-radius:10px;padding:14px;font-size:14px;line-height:1.7;">${result.tips}</div>`;
  }
  const win = window.open("", "_blank");
  win.document.write(`<!DOCTYPE html><html><head><meta charset="utf-8"><title>分析报告</title>
    <link href="https://fonts.googleapis.com/css2?family=Noto+Serif+SC&display=swap" rel="stylesheet">
    <style>body{font-family:'Noto Serif SC',serif;max-width:700px;margin:40px auto;padding:0 24px;color:#222;line-height:1.6;}</style>
    </head><body>${html}<script>window.onload=()=>window.print();<\/script></body></html>`);
  win.document.close();
}

function ResumeResult({ result, onExport }) {
  const scoreColor = result.score >= 80 ? "#4ade80" : result.score >= 60 ? "#facc15" : "#f87171";
  return (
    <div className="result-card">
      <div className="result-top-bar">
        <span className="result-label">📄 简历分析结果</span>
        <button className="export-btn" onClick={onExport}>⬇ 导出 PDF</button>
      </div>
      <div className="score-row">
        <div className="score-circle" style={{ borderColor: scoreColor }}>
          <span style={{ color: scoreColor }}>{result.score}</span><small>分</small>
        </div>
        <p className="summary-text">{result.summary}</p>
      </div>
      <div className="section"><h4>✅ 亮点</h4><ul>{result.strengths.map((s,i)=><li key={i}>{s}</li>)}</ul></div>
      <div className="section"><h4>🔧 优化建议</h4>
        {result.improvements.map((imp,i)=><div key={i} className="improvement-item"><strong>{imp.title}</strong><p>{imp.detail}</p></div>)}
      </div>
      <div className="section"><h4>🏷️ 建议关键词</h4>
        <div className="tags">{result.keywords.map((k,i)=><span key={i} className="tag">{k}</span>)}</div>
      </div>
      <div className="section rewrite"><h4>✍️ 重写后的个人简介</h4><p>{result.rewritten_summary}</p></div>
    </div>
  );
}

function PaperResult({ result, onExport }) {
  return (
    <div className="result-card">
      <div className="result-top-bar">
        <span className="result-label">🎓 论文指导结果</span>
        <button className="export-btn" onClick={onExport}>⬇ 导出 PDF</button>
      </div>
      <div className="section"><h4>🔍 主题分析</h4><p>{result.topic_analysis}</p></div>
      <div className="section"><h4>❓ 核心研究问题</h4><ul>{result.research_questions.map((q,i)=><li key={i}>{q}</li>)}</ul></div>
      <div className="section"><h4>📋 论文提纲</h4>
        {result.outline.map((o,i)=><div key={i} className="outline-item"><strong>{i+1}. {o.section}</strong><p>{o.content}</p></div>)}
      </div>
      <div className="section"><h4>🧪 推荐研究方法</h4>
        <div className="tags">{result.methods.map((m,i)=><span key={i} className="tag">{m}</span>)}</div>
      </div>
      <div className="section"><h4>📚 参考文献方向</h4><ul>{result.references_direction.map((r,i)=><li key={i}>{r}</li>)}</ul></div>
      <div className="section tips"><h4>💡 导师提示</h4><p>{result.tips}</p></div>
    </div>
  );
}

function UploadZone({ file, onFile, onClear }) {
  const inputRef = useRef();
  const [dragging, setDragging] = useState(false);
  const handleDrop = (e) => { e.preventDefault(); setDragging(false); const f = e.dataTransfer.files[0]; if (f && f.type === "application/pdf") onFile(f); };
  return (
    <div className={`upload-zone ${dragging?"drag-over":""} ${file?"has-file":""}`}
      onDragOver={(e)=>{e.preventDefault();setDragging(true);}} onDragLeave={()=>setDragging(false)}
      onDrop={handleDrop} onClick={()=>!file&&inputRef.current.click()}>
      <input ref={inputRef} type="file" accept=".pdf" style={{display:"none"}} onChange={(e)=>e.target.files[0]&&onFile(e.target.files[0])} />
      {file ? (
        <div className="file-info">
          <span className="file-icon">📄</span>
          <div><p className="file-name">{file.name}</p><p className="file-size">{(file.size/1024).toFixed(0)} KB</p></div>
          <button className="clear-btn" onClick={(e)=>{e.stopPropagation();onClear();}}>✕</button>
        </div>
      ) : (
        <div className="upload-prompt">
          <div className="upload-icon">⬆</div>
          <p className="upload-title">拖拽或点击上传简历 PDF</p>
          <p className="upload-sub">支持 PDF 格式，最大 10MB</p>
        </div>
      )}
    </div>
  );
}

function HistoryPanel({ history, onSelect, onDelete, onClose }) {
  return (
    <div className="history-panel">
      <div className="history-header">
        <span>历史记录 {history.length > 0 && `(${history.length})`}</span>
        <button className="icon-btn" onClick={onClose}>✕</button>
      </div>
      {history.length === 0 ? (
        <div className="history-empty"><p>暂无历史记录</p><small>每次分析后自动保存</small></div>
      ) : (
        <div className="history-list">
          {history.map((item) => (
            <div key={item.id} className="history-item" onClick={()=>onSelect(item)}>
              <div className="history-item-left">
                <span className="history-type-badge">{item.type==="resume"?"📄 简历":"🎓 论文"}</span>
                <p className="history-title">{item.title}</p>
                <p className="history-time">{formatDate(item.timestamp)}</p>
              </div>
              <button className="delete-btn" onClick={(e)=>{e.stopPropagation();onDelete(item.id);}}>🗑</button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default function App() {
  const [activeTab, setActiveTab] = useState(0);
  const [inputMode, setInputMode] = useState("paste");
  const [resumeText, setResumeText] = useState("");
  const [pdfFile, setPdfFile] = useState(null);
  const [paperTopic, setPaperTopic] = useState("");
  const [paperNeed, setPaperNeed] = useState("");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);
  const [currentType, setCurrentType] = useState(null);
  const [currentTitle, setCurrentTitle] = useState("");
  const [error, setError] = useState("");
  const [history, setHistory] = useState(loadHistory);
  const [showHistory, setShowHistory] = useState(false);

  useEffect(() => { saveHistory(history); }, [history]);

  const addToHistory = (type, title, data) => {
    setHistory(prev => [{ id: Date.now(), type, title, data, timestamp: Date.now() }, ...prev].slice(0, 20));
  };

  const handleTabChange = (i) => { setActiveTab(i); setResult(null); setError(""); };

  const handleAnalyze = async () => {
    setError(""); setResult(null);
    if (activeTab === 0) {
      if (inputMode === "paste" && !resumeText.trim()) { setError("请先粘贴你的简历内容"); return; }
      if (inputMode === "upload" && !pdfFile) { setError("请先上传你的简历 PDF 文件"); return; }
    }
    if (activeTab === 1 && !paperTopic.trim()) { setError("请先输入论文主题"); return; }
    setLoading(true);
    try {
      if (activeTab === 0) {
        let messages;
        if (inputMode === "upload" && pdfFile) {
          const base64 = await fileToBase64(pdfFile);
          messages = [{ role: "user", content: [
            { type: "document", source: { type: "base64", media_type: "application/pdf", data: base64 } },
            { type: "text", text: "请分析这份简历PDF，给出详细的优化建议。" }
          ]}];
        } else {
          messages = [{ role: "user", content: `请分析以下简历：\n\n${resumeText}` }];
        }
        const res = await callClaude(RESUME_SYSTEM, messages);
        const title = inputMode === "upload" ? pdfFile.name.replace(".pdf","") : resumeText.slice(0,20)+"...";
        setResult(res); setCurrentType("resume"); setCurrentTitle(title);
        addToHistory("resume", title, res);
      } else {
        const res = await callClaude(PAPER_SYSTEM, [{ role: "user", content: `论文主题：${paperTopic}\n额外需求：${paperNeed || "无"}` }]);
        setResult(res); setCurrentType("paper"); setCurrentTitle(paperTopic);
        addToHistory("paper", paperTopic, res);
      }
    } catch (e) { setError("分析失败，请检查网络或稍后重试。"); }
    setLoading(false);
  };

  const handleSelectHistory = (item) => {
    setResult(item.data); setCurrentType(item.type); setCurrentTitle(item.title);
    setActiveTab(item.type === "resume" ? 0 : 1); setShowHistory(false);
  };

  return (
    <>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Noto+Serif+SC:wght@400;600;700&family=DM+Mono:wght@400;500&display=swap');
        *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }
        body { background: #0c0c10; color: #e8e4d9; font-family: 'Noto Serif SC', serif; min-height: 100vh; }
        .app { max-width: 760px; margin: 0 auto; padding: 48px 24px 80px; }
        .header { text-align: center; margin-bottom: 48px; position: relative; }
        .header-eyebrow { font-family: 'DM Mono', monospace; font-size: 11px; letter-spacing: 0.25em; color: #c9a96e; text-transform: uppercase; margin-bottom: 16px; }
        .header h1 { font-size: clamp(28px, 6vw, 44px); font-weight: 700; line-height: 1.15; color: #f0ebe0; margin-bottom: 12px; }
        .header h1 em { font-style: normal; color: #c9a96e; }
        .header p { color: #7a7268; font-size: 15px; line-height: 1.6; }
        .history-btn { position: absolute; top: 0; right: 0; background: #141410; border: 1px solid #2a2820; border-radius: 10px; padding: 8px 14px; font-family: 'DM Mono', monospace; font-size: 12px; color: #7a7268; cursor: pointer; transition: all 0.2s; display: flex; align-items: center; gap: 6px; }
        .history-btn:hover { color: #c9a96e; border-color: #c9a96e44; }
        .history-badge { background: #c9a96e; color: #0c0c10; border-radius: 10px; padding: 1px 6px; font-size: 10px; font-weight: 700; }
        .history-panel { background: #111109; border: 1px solid #2a2820; border-radius: 16px; margin-bottom: 28px; animation: fadeUp 0.3s ease; }
        .history-header { display: flex; justify-content: space-between; align-items: center; padding: 16px 20px; border-bottom: 1px solid #1e1c16; font-family: 'DM Mono', monospace; font-size: 12px; color: #c9a96e; letter-spacing: 0.1em; }
        .icon-btn { background: none; border: none; color: #5a5650; cursor: pointer; font-size: 14px; padding: 2px 6px; }
        .icon-btn:hover { color: #e8e4d9; }
        .history-empty { padding: 32px; text-align: center; }
        .history-empty p { color: #5a5650; font-size: 14px; margin-bottom: 4px; }
        .history-empty small { color: #3a3830; font-family: 'DM Mono', monospace; font-size: 11px; }
        .history-list { padding: 8px; }
        .history-item { display: flex; align-items: center; justify-content: space-between; padding: 12px 14px; border-radius: 10px; cursor: pointer; transition: background 0.15s; gap: 12px; }
        .history-item:hover { background: #1a1814; }
        .history-item-left { flex: 1; min-width: 0; }
        .history-type-badge { font-family: 'DM Mono', monospace; font-size: 10px; color: #5a5650; display: block; margin-bottom: 4px; }
        .history-title { color: #c8c4b8; font-size: 13px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; margin-bottom: 3px; }
        .history-time { color: #3a3830; font-family: 'DM Mono', monospace; font-size: 11px; }
        .delete-btn { background: none; border: none; color: #3a3830; cursor: pointer; font-size: 14px; padding: 4px; transition: color 0.2s; flex-shrink: 0; }
        .delete-btn:hover { color: #f87171; }
        .tabs { display: flex; border: 1px solid #2a2820; border-radius: 12px; overflow: hidden; margin-bottom: 36px; background: #141410; }
        .tab-btn { flex: 1; padding: 14px; background: none; border: none; color: #5a5650; font-family: 'Noto Serif SC', serif; font-size: 15px; cursor: pointer; transition: all 0.25s; position: relative; }
        .tab-btn.active { color: #c9a96e; background: #1e1c16; }
        .tab-btn.active::after { content: ''; position: absolute; bottom: 0; left: 0; right: 0; height: 2px; background: #c9a96e; }
        .mode-toggle { display: flex; gap: 8px; margin-bottom: 16px; }
        .mode-btn { padding: 7px 16px; border-radius: 8px; border: 1px solid #2a2820; background: none; font-family: 'DM Mono', monospace; font-size: 12px; color: #5a5650; cursor: pointer; transition: all 0.2s; }
        .mode-btn.active { background: #1e1c16; color: #c9a96e; border-color: #c9a96e44; }
        .input-area { background: #111109; border: 1px solid #2a2820; border-radius: 16px; padding: 24px; margin-bottom: 20px; }
        .input-label { font-family: 'DM Mono', monospace; font-size: 11px; letter-spacing: 0.2em; color: #5a5650; text-transform: uppercase; margin-bottom: 10px; display: block; }
        textarea, input[type="text"] { width: 100%; background: #0c0c09; border: 1px solid #242218; border-radius: 10px; color: #d8d4c8; font-family: 'Noto Serif SC', serif; font-size: 14px; line-height: 1.7; padding: 14px 16px; resize: vertical; outline: none; transition: border-color 0.2s; }
        textarea:focus, input[type="text"]:focus { border-color: #c9a96e55; }
        textarea::placeholder, input::placeholder { color: #3a3830; }
        .gap { margin-top: 16px; }
        .upload-zone { border: 1.5px dashed #2a2820; border-radius: 12px; padding: 36px 24px; text-align: center; cursor: pointer; transition: all 0.2s; background: #0c0c09; }
        .upload-zone:hover, .upload-zone.drag-over { border-color: #c9a96e66; background: #141410; }
        .upload-zone.has-file { border-style: solid; border-color: #2a2820; cursor: default; padding: 20px 24px; }
        .upload-icon { font-size: 28px; margin-bottom: 12px; opacity: 0.4; }
        .upload-title { color: #b8b4a8; font-size: 15px; margin-bottom: 6px; }
        .upload-sub { color: #3a3830; font-family: 'DM Mono', monospace; font-size: 11px; }
        .file-info { display: flex; align-items: center; gap: 14px; text-align: left; }
        .file-icon { font-size: 28px; flex-shrink: 0; }
        .file-name { color: #d8d4c8; font-size: 14px; margin-bottom: 3px; word-break: break-all; }
        .file-size { color: #5a5650; font-family: 'DM Mono', monospace; font-size: 11px; }
        .clear-btn { margin-left: auto; background: none; border: 1px solid #2a2820; border-radius: 6px; color: #5a5650; padding: 4px 8px; cursor: pointer; font-size: 12px; flex-shrink: 0; transition: all 0.2s; }
        .clear-btn:hover { color: #f87171; border-color: #4a1515; }
        .btn { width: 100%; padding: 16px; background: #c9a96e; color: #0c0c10; border: none; border-radius: 12px; font-family: 'Noto Serif SC', serif; font-size: 16px; font-weight: 700; cursor: pointer; transition: all 0.2s; letter-spacing: 0.05em; }
        .btn:hover:not(:disabled) { background: #d4b87a; transform: translateY(-1px); }
        .btn:disabled { opacity: 0.5; cursor: not-allowed; }
        .loading { text-align: center; padding: 48px 0; }
        .spinner { width: 36px; height: 36px; border: 2px solid #2a2820; border-top-color: #c9a96e; border-radius: 50%; margin: 0 auto 16px; animation: spin 0.8s linear infinite; }
        @keyframes spin { to { transform: rotate(360deg); } }
        .loading p { font-family: 'DM Mono', monospace; font-size: 12px; color: #5a5650; letter-spacing: 0.1em; }
        .error { background: #1a0f0f; border: 1px solid #4a1515; border-radius: 10px; padding: 12px 16px; color: #f87171; font-size: 14px; margin-bottom: 16px; }
        .result-card { background: #111109; border: 1px solid #2a2820; border-radius: 16px; padding: 28px; margin-top: 28px; animation: fadeUp 0.4s ease; }
        @keyframes fadeUp { from { opacity: 0; transform: translateY(12px); } to { opacity: 1; transform: translateY(0); } }
        .result-top-bar { display: flex; justify-content: space-between; align-items: center; margin-bottom: 24px; padding-bottom: 16px; border-bottom: 1px solid #1e1c16; }
        .result-label { font-family: 'DM Mono', monospace; font-size: 12px; color: #5a5650; letter-spacing: 0.08em; }
        .export-btn { background: #1e1c16; border: 1px solid #2a2820; border-radius: 8px; padding: 7px 14px; font-family: 'DM Mono', monospace; font-size: 12px; color: #c9a96e; cursor: pointer; transition: all 0.2s; }
        .export-btn:hover { background: #2a2820; }
        .score-row { display: flex; align-items: center; gap: 20px; margin-bottom: 28px; padding-bottom: 24px; border-bottom: 1px solid #1e1c16; }
        .score-circle { min-width: 72px; height: 72px; border-radius: 50%; border: 2px solid; display: flex; flex-direction: column; align-items: center; justify-content: center; flex-shrink: 0; }
        .score-circle span { font-size: 26px; font-weight: 700; line-height: 1; }
        .score-circle small { font-size: 11px; color: #7a7268; }
        .summary-text { font-size: 15px; color: #c8c4b8; line-height: 1.6; }
        .section { margin-bottom: 24px; }
        .section h4 { font-size: 13px; font-weight: 600; color: #c9a96e; letter-spacing: 0.05em; margin-bottom: 12px; font-family: 'DM Mono', monospace; }
        .section ul { list-style: none; padding: 0; }
        .section ul li { padding: 6px 0 6px 16px; position: relative; color: #b8b4a8; font-size: 14px; line-height: 1.6; }
        .section ul li::before { content: '—'; position: absolute; left: 0; color: #3a3830; }
        .section p { color: #b8b4a8; font-size: 14px; line-height: 1.7; }
        .improvement-item { background: #0c0c09; border-left: 2px solid #c9a96e33; border-radius: 0 8px 8px 0; padding: 12px 14px; margin-bottom: 10px; }
        .improvement-item strong { display: block; color: #e0dbd0; font-size: 14px; margin-bottom: 6px; }
        .improvement-item p { color: #7a7268; font-size: 13px; }
        .outline-item { padding: 10px 0; border-bottom: 1px solid #1a1814; }
        .outline-item:last-child { border-bottom: none; }
        .outline-item strong { display: block; color: #d8d4c8; font-size: 14px; margin-bottom: 4px; }
        .outline-item p { color: #7a7268; font-size: 13px; }
        .tags { display: flex; flex-wrap: wrap; gap: 8px; }
        .tag { background: #1e1c16; border: 1px solid #2a2820; border-radius: 20px; padding: 4px 12px; font-family: 'DM Mono', monospace; font-size: 12px; color: #c9a96e; }
        .rewrite { background: #0e0e0b; border: 1px solid #2a2820; border-radius: 12px; padding: 16px; }
        .tips { background: #0e110e; border: 1px solid #1a2a1a; border-radius: 12px; padding: 16px; }
        .tips h4 { color: #4ade80 !important; }
        .divider { height: 1px; background: linear-gradient(90deg, transparent, #2a2820, transparent); margin: 32px 0; }
      `}</style>

      <div className="app">
        <div className="header">
          <p className="header-eyebrow">AI 智能助手 · Beta</p>
          <h1>让 <em>AI</em> 帮你<br />走得更远</h1>
          <p>简历优化 · 学术论文指导<br />专业分析，一键生成</p>
          <button className="history-btn" onClick={() => setShowHistory(v => !v)}>
            🕘 历史{history.length > 0 && <span className="history-badge">{history.length}</span>}
          </button>
        </div>

        {showHistory && <HistoryPanel history={history} onSelect={handleSelectHistory} onDelete={(id)=>setHistory(prev=>prev.filter(h=>h.id!==id))} onClose={()=>setShowHistory(false)} />}

        <div className="tabs">
          {TABS.map((t, i) => (
            <button key={i} className={`tab-btn ${activeTab===i?"active":""}`} onClick={()=>handleTabChange(i)}>
              {i===0?"📄 ":"🎓 "}{t}
            </button>
          ))}
        </div>

        {activeTab === 0 && (
          <div className="input-area">
            <div className="mode-toggle">
              <button className={`mode-btn ${inputMode==="paste"?"active":""}`} onClick={()=>{setInputMode("paste");setResult(null);}}>✏️ 粘贴文字</button>
              <button className={`mode-btn ${inputMode==="upload"?"active":""}`} onClick={()=>{setInputMode("upload");setResult(null);}}>📎 上传 PDF</button>
            </div>
            {inputMode === "paste"
              ? <><label className="input-label">粘贴你的简历内容</label><textarea rows={10} placeholder={"将你的简历文字粘贴到这里...\n\n包括：个人信息、教育背景、工作/实习经历、技能、项目经历等"} value={resumeText} onChange={(e)=>setResumeText(e.target.value)} /></>
              : <><label className="input-label">上传简历 PDF</label><UploadZone file={pdfFile} onFile={setPdfFile} onClear={()=>setPdfFile(null)} /></>
            }
          </div>
        )}

        {activeTab === 1 && (
          <div className="input-area">
            <label className="input-label">论文主题</label>
            <input type="text" placeholder="例如：人工智能对教育公平的影响研究" value={paperTopic} onChange={(e)=>setPaperTopic(e.target.value)} />
            <div className="gap">
              <label className="input-label">额外需求（选填）</label>
              <textarea rows={4} placeholder="例如：本科毕业论文，约8000字，偏定量研究方法..." value={paperNeed} onChange={(e)=>setPaperNeed(e.target.value)} />
            </div>
          </div>
        )}

        {error && <div className="error">⚠️ {error}</div>}
        <button className="btn" onClick={handleAnalyze} disabled={loading}>
          {loading ? "分析中..." : activeTab===0 ? "🔍 开始分析简历" : "🎓 生成论文指导"}
        </button>
        {loading && <div className="loading"><div className="spinner" /><p>AI 正在深度分析，请稍候...</p></div>}
        {result && !loading && (
          <>
            <div className="divider" />
            {currentType === "resume"
              ? <ResumeResult result={result} onExport={()=>exportToPDF("resume", result, currentTitle)} />
              : <PaperResult result={result} onExport={()=>exportToPDF("paper", result, currentTitle)} />}
          </>
        )}
      </div>
    </>
  );
}
