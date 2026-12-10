import GlobalHelpCentre from "./GlobalHelpCentre";
import AboutInkKathe from "./AboutInkKathe";
import ReferenceLibrary from "./ReferenceLibrary";
import {useState} from 'react'
import {Clapperboard,Plus,ArrowUpRight,Search,FolderOpen,Film,FileText,Layers,Clock,ChevronRight} from 'lucide-react'
import {type Project,type Kind,project} from '../model'
export default function Dashboard({projects,onCreate,onOpen,onImport}:{projects:Project[];onCreate:(p:Project)=>void;onOpen:(id:string)=>void;onImport:()=>void}){
 const [search,setSearch]=useState(''),[creating,setCreating]=useState(false),[title,setTitle]=useState(''),[author,setAuthor]=useState(''),[kind,setKind]=useState<Kind>('Short film')
 const filtered=projects.filter(p=>p.title.toLowerCase().includes(search.toLowerCase())).sort((a,b)=>b.updated-a.updated)
 return <div className="dashboard"><aside className="home-sidebar"><div className="brand"><img className="inkkathe-brand-icon" src="/branding/inkkathe.png" alt="InkKathe" /><div>INKKATHE<small>WRITING STUDIO</small></div></div><div className="nav-label">WORKSPACE</div><button className="nav-item selected"><FolderOpen size={17}/> My projects</button><button className="nav-item" onClick={onImport}><FileText size={17}/> Import project</button><ReferenceLibrary />
<AboutInkKathe />


        <div className="nav-label">
          SUPPORT
        </div>

        <GlobalHelpCentre />

        <div className="sidebar-bottom"><div className="offline-dot"/> Offline workspace <small>Version 1.0.0 Beta</small></div></aside><main className="dashboard-main"><header className="topline"><span>Workspace <ChevronRight size={14}/> My projects</span><button className="secondary" onClick={onImport}><FolderOpen size={16}/> Open file</button></header><div className="dashboard-content"><div className="eyebrow">YOUR WRITING ROOM</div><div className="hero"><div><h1>Every story begins<br/>somewhere.</h1><p>A quiet space for your next film.</p></div><div className="hero-decoration"><Clapperboard size={108} strokeWidth={0.65}/><span>FADE IN.</span></div></div><div className="section-head"><div><h2>Projects</h2><p>{projects.length} {projects.length===1?'project':'projects'} in your workspace</p></div><button className="primary" onClick={()=>{setTitle('');setAuthor('');setCreating(true)}}><Plus size={17}/> New project</button></div><label className="search"><Search size={17}/><input placeholder="Find a project..." value={search} onChange={e=>setSearch(e.target.value)}/></label><div className="project-grid">{filtered.map(p=><button className="project-card" key={p.id} onClick={()=>onOpen(p.id)}><div className="project-cover"><span className="project-kind">{p.kind}</span>{p.kind==='Series'?<Layers size={38} strokeWidth={1}/>:<Film size={38} strokeWidth={1}/>}<ArrowUpRight className="project-arrow" size={17}/></div><div className="project-info"><h3>{p.title}</h3><p>{p.author||'Untitled author'}</p><div className="meta"><span>{p.scenes.length} scenes</span><span><Clock size={13}/>{new Date(p.updated).toLocaleDateString()}</span></div></div></button>)}{!filtered.length&&<div className="empty-state"><FileText size={38} strokeWidth={1}/><h3>{search?'No matching projects':'Nothing written yet'}</h3><p>{search?'Try another search.':'Create your first project and begin with an idea.'}</p>{!search&&<button className="secondary" onClick={()=>setCreating(true)}>Create project</button>}</div>}</div></div></main>{creating&&<div className="modal-backdrop"><form className="modal" onSubmit={e=>{e.preventDefault();if(title.trim())onCreate(project(title.trim(),author.trim(),kind))}}><div className="eyebrow">NEW PROJECT</div><h2>Start a story</h2><label>Project title<input autoFocus required value={title} onChange={e=>setTitle(e.target.value)} placeholder="Untitled film"/></label><label>Written by<input value={author} onChange={e=>setAuthor(e.target.value)} placeholder="Writer's name"/></label><label>Format<select value={kind} onChange={e=>setKind(e.target.value as Kind)}>{[
            "Short film",
            "Feature film",
            "Web series",
            "Instagram series"
          ].map(k=><option key={k}>{k}</option>)}</select></label><div className="modal-actions"><button type="button" className="secondary" onClick={()=>setCreating(false)}>Cancel</button><button className="primary" type="submit">Create project <ArrowUpRight size={16}/></button></div></form></div>}</div>
}
