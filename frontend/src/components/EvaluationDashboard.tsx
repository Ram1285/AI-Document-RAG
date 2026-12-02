import { useEffect, useMemo, useState } from 'react'
import { listDocuments, listEvalChunks, listEvalDatasets, listEvalRuns, listEvalVersions, rateFaithfulness, runEvaluation, saveEvalDataset, type DocumentRecord, type EvalChunk, type EvalExample, type EvalRun, type EvalVersion } from '../lib/api'
import '../styles/evaluation.css'

const planned = ['v4_optimized']
const metricLabels = ['recall@1', 'recall@3', 'recall@5', 'recall@10', 'mrr', 'ndcg@1', 'ndcg@3', 'ndcg@5', 'ndcg@10', 'answer_faithfulness', 'faithfulness_review_coverage', 'response_latency_ms']
const formatMetric = (key: string, value: number | null | undefined) => value == null ? 'Pending' : key === 'response_latency_ms' ? `${Math.round(value)} ms` : `${(value * 100).toFixed(1)}%`

export function EvaluationDashboard() {
  const [versions, setVersions] = useState<EvalVersion[]>([])
  const [documents, setDocuments] = useState<DocumentRecord[]>([])
  const [datasets, setDatasets] = useState<Array<{id:string;name:string;examples:EvalExample[]}>>([])
  const [runs, setRuns] = useState<EvalRun[]>([])
  const [dataset, setDataset] = useState('')
  const [datasetName, setDatasetName] = useState('')
  const [docId, setDocId] = useState('')
  const [chunks, setChunks] = useState<EvalChunk[]>([])
  const [question, setQuestion] = useState('')
  const [relevant, setRelevant] = useState<string[]>([])
  const [examples, setExamples] = useState<EvalExample[]>([])
  const [selectedVersions, setSelectedVersions] = useState(['v1_basic','v2_hybrid','v3_reranked'])
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState('')
  const [error, setError] = useState('')

  const refresh = async (forDataset = dataset) => {
    const [vs, docs, ds, rs] = await Promise.all([listEvalVersions(), listDocuments(), listEvalDatasets(), listEvalRuns(forDataset || undefined)])
    setVersions(vs); setDocuments(docs); setDatasets(ds); setRuns(rs)
    if (!datasetName && ds[0]) setDatasetName(ds[0].name)
  }
  useEffect(() => { refresh().catch((e: Error) => setError(e.message)) }, [])
  useEffect(() => { if (docId) listEvalChunks(docId).then(setChunks).catch((e: Error) => setError(e.message)); else setChunks([]) }, [docId])
  const latest = runs[0]
  const groups = latest?.results ?? []
  const rows = useMemo(() => groups.map(group => ({ group, label: versions.find(v => v.id === group.version)?.label ?? group.version })), [groups, versions])

  const addExample = () => {
    if (!question.trim() || !docId || !relevant.length) { setError('Add a question, choose a document, and label at least one relevant chunk.'); return }
    setExamples(items => [...items, {question: question.trim(), document_id: docId, relevant_chunk_ids: relevant}])
    setQuestion(''); setRelevant([]); setError('')
  }
  const saveDataset = async () => {
    if (!datasetName.trim() || !examples.length) { setError('Give this dataset a name and add at least one example.'); return }
    setBusy(true); setError('')
    try { await saveEvalDataset(datasetName.trim(), examples); setDataset(datasetName.trim()); setExamples([]); setNotice('Labeled dataset saved.'); await refresh(datasetName.trim()) }
    catch (e) { setError((e as Error).message) } finally { setBusy(false) }
  }
  const evaluate = async () => {
    if (!dataset) { setError('Select a saved evaluation dataset first.'); return }
    setBusy(true); setError(''); setNotice('Evaluation is running. Ollama answer generation may take time.')
    try { await runEvaluation(dataset, selectedVersions); setNotice('Evaluation run saved.'); await refresh(dataset) }
    catch (e) { setError((e as Error).message); setNotice('') } finally { setBusy(false) }
  }
  const rate = async (version: string, index: number, value: number) => {
    if (!latest) return
    try { await rateFaithfulness(latest.id, version, index, value); await refresh(dataset) }
    catch (e) { setError((e as Error).message) }
  }

  return <section className="section eval" id="evaluation">
    <div className="shell">
      <div className="section-head"><div><p className="eyebrow">RAG quality lab</p><h2>Compare each <em>version.</em></h2></div><p className="section-head__intro">Run your own labeled questions against the actual retrieval pipelines. No sample scores are included.</p></div>
      <div className="eval__pipeline">{versions.map((v, i) => <div className={`eval__version ${v.status}`} key={v.id}><span>V{i + 1}</span><strong>{v.label}</strong><small>{v.description}</small><em>{v.status === 'implemented' ? 'Implemented' : 'Pending implementation'}</em></div>)}</div>
      <div className="eval__layout">
        <div className="eval__card">
          <p className="eyebrow">Build a labeled dataset</p><h3>Tell us which chunks answer each question.</h3>
          <label>Dataset name<input value={datasetName} onChange={e=>setDatasetName(e.target.value)} placeholder="e.g. Internship JD questions" /></label>
          <label>Document<select value={docId} onChange={e=>{setDocId(e.target.value);setRelevant([])}}><option value="">Choose an uploaded document</option>{documents.map(doc=><option key={doc.id} value={doc.id}>{doc.original_filename}</option>)}</select></label>
          <label>Question<textarea value={question} onChange={e=>setQuestion(e.target.value)} placeholder="What skills are required?" rows={2}/></label>
          {chunks.length > 0 && <div className="eval__chunk-list"><span>Select every relevant chunk</span>{chunks.map((chunk,i)=><label className="eval__chunk" key={chunk.id}><input type="checkbox" checked={relevant.includes(chunk.id)} onChange={e=>setRelevant(old=>e.target.checked?[...old,chunk.id]:old.filter(id=>id!==chunk.id))}/><span><b>Chunk {i+1} · page {chunk.page_number ?? 'n/a'}</b>{chunk.text.slice(0,260)}{chunk.text.length>260?'…':''}</span></label>)}</div>}
          <div className="eval__actions"><button className="btn btn--quiet btn--sm" onClick={addExample}>Add question{examples.length ? ` (${examples.length})` : ''}</button><button className="btn btn--primary btn--sm" onClick={saveDataset} disabled={busy||!examples.length}>Save dataset</button></div>
          <p className="eval__hint">Adding examples creates a reusable benchmark. Saving an existing name replaces its examples.</p>
        </div>
        <div className="eval__card eval__run">
          <p className="eyebrow">Run and compare</p><h3>Choose versions to evaluate.</h3>
          <label>Dataset<select value={dataset} onChange={e=>{setDataset(e.target.value);refresh(e.target.value).catch((err:Error)=>setError(err.message))}}><option value="">Choose saved dataset</option>{datasets.map(d=><option key={d.id} value={d.name}>{d.name} ({d.examples.length} questions)</option>)}</select></label>
          <div className="eval__checks">{versions.filter(v=>v.status==='implemented').map(v=><label key={v.id}><input type="checkbox" checked={selectedVersions.includes(v.id)} onChange={e=>setSelectedVersions(old=>e.target.checked?[...old,v.id]:old.filter(id=>id!==v.id))}/>{v.label}</label>)}</div>
          <button className="btn btn--primary" onClick={evaluate} disabled={busy||!dataset||!selectedVersions.length}>{busy?'Running…':'Run evaluation'}</button>
          <p className="eval__hint">Each version runs the same questions and answer model. Latency includes retrieval and answer generation.</p>
          {notice&&<p className="eval__notice">{notice}</p>}{error&&<p className="eval__error">{error}</p>}
        </div>
      </div>
      <div className="eval__card eval__results">
        <div className="eval__results-head"><div><p className="eyebrow">Historical results</p><h3>{latest ? `${latest.dataset_name} · ${new Date(latest.created_at).toLocaleString()}` : 'No evaluation runs yet'}</h3></div><label>Run<select value={latest?.id ?? ''} onChange={e=>{const run=runs.find(item=>item.id===e.target.value);if(run)setRuns([run,...runs.filter(r=>r.id!==run.id)])}}><option value="">Latest run</option>{runs.map(run=><option key={run.id} value={run.id}>{new Date(run.created_at).toLocaleString()}</option>)}</select></label></div>
        {!latest ? <p className="eval__empty">Metrics are pending until you add labeled questions and run an evaluation.</p> : <>
          <div className="eval__charts">{['recall@5','mrr','ndcg@5','answer_faithfulness','response_latency_ms'].map(metric=>{const values=rows.map(({group})=>group.metrics[metric]).filter((v):v is number=>v!=null);const max=Math.max(...values,1);return <div className="eval__mini-chart" key={metric}><h4>{metric.replaceAll('_',' ')}</h4>{rows.map(({group,label})=>{const value=group.metrics[metric];const width=value==null?0:metric==='response_latency_ms'?Math.max(2,(value/max)*100):Math.max(2,value*100);return <div className="eval__bar-row" key={group.version}><span>{label}</span><div><i style={{width:`${Math.min(width,100)}%`}}/></div><b>{formatMetric(metric,value)}</b></div>})}</div>})}</div>
          <div className="eval__table-wrap"><table><thead><tr><th>Metric</th>{rows.map(({group,label})=><th key={group.version}>{label}</th>)}</tr></thead><tbody>{metricLabels.map(metric=><tr key={metric}><th>{metric.replaceAll('_',' ')}</th>{rows.map(({group},i)=>{const value=group.metrics[metric];const previous=i?rows[i-1].group.metrics[metric]:null;const delta=value!=null&&previous!=null?value-previous:null;const lowerBetter=metric==='response_latency_ms';const kind=delta==null?'':Math.abs(delta)<0.0001?'same':(lowerBetter?delta<0:delta>0)?'up':'down';return <td key={group.version}><strong>{formatMetric(metric,value)}</strong>{delta!=null&&<small className={`eval__delta ${kind}`}>{kind==='up'?'Improved':kind==='down'?'Regressed':kind==='same'?'No change':''} {metric==='response_latency_ms'?`${Math.round(Math.abs(delta))} ms`:`${Math.abs(delta*100).toFixed(1)} pts`}</small>}</td>})}</tr>)}</tbody></table></div>
          <p className="eval__hint">Comparison is against the immediately previous displayed version. Lower latency is better. Faithfulness is a human rating (grounded = 1, ungrounded = 0).</p>
          {rows.map(({group,label})=><div className="eval__review" key={group.version}><h4>Review answers · {label}</h4>{group.examples.map(example=><article key={example.example_index}><p><b>Q:</b> {example.question}</p><p><b>A:</b> {example.answer}</p><details><summary>Retrieved evidence ({example.sources?.length ?? 0} chunks)</summary>{example.sources?.map((source,i)=><p className="eval__evidence" key={`${source.filename}-${i}`}><b>{source.filename}, page {source.page_number ?? 'n/a'}:</b> {source.text}</p>)}</details><div><span>{example.faithfulness==null?'Faithfulness pending review':`Faithfulness: ${example.faithfulness ? 'Grounded' : 'Not grounded'}`}</span><button onClick={()=>rate(group.version,example.example_index,1)}>Grounded</button><button onClick={()=>rate(group.version,example.example_index,0)}>Not grounded</button></div></article>)}</div>)}
        </>}
      </div>
      <p className="eval__hint">Planned: {planned.map(id=>versions.find(v=>v.id===id)?.label ?? id).join(', ')}. These versions and metrics remain pending until implemented and evaluated.</p>
    </div>
  </section>
}
