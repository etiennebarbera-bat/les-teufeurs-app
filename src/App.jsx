import React,{useEffect,useMemo,useRef,useState}from'react';
import{supabase,configured}from'./supabase';
const APP_STYLES = "/* Styles complémentaires pour les filtres multi-sélection et le profil. */\n.filters{display:flex;flex-wrap:wrap;align-items:center;justify-content:flex-end;gap:8px;max-width:100%}\n.multi-filter{position:relative;min-width:148px;font-family:var(--mono);font-size:9px;letter-spacing:.03em}\n.multi-filter-trigger{width:100%;display:flex;align-items:center;justify-content:space-between;gap:12px;padding:10px 11px;border:1px solid #34342e;background:#111;color:#c8c8bd;text-align:left;font:inherit;letter-spacing:inherit;min-height:37px}\n.multi-filter-trigger:hover,.multi-filter-trigger.has-selection{border-color:var(--green);color:var(--green)}\n.multi-filter-trigger span{font:14px 'DM Sans',sans-serif;color:var(--green)}\n.multi-filter-menu{position:absolute;z-index:20;top:calc(100% + 5px);left:0;width:max(100%,205px);max-height:260px;overflow:auto;padding:6px;background:#131312;border:1px solid #3a3a32;box-shadow:0 12px 28px #000a}\n.multi-filter-option{display:flex;align-items:center;gap:9px;padding:9px 7px;color:#d1d1c8;cursor:pointer;font:11px 'DM Sans',sans-serif;letter-spacing:0}\n.multi-filter-option:hover{background:#ffffff0a}\n.multi-filter-option input{accent-color:var(--green);width:14px;height:14px;margin:0}\n.multi-filter-empty{display:block;padding:10px;color:#888;font:10px var(--mono)}\n.reset-filters{border:1px solid #393933;background:transparent;color:var(--green);padding:10px 11px;font:9px var(--mono);letter-spacing:.08em;min-height:37px}\n.reset-filters:hover{border-color:var(--green)}\n.avatar-upload{display:grid;gap:10px;color:#9c9c92;font:9px var(--mono);letter-spacing:.12em}\n.avatar-upload-row{display:flex;align-items:center;gap:13px;flex-wrap:wrap}\n.avatar-preview{width:62px;height:62px;border:1px solid #393933;background:#1a1a17;color:var(--green);display:grid;place-items:center;border-radius:50%;overflow:hidden}\n.avatar-preview img{width:100%;height:100%;object-fit:cover}\n.avatar-file-label{margin:0;cursor:pointer}\n.avatar-upload input[type=file]{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap}\n.avatar-upload>small{color:#78786f;font:10px 'DM Sans',sans-serif;letter-spacing:0}\n.password-card{margin-top:24px}\n.password-card h2{grid-column:span 2;margin:0;color:#eee;font:700 29px var(--display)}\n@media(max-width:760px){.filters{justify-content:flex-start}.multi-filter{flex:1 1 calc(50% - 8px);min-width:135px}.filters .reset-filters{flex:1 1 100%}.password-card h2{grid-column:auto}}\n\n/* Admin member identity: compact circular portrait with initials fallback. */\n.member-admin-row .member-admin-identity{display:flex;align-items:center;gap:12px;min-width:0}\n.member-admin-avatar{width:42px;height:42px;flex:0 0 42px;border:1px solid #414236;border-radius:50%;overflow:hidden;display:grid;place-items:center;background:#202318;color:var(--green);font:700 15px var(--display);letter-spacing:.04em}\n.member-admin-avatar img{width:100%;height:100%;object-fit:cover;display:block}\n.member-admin-copy{display:grid;gap:6px;min-width:0}\n.member-admin-copy>b{font-size:13px}\n.member-status{font:8px var(--mono);letter-spacing:.08em;color:var(--green);white-space:nowrap}\n\n/* Espace personnel : agenda, archives et line-up déjà vécu. */\n.member-events{margin-top:42px;border-top:1px solid #30302b;padding-top:24px}\n.member-section-heading{margin-bottom:20px}\n.member-section-heading h2{font:700 34px/.98 var(--display);margin:9px 0 7px;color:#f1f1ec}\n.member-section-heading h2 small{display:inline-grid;place-items:center;min-width:27px;height:23px;padding:0 7px;margin-left:6px;border:1px solid #414435;color:var(--green);font:10px var(--mono);vertical-align:middle}\n.member-section-heading p{margin:0;color:#85857d;font-size:12px;line-height:1.6}\n.member-empty{min-height:104px;border:1px dashed #34342f;display:flex;align-items:center;justify-content:center;gap:10px;padding:22px;text-align:center;color:#85857d;font:11px/1.7 'DM Sans',sans-serif}\n.member-empty svg{flex:0 0 auto;color:var(--green)}\n.member-artists{padding-bottom:5px}\n.seen-artists-list{display:flex;flex-wrap:wrap;align-items:center;gap:10px 12px;padding:17px 18px;border:1px solid #30302b;background:linear-gradient(110deg,#c7ff0008,transparent 44%),#111}\n.seen-artists-list>a,.seen-artists-list>span:not(.seen-artist-separator){display:inline-flex;align-items:center;gap:5px;color:#e6e6dc;font-size:13px}\n.seen-artists-list>a{color:var(--green);border-bottom:1px solid #c7ff0044}\n.seen-artists-list>a:hover{color:#e2ff8d;border-color:var(--green)}\n.seen-artist-separator{color:#55564b;font:16px var(--mono)}\n@media(max-width:760px){.member-events{margin-top:33px;padding-top:20px}.member-section-heading h2{font-size:30px}.member-empty{padding:18px 14px}}\n\n/* Artistes vus : portrait rond, dans le même esprit que l'avatar membre. */\n.seen-artists-list .seen-artist{display:inline-flex;align-items:center;gap:8px;color:#e6e6dc;font-size:13px;text-decoration:none}\n.seen-artists-list a.seen-artist{color:var(--green);border-bottom:1px solid #c7ff0044}\n.seen-artists-list a.seen-artist:hover{color:#e2ff8d;border-color:var(--green)}\n.seen-artist-avatar{width:34px;height:34px;flex:0 0 34px;display:grid;place-items:center;overflow:hidden;border:1px solid #414236;border-radius:50%;background:#202318;color:var(--green);font:700 11px var(--display);letter-spacing:.04em}\n.seen-artist-avatar img{display:block;width:100%;height:100%;object-fit:cover}\n/* DJ Sets : cards, player et actions de modération. */\n.djset-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,320px),1fr));gap:18px;margin-top:22px}.djset-card{min-width:0;border:1px solid #30302b;background:#111;overflow:hidden}.djset-cover{height:175px;background:linear-gradient(0deg,#0009,transparent 60%),#191a14 center/cover;position:relative;display:flex;align-items:flex-end;padding:16px}.djset-cover-tag{font:9px var(--mono);letter-spacing:.12em;color:var(--green);background:#080908cf;padding:7px 9px}.djset-body{padding:15px 17px}.djset-body h3{margin:3px 0 6px;color:#f1f1ec;font:700 24px/1.05 var(--display)}.djset-artist-row{display:flex;align-items:center;gap:9px;min-height:34px}.djset-artist-row .seen-artist-avatar{width:34px;height:34px;flex:0 0 34px}.djset-artist{color:var(--green);font-size:12px}.djset-vibe{margin:10px 0;color:#aaa;font:9px var(--mono);letter-spacing:.08em}.djset-player{width:100%;aspect-ratio:16/9;border:0;background:#080908;margin-top:8px}.djset-actions{display:flex;gap:8px;flex-wrap:wrap;margin-top:12px}.djset-status{font:9px var(--mono);color:#d1d1c8}.djset-status.pending{color:#ffd26a}.djset-toolbar{display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap}.djset-toolbar p{color:#888;font-size:12px}.djset-link{display:inline-flex;align-items:center;gap:6px;color:var(--green);font:9px var(--mono);letter-spacing:.08em;margin-top:11px}.djset-suggestions{display:grid;gap:5px;margin-top:5px}.djset-suggestions button{padding:9px;text-align:left;background:#161713;border:1px solid #34342e;color:#ddd;font:12px 'DM Sans',sans-serif}.djset-suggestions button:hover{border-color:var(--green)}\n\n";
import{Activity,ArrowDownRight,ArrowLeft,ArrowUpRight,CalendarDays,Check,ChevronRight,Clock,ExternalLink,MapPin,Menu,Music2,Plus,Radio,Settings,ShieldCheck,Ticket,Users,X,LogOut,Mail,Lock,UserRound,LoaderCircle,Share2,Trash2,Edit3,Send,CalendarPlus,AlertTriangle}from'lucide-react';
const GREEN='#c7ff00';
const dateFmt=(d,opt={day:'numeric',month:'long',year:'numeric'})=>d?new Date(d).toLocaleDateString('fr-FR',opt):'Date à confirmer';
const timeFmt=d=>d?new Date(d).toLocaleTimeString('fr-FR',{hour:'2-digit',minute:'2-digit'}):'';
const splitVibes=str=>typeof str==='string'?str.split(/[,;/]/).map(v=>v.trim().replace(/\s+/g,' ')).filter(Boolean):[];
const normVibe=str=>String(str??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('fr').trim().replace(/\s+/g,' ');
const vibeLabel=str=>{const value=String(str??'').trim().replace(/\s+/g,' ');return value?value.charAt(0).toLocaleUpperCase('fr')+value.slice(1):''};
const uniqueVibes=events=>[...events.flatMap(e=>splitVibes(e.vibe)).reduce((map,vibe)=>{const key=normVibe(vibe);if(key&&!map.has(key))map.set(key,vibeLabel(vibe));return map},new Map()).values()].sort((a,b)=>a.localeCompare(b,'fr'));
const esc=s=>String(s||'').replace(/[\\,;]/g,'\\$&').replace(/\n/g,'\\n');
function calendarUrls(ev){const start=ev.date_debut?new Date(ev.date_debut):new Date();const end=ev.date_fin?new Date(ev.date_fin):new Date(start.getTime()+4*3600000);const stamp=d=>d.toISOString().replace(/[-:]/g,'').replace(/\.\d{3}/,'');const desc=[ev.description,ev.artistes&&`Artistes : ${ev.artistes}`,ev.url_officielle].filter(Boolean).join('\n');let g=new URL('https://calendar.google.com/calendar/render');g.searchParams.set('action','TEMPLATE');g.searchParams.set('text',ev.titre);g.searchParams.set('dates',`${stamp(start)}/${stamp(end)}`);g.searchParams.set('details',desc);g.searchParams.set('location',[ev.lieu,ev.ville].filter(Boolean).join(', '));return{google:g.toString(),ics:`BEGIN:VCALENDAR\r\nVERSION:2.0\r\nPRODID:-//Les Teufeurs//FR\r\nBEGIN:VEVENT\r\nUID:${ev.id||Date.now()}@lesteufeurs\r\nDTSTAMP:${stamp(new Date())}\r\nDTSTART:${stamp(start)}\r\nDTEND:${stamp(end)}\r\nSUMMARY:${esc(ev.titre)}\r\nLOCATION:${esc([ev.lieu,ev.ville].filter(Boolean).join(', '))}\r\nDESCRIPTION:${esc(desc)}\r\nEND:VEVENT\r\nEND:VCALENDAR`};}
const blankEvent={titre:'',date_debut:'',date_fin:'',ville:'',lieu:'',artistes:'',prix:'',url_officielle:'',description:'',image_url:'',google_maps_url:'',vibe:''};
function App(){
 const [session,setSession]=useState(null),[profile,setProfile]=useState(null),[events,setEvents]=useState([]),[parts,setParts]=useState([]),[attendees,setAttendees]=useState({}),[suggestions,setSuggestions]=useState([]),[members,setMembers]=useState([]),[loading,setLoading]=useState(true),[authMode,setAuthMode]=useState('login'),[authBusy,setAuthBusy]=useState(false),[msg,setMsg]=useState(''),[error,setError]=useState(''),[tab,setTab]=useState('soirées'),[selected,setSelected]=useState(null),[showSuggest,setShowSuggest]=useState(false),[editEvent,setEditEvent]=useState(null),[profileForm,setProfileForm]=useState({}),[installPrompt,setInstallPrompt]=useState(null),[pastEvents,setPastEvents]=useState([]),[showPast,setShowPast]=useState(false),[fMonth,setFMonth]=useState([]),[fVibe,setFVibe]=useState([]),[fLieu,setFLieu]=useState([]),[fVille,setFVille]=useState([]),[avatarPreview,setAvatarPreview]=useState(''),[avatarBusy,setAvatarBusy]=useState(false),[passwordBusy,setPasswordBusy]=useState(false),[myUpcoming,setMyUpcoming]=useState([]),[myPast,setMyPast]=useState([]),[artistPhotos,setArtistPhotos]=useState([]),[djSets,setDjSets]=useState([]),[djArtists,setDjArtists]=useState([]),[fDjVibe,setFDjVibe]=useState([]),[fDjArtist,setFDjArtist]=useState([]),[djSetsError,setDjSetsError]=useState(''),[djSetsLoading,setDjSetsLoading]=useState(false),[editDjSet,setEditDjSet]=useState(null);const authStateResolved=useRef(false),loadRequestId=useRef(0),djRequestId=useRef(0);
 useEffect(()=>{const h=e=>{e.preventDefault();setInstallPrompt(e)};window.addEventListener('beforeinstallprompt',h);return()=>window.removeEventListener('beforeinstallprompt',h)},[]);
 useEffect(()=>{if(!configured){authStateResolved.current=true;setLoading(false);return}let mounted=true;const{data:{subscription}}=supabase.auth.onAuthStateChange((_e,s)=>{if(!mounted)return;authStateResolved.current=true;setSession(s);setLoading(Boolean(s))});supabase.auth.getSession().then(({data,error})=>{if(!mounted||authStateResolved.current)return;authStateResolved.current=true;if(error){setError('Session indisponible : '+error.message);setLoading(false);return}setSession(data?.session||null);if(!data?.session)setLoading(false)}).catch(err=>{if(mounted&&!authStateResolved.current){authStateResolved.current=true;setError('Session indisponible : '+(err?.message||String(err)));setLoading(false)}});return()=>{mounted=false;subscription.unsubscribe()}},[]);
 const userId=session?.user?.id||null;
 useEffect(()=>{if(userId)loadData(session);else{loadRequestId.current++;setProfile(null);setEvents([]);setParts([]);setAttendees({});setSuggestions([]);setMembers([]);setPastEvents([]);setMyUpcoming([]);setMyPast([]);setArtistPhotos([]);setDjSets([]);setDjArtists([]);setDjSetsError('');setDjSetsLoading(false);setLoading(false)}},[session]);
 useEffect(()=>{if(!session){setArtistPhotos([]);return}let active=true;setArtistPhotos([]);(async()=>{try{const{data,error}=await supabase.from('artist_photos').select('artist_key,artist_name,photo_url');if(!active)return;if(error){console.warn('Photos artistes indisponibles (artist_photos.artist_key, artist_name, photo_url) :',error.message);setArtistPhotos([]);return}setArtistPhotos(data||[])}catch(err){if(active){console.warn('Photos artistes indisponibles :',err?.message||err);setArtistPhotos([])}}})();return()=>{active=false}},[userId]);
 async function loadData(activeSession=session){
  const requestUserId=activeSession?.user?.id;
  if(!requestUserId)return;
  const requestId=++loadRequestId.current;
  setLoading(true);setError('');
  try{
   const user=activeSession.user;
   const isCurrentRequest=()=>requestId===loadRequestId.current&&String(userId)===String(requestUserId);
   const p=await supabase.from('profiles').select('*').eq('id',user.id).maybeSingle();
   if(!isCurrentRequest())return;
   if(p.error)setError('Profil indisponible : '+p.error.message);
   const profileData=p.data||{id:user.id,email:user.email,statut:'VALIDE'};
   setProfile(profileData);
   setProfileForm({prenom:profileData.prenom||'',nom:profileData.nom||'',birthday_ddmm:profileData.birthday_ddmm||'',photo_url:profileData.photo_url||''});
   setAvatarPreview(profileData.photo_url||'');
   const now=new Date();
   const authEmail=String(user.email||'').trim().toLowerCase();
   const [allEvents,pr,sr,archiveResult,archivePr]=await Promise.all([
    supabase.from('events').select('*').eq('statut','VALIDE').order('date_debut'),
    supabase.from('participations').select('*'),
    supabase.from('suggestions').select('*').order('created_at',{ascending:false}),
    supabase.from('archive_events').select('*').order('date_debut',{ascending:false}),
    supabase.from('archive_participations').select('*')
   ]);
   if(!isCurrentRequest())return;
   const validEvents=allEvents.data||[];
   if(allEvents.error)setError('Événements : '+allEvents.error.message);
   if(pr.error)setError('Participations : '+pr.error.message);
   if(archivePr.error)setError('Participations archivées (archive_participations) : '+archivePr.error.message+' — vérifier existence de la table et ses politiques RLS.');
   const archived=archiveResult.data||[];
   const cutoffDate=e=>e.date_fin?new Date(e.date_fin):e.date_debut?new Date(e.date_debut):null;
   const pastFromEvents=validEvents.filter(e=>{const d=cutoffDate(e);return d&&d<now});
   const upcoming=validEvents.filter(e=>{const d=cutoffDate(e);return !d||d>=now});
   const ownLiveRows=(pr.data||[]).filter(row=>String(row.email||'').trim().toLowerCase()===authEmail);
   const ownArchiveRows=(archivePr.data||[]).filter(row=>String(row.email||'').trim().toLowerCase()===authEmail);
   const liveRsvpById=new Map(ownLiveRows.filter(row=>row.statut==='VIENT'||row.statut==='INTERESSE').map(row=>[String(row.event_id),row]));
   setMyUpcoming(upcoming.flatMap(e=>{const response=liveRsvpById.get(String(e.id));return response?[{...e,_myResponse:response.statut,_isArchive:false,_writeEventId:e.id}]:[]}));
   const archiveRsvpById=new Map(ownArchiveRows.filter(row=>row.statut==='VIENT').map(row=>[String(row.archive_event_id),row]));
   setMyPast(archived.flatMap(e=>{const cutoff=cutoffDate(e),response=archiveRsvpById.get(String(e.id));return cutoff&&cutoff<now&&response?[{...e,_myResponse:response.statut,_isArchive:true,_archiveEventId:e.id,_writeEventId:null}]:[]}));
   // Les archives affichées conservent l'ID d'archive_events; elles priment
   // sur un doublon d'events afin que la réponse cible la bonne FK d'archive.
   const pastById=new Map(),pastByNatural=new Map();
   const naturalKey=e=>{
    const title=String(e?.titre||'').trim().toLocaleLowerCase('fr');
    const date=e?.date_debut?new Date(e.date_debut).toISOString():'';
    return title&&date?`${title}\u0000${date}`:'';
   };
   pastFromEvents.forEach(e=>{
    const display={...e,_isArchive:false,_archiveEventId:null,_writeEventId:e.id};
    const nk=naturalKey(display);
    if(!pastById.has(String(display.id)))pastById.set(String(display.id),display);
    if(nk&&!pastByNatural.has(nk))pastByNatural.set(nk,display);
   });
   archived.forEach(e=>{
    const display={...e,_isArchive:true,_archiveEventId:e.id,_writeEventId:null};
    const nk=naturalKey(display);
    pastById.set(String(display.id),display);
    if(nk)pastByNatural.set(nk,display);
   });
   const past=[...pastByNatural.values(),...[...pastById.values()].filter(e=>!naturalKey(e)||!pastByNatural.has(naturalKey(e)))];
   const pastEventById=new Map(past.map(e=>[String(e.id),e]));
   setEvents(upcoming);setSuggestions(sr.data||[]);
   // Le chargement DJ Sets est indépendant pour ne pas être bloqué par une autre table.

   // Relier les deux catalogues par ID, puis par titre + date exacte (ISO normalisée).
   const eventById=new Map(),eventByNatural=new Map();
   [...validEvents,...archived].forEach(e=>{
    if(e.id!=null){const k=String(e.id);if(!eventById.has(k))eventById.set(k,[]);eventById.get(k).push(e)}
    const nk=naturalKey(e);if(nk){if(!eventByNatural.has(nk))eventByNatural.set(nk,[]);eventByNatural.get(nk).push(e)}
   });
   const displayForEvent=new Map();
   past.forEach(display=>{
    const linked=new Set([...(eventById.get(String(display.id))||[]),...(eventByNatural.get(naturalKey(display))||[])]);
    linked.add(display);
    linked.forEach(e=>{if(e.id!=null){const k=String(e.id);if(!displayForEvent.has(k))displayForEvent.set(k,new Set());displayForEvent.get(k).add(String(display.id))}});
   });
   const eventCols=['archive_event_id','event_id','eventId','archiveEventId'];
   const memberCols=['user_id','member_id','userId','memberId'];
   const statusCols=['statut','status','response'];
   past.forEach(display=>{
    const live=validEvents.find(e=>String(e.id)===String(display.id)||naturalKey(e)===naturalKey(display));
    if(!display._isArchive)display._writeEventId=live?.id??display.id;
   });
   upcoming.forEach(event=>{
    if(event.id!=null){const key=String(event.id);if(!displayForEvent.has(key))displayForEvent.set(key,new Set());displayForEvent.get(key).add(key)}
   });
   setPastEvents(past);
   const sources=[...(pr.data||[]).map(row=>({row,table:'participations'})),...(archivePr.data||[]).map(row=>({row,table:'archive_participations'}))];
   const normalized=[],memberIds=new Set();
   sources.forEach(({row,table})=>{
    const eventCol=eventCols.find(k=>row[k]!=null),userCol=memberCols.find(k=>row[k]!=null),statusCol=statusCols.find(k=>row[k]!=null);
    const rowEmail=String(row.email||'').trim().toLowerCase();
    const uid=rowEmail&&rowEmail===authEmail?String(user.id):(userCol?String(row[userCol]):rowEmail);
    if(uid)memberIds.add(uid);
    const refs=eventCols.map(k=>row[k]).filter(v=>v!=null).map(String);
    let linkedDisplays=new Set();
    refs.forEach(ref=>(displayForEvent.get(ref)||[]).forEach(id=>linkedDisplays.add(id)));
    const rowTitle=row.titre||row.title||row.event_title;
    const rowDate=row.date_debut||row.event_date||row.start_at;
    if(!linkedDisplays.size&&rowTitle&&rowDate){
     const key=naturalKey({titre:rowTitle,date_debut:rowDate});
     (eventByNatural.get(key)||[]).forEach(e=>(displayForEvent.get(String(e.id))||[]).forEach(id=>linkedDisplays.add(id)));
    }
    linkedDisplays.forEach(displayId=>{
     const display=pastEventById.get(displayId);
     const linkedLive=[...validEvents].find(e=>String(e.id)===displayId||naturalKey(e)===naturalKey(display));
     normalized.push({...row,event_id:displayId,user_id:uid,email:rowEmail,statut:statusCol?row[statusCol]:null,
      member:null,_sourceTable:table,_sourceId:row.id??null,_eventColumn:eventCol||null,_userColumn:userCol||null,
      _statusColumn:statusCol||null,_writeEventId:linkedLive?.id??null});
    });
   });
   const ids=[...memberIds];
   const dir=ids.length?await supabase.from('profiles_directory').select('id,prenom,photo_url').in('id',ids):{data:[]};
   if(!isCurrentRequest())return;
   if(dir.error)setError('Annuaire des membres : '+dir.error.message);
   const directory=new Map((dir.data||[]).map(m=>[String(m.id),m]));
   const byKey=new Map();
   normalized.forEach(x=>{
    x.member=directory.get(String(x.user_id))||null;
    const key=`${x.event_id}\u0000${x.user_id}`;
    const prior=byKey.get(key);
    const stamp=v=>v?new Date(v).getTime():0;
    if(!prior||stamp(x.updated_at)>stamp(prior.updated_at)||(stamp(x.updated_at)===stamp(prior.updated_at)&&x._sourceTable==='participations'))byKey.set(key,x);
   });
   const merged=[...byKey.values()];setParts(merged);
   const map={};merged.forEach(x=>{(map[x.event_id]??=[]).push(x)});setAttendees(map);
   if(profileData.role==='admin'){
    if(!isCurrentRequest())return;
    let mr=await supabase.from('profiles').select('id,email,prenom,nom,role,statut,photo_data,photo_url,created_at').order('created_at',{ascending:false});
    // Compatibilité avec le schéma historique qui stocke les photos sous photo_url.
    if(mr.error&&/photo_data|column/i.test(mr.error.message)){
     mr=await supabase.from('profiles').select('id,email,prenom,nom,role,statut,photo_url,created_at').order('created_at',{ascending:false});
    }
    if(!isCurrentRequest())return;
    if(mr.error)setError('Membres : '+mr.error.message);
    setMembers(mr.data||[]);
   }
  }catch(err){if(requestId===loadRequestId.current)setError('Erreur de chargement : '+(err?.message||String(err)))}
  finally{if(requestId===loadRequestId.current)setLoading(false)}
 }

 async function loadDjSets(){
  const requestId=++djRequestId.current;setDjSetsLoading(true);setDjSetsError('');
  const isCurrent=()=>requestId===djRequestId.current;
  const orderByCreated=q=>q.order('created_at',{ascending:false});
  try{
   // Essayer une jointure explicite par FK, mais ne jamais laisser son échec masquer les sets.
   let joined=await orderByCreated(supabase.from('dj_sets').select('*,artist_record:artists!dj_sets_artist_id_fkey(id,nom,url)'));
   let rows=joined.data||[],joinError=joined.error;
   if(joined.error){console.error('[DJ Sets] Jointure artists via artist_id impossible; nouvelle tentative sans jointure.',joined.error);}
   if(joined.error){
    const fallback=await orderByCreated(supabase.from('dj_sets').select('*'));
    if(fallback.error){console.error('[DJ Sets] Échec de la requête de repli dj_sets.',fallback.error);if(isCurrent()){setDjSets([]);setDjArtists([]);setDjSetsError(`Impossible de charger les DJ Sets : ${fallback.error.message}`)}return}
    rows=fallback.data||[];
   }
   const artistResult=await supabase.from('artists').select('id,nom,url').order('nom');
   if(!isCurrent())return;
   if(artistResult.error){console.error('[DJ Sets] Liste artists indisponible; utilisation des noms libres des sets.',artistResult.error);if(!joinError)joinError=artistResult.error}
   const artistList=artistResult.data||[];setDjArtists(artistList);
   const byId=new Map(artistList.map(a=>[String(a.id),a]));
   setDjSets(rows.map(row=>({...row,artist_record:row.artist_record||byId.get(String(row.artist_id))||null})));
   if(joinError)setDjSetsError(`Les DJ Sets sont chargés, mais les données artistes/jointure sont indisponibles : ${joinError.message}`);
  }catch(err){
   console.error('[DJ Sets] Erreur inattendue de chargement.',err);
   if(isCurrent()){setDjSets([]);setDjSetsError(`Erreur de chargement des DJ Sets : ${err?.message||String(err)}`)}
  }finally{if(isCurrent())setDjSetsLoading(false)}
 }
 useEffect(()=>{if(!session){djRequestId.current++;setDjSets([]);setDjArtists([]);setDjSetsError('');setDjSetsLoading(false);return}loadDjSets();return()=>{djRequestId.current++}},[userId]);
 async function refreshDjSets(){await loadDjSets()}
 async function saveDjSet(e){
  e.preventDefault();setError('');const fd=new FormData(e.currentTarget),title=String(fd.get('title')||'').trim(),artistName=String(fd.get('artist')||'').trim();
  try{
   if(!title||!artistName)throw new Error('Le titre et le nom de l’artiste sont requis.');
   let artist=djArtists.find(a=>a.nom.trim().toLocaleLowerCase('fr')===artistName.toLocaleLowerCase('fr'));
   if(!artist){const artistPayload={nom:artistName},artistLink=String(fd.get('artist_url')||'').trim();if(artistLink)artistPayload.url=artistLink;const made=await supabase.from('artists').insert(artistPayload).select('id,nom,url').single();if(made.error)throw made.error;artist=made.data;setDjArtists(list=>[...list,artist].sort((a,b)=>a.nom.localeCompare(b.nom,'fr')))}
   const payload={title,url:String(fd.get('url')||'').trim(),artist:artist.nom,artist_id:artist.id};const vibe=String(fd.get('vibe')||'').trim(),image=String(fd.get('image_url')||'').trim();if(vibe)payload.vibe=vibe;if(image)payload.image_url=image;
   const admin=profile?.role==='admin';let result;
   if(editDjSet?.id){result=await supabase.from('dj_sets').update(payload).eq('id',editDjSet.id)}
   else{result=await supabase.from('dj_sets').insert({...payload,owner_id:session.user.id,...(admin?{statut:'approved',approved_at:new Date().toISOString()}:{statut:'pending',approved_at:null})})}
   if(result.error)throw result.error;
   setEditDjSet(null);setMsg(editDjSet?.id?'DJ set modifié.':admin?'DJ set publié.':'DJ set envoyé à la régie pour approbation.');await refreshDjSets();
  }catch(err){setError(err?.message||String(err))}
 }
 async function approveDjSet(set){try{const r=await supabase.from('dj_sets').update({statut:'approved',approved_at:new Date().toISOString()}).eq('id',set.id);if(r.error)throw r.error;setMsg('DJ set approuvé.');await refreshDjSets()}catch(err){setError(err?.message||String(err))}}
 async function deleteDjSet(set){if(!confirm('Supprimer définitivement ce DJ set ?'))return;try{const r=await supabase.from('dj_sets').delete().eq('id',set.id);if(r.error)throw r.error;setMsg('DJ set supprimé.');await refreshDjSets()}catch(err){setError(err?.message||String(err))}}
 async function authSubmit(e){e.preventDefault();setError('');setMsg('');setAuthBusy(true);try{const fd=new FormData(e.currentTarget);const email=String(fd.get('email')||'').trim().toLowerCase(),password=fd.get('password');let r;if(authMode==='signup')r=await supabase.auth.signUp({email,password,options:{data:{prenom:fd.get('prenom'),nom:fd.get('nom'),statut:'VALIDE'}}});else if(authMode==='magic')r=await supabase.auth.signInWithOtp({email,options:{emailRedirectTo:location.origin}});else r=await supabase.auth.signInWithPassword({email,password});if(r.error){setError(r.error.message);return}if(r.data?.session){setLoading(true);setSession(r.data.session)}if(authMode==='magic'||(authMode==='signup'&&!r.data?.session))setMsg('Consultez votre boîte mail pour confirmer la connexion.');else setMsg('Connexion réussie.')}catch(err){setError(err?.message||String(err))}finally{setAuthBusy(false)}}
 async function changeParticipation(eventOrId,status){
  const event=typeof eventOrId==='object'&&eventOrId?eventOrId:
   pastEvents.find(e=>String(e.id)===String(eventOrId))||events.find(e=>String(e.id)===String(eventOrId));
  const eventId=String(event?.id??eventOrId);
  const email=String(session?.user?.email||'').trim().toLowerCase();
  if(!email){setError('Adresse e-mail de session introuvable.');return}
  if(!eventId||eventId==='undefined'||eventId==='null'){setError('Identifiant d’événement introuvable.');return}
  const isArchive=event?event._isArchive===true:pastEvents.some(e=>String(e.id)===eventId&&e._isArchive===true);
  const archiveEventId=isArchive?String(event?._archiveEventId||eventId):null;
  if(isArchive&&!archiveEventId){setError('Identifiant archive_events introuvable pour cette date.');return}
  const liveEventId=isArchive?null:(event?._writeEventId||eventId);
  const table=isArchive?'archive_participations':'participations';
  const old=parts.find(x=>x._sourceTable===table&&String(x.event_id)===eventId&&(
   String(x.user_id)===String(session.user.id)||String(x.email||'').trim().toLowerCase()===email
  ));
  const remove=!!old&&status===old.statut;
  const updatedAt=new Date().toISOString();
  setError('');setMsg('');
  try{
   let result;
   if(remove){
    let query=supabase.from(old._sourceTable||table).delete();
    if(old._sourceId!=null)query=query.eq('id',old._sourceId);
    else if((old._sourceTable||table)==='archive_participations')query=query.eq('archive_event_id',archiveEventId).ilike('email',email);
    else query=query.eq('event_id',liveEventId).ilike('email',email);
    result=await query;
   }else if(isArchive){
    result=await supabase.from('archive_participations').upsert({
     archive_event_id:archiveEventId,user_id:session.user.id,email,statut:status,updated_at:updatedAt
    },{onConflict:'archive_event_id,email'});
   }else{
    result=await supabase.from('participations').upsert({
     event_id:liveEventId,user_id:session.user.id,email,statut:status,updated_at:updatedAt
    },{onConflict:'event_id,email'});
   }
   if(result?.error)throw result.error;
   const mineRow={...(old||{}),event_id:eventId,user_id:session.user.id,email,statut:remove?null:status,
    updated_at:updatedAt,_sourceTable:table,_sourceId:old?._sourceId??null,_writeEventId:liveEventId,
    ...(isArchive?{archive_event_id:archiveEventId}:{})};
   const belongsToMe=row=>String(row.event_id)===eventId&&(
    String(row.user_id)===String(session.user.id)||String(row.email||'').trim().toLowerCase()===email
   );
   setParts(current=>[...current.filter(row=>!belongsToMe(row)),...(remove?[]:[mineRow])]);
   const nextResponse=remove?null:status;
   if(isArchive)setMyPast(current=>current.map(item=>String(item.id)===eventId?{...item,_myResponse:nextResponse}:item).filter(item=>item._myResponse==='VIENT'));
   else setMyUpcoming(current=>current.map(item=>String(item.id)===eventId?{...item,_myResponse:nextResponse}:item).filter(item=>item._myResponse==='VIENT'||item._myResponse==='INTERESSE'));
   setAttendees(current=>({...current,[eventId]:[
    ...(current[eventId]||[]).filter(row=>!belongsToMe(row)),...(remove?[]:[mineRow])
   ]}));
   setMsg(remove?'Réponse retirée.':'Réponse enregistrée.');
  }catch(err){setError(err?.message||String(err))}
 }


 async function saveProfile(e){e.preventDefault();const r=await supabase.from('profiles').update(profileForm).eq('id',session.user.id);if(r.error)setError(r.error.message);else{setMsg('Profil enregistré.');await loadData()}}
 async function uploadAvatar(e){
  const file=e.target.files?.[0];if(!file)return;
  if(!file.type.startsWith('image/')){setError('Choisissez un fichier image.');e.target.value='';return;}
  setAvatarBusy(true);setError('');
  try{
   const rawExt=file.name.includes('.')?file.name.split('.').pop().toLowerCase():'';
   const ext=(rawExt&&/^[a-z0-9]+$/.test(rawExt)?rawExt:(file.type.split('/')[1]||'jpg').replace('jpeg','jpg'));
   const path=`${session.user.id}/${Date.now()}.${ext}`;
   const uploaded=await supabase.storage.from('avatars').upload(path,file,{upsert:true,contentType:file.type});
   if(uploaded.error)throw uploaded.error;
   const {data}=supabase.storage.from('avatars').getPublicUrl(path);
   setProfileForm(current=>({...current,photo_url:data.publicUrl}));setAvatarPreview(data.publicUrl);setMsg('Photo envoyée. Enregistrez le profil pour confirmer.');
  }catch(err){setError('Envoi de la photo impossible : '+(err?.message||String(err)))}
  finally{setAvatarBusy(false);e.target.value=''}
 }
 async function changePassword(e){
  e.preventDefault();setError('');setMsg('');
  const fd=new FormData(e.currentTarget),password=String(fd.get('new_password')||''),confirmPassword=String(fd.get('confirm_password')||'');
  if(password.length<6){setError('Le mot de passe doit contenir au moins 6 caractères.');return}
  if(password!==confirmPassword){setError('Les deux mots de passe ne correspondent pas.');return}
  setPasswordBusy(true);
  try{const result=await supabase.auth.updateUser({password});if(result.error)throw result.error;setMsg('Mot de passe modifié avec succès.');e.currentTarget.reset()}
  catch(err){setError('Modification du mot de passe impossible : '+(err?.message||String(err)))}
  finally{setPasswordBusy(false)}
 }
 async function saveSuggestion(e){e.preventDefault();const f=new FormData(e.currentTarget);const fields=Object.fromEntries(f.entries());fields.user_id=session.user.id;fields.date_debut=fields.date_debut?new Date(fields.date_debut).toISOString():null;const r=await supabase.from('suggestions').insert(fields);if(r.error)setError(r.error.message);else{setShowSuggest(false);setMsg('Suggestion envoyée à l’équipe.');await loadData()}}
 async function saveEvent(e){e.preventDefault();const f=new FormData(e.currentTarget);const data=Object.fromEntries(f.entries());data.date_debut=data.date_debut?new Date(data.date_debut).toISOString():null;data.date_fin=data.date_fin?new Date(data.date_fin).toISOString():null;data.statut='VALIDE';let r=editEvent?.id?await supabase.from('events').update({...data,updated_at:new Date().toISOString()}).eq('id',editEvent.id):await supabase.from('events').insert(data);if(r.error)setError(r.error.message);else{setEditEvent(null);setMsg('Événement enregistré.');await loadData()}}
 async function approveSuggestion(s){const r=await supabase.from('events').insert({titre:s.titre,date_debut:s.date_debut,ville:s.ville,lieu:s.lieu,artistes:s.artistes,prix:s.prix,url_officielle:s.url,description:s.commentaire,statut:'VALIDE'}).select('id').single();if(r.error){setError(r.error.message);return}const u=await supabase.from('suggestions').update({statut:'VALIDE',event_id:r.data.id}).eq('id',s.id);if(u.error)setError('Événement créé, mais suggestion non mise à jour : '+u.error.message);else{setMsg('Suggestion approuvée et ajoutée aux événements.');await loadData()}}
 async function setMember(m,field,value){const r=await supabase.from('profiles').update({[field]:value}).eq('id',m.id);if(r.error)setError(r.error.message);else await loadData()}
 async function deleteEvent(id){if(!confirm('Supprimer définitivement cet événement ?'))return;const r=await supabase.from('events').delete().eq('id',id);if(r.error)setError(r.error.message);else{setSelected(null);await loadData()}}
 async function signOut(){await supabase.auth.signOut();setTab('soirées')}
 const mine=useMemo(()=>parts.find(x=>String(x.event_id)===String(selected?.id)&&String(x.user_id)===String(session?.user?.id))?.statut||null,[parts,selected,session]);
 const base=showPast?pastEvents:events;
 const uniq=k=>[...new Set(base.map(e=>(e[k]||'').trim()).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'fr'));
 const vibeOptions=uniqueVibes(base);
 const monthKey=d=>d?String(d).slice(0,7):'';
 const months=[...new Set(base.map(e=>monthKey(e.date_debut)).filter(Boolean))].sort((a,b)=>a.localeCompare(b));
 if(showPast)months.reverse();
 const filtered=base.filter(e=>(!fMonth.length||fMonth.includes(monthKey(e.date_debut)))&&(!fVibe.length||splitVibes(e.vibe).some(vibe=>fVibe.some(selected=>normVibe(selected)===normVibe(vibe))))&&(!fLieu.length||fLieu.includes((e.lieu||'').trim()))&&(!fVille.length||fVille.includes((e.ville||'').trim())));
 const resetFilters=()=>{setFMonth([]);setFVibe([]);setFLieu([]);setFVille([])};
 const artistPhotoByKey=useMemo(()=>{const map=new Map();artistPhotos.forEach(photo=>{if(!photo?.photo_url)return;[photo.artist_key,photo.artist_name].forEach(value=>{const key=normalizeArtistKey(value);if(key&&!map.has(key))map.set(key,photo.photo_url)})});return map},[artistPhotos]);
 const djVibeOptions=uniqueVibes(djSets);
 const djArtistOptions=[...djSets.reduce((map,set)=>{const name=set.artist_record?.nom||set.artist||'Artiste inconnu',key=normalizeArtistKey(name);if(key&&!map.has(key))map.set(key,name);return map},new Map()).values()].sort((a,b)=>a.localeCompare(b,'fr',{sensitivity:'base'}));
 const sortedDjSets=[...djSets].sort((a,b)=>(a.artist_record?.nom||a.artist||'Artiste inconnu').localeCompare(b.artist_record?.nom||b.artist||'Artiste inconnu','fr',{sensitivity:'base'}));
 const filteredDjSets=sortedDjSets.filter(set=>(!fDjVibe.length||splitVibes(set.vibe).some(vibe=>fDjVibe.some(selected=>normVibe(selected)===normVibe(vibe))))&&(!fDjArtist.length||fDjArtist.includes(normalizeArtistKey(set.artist_record?.nom||set.artist||'Artiste inconnu'))));
 const resetDjFilters=()=>{setFDjVibe([]);setFDjArtist([])};
 const mySeenArtists=[...myPast.flatMap(event=>parseArtists(event.artistes)).filter(a=>a.name).reduce((map,artist)=>{const key=normalizeArtistKey(artist.name),prior=map.get(key);if(!prior||(artist.url&&!prior.url))map.set(key,artist);return map},new Map()).values()].map(artist=>({...artist,photoUrl:artistPhotoByKey.get(normalizeArtistKey(artist.name))||''})).sort((a,b)=>a.name.localeCompare(b.name,'fr'));
 if(!configured)return <div className="setup"><img src="/logo.png"/><span className="eyebrow">CONFIGURATION REQUISE</span><h1>La nuit attend<br/>sa connexion.</h1><p>Ajoutez les variables Supabase dans le fichier <code>.env</code>, puis relancez l’application.</p><code>VITE_SUPABASE_URL<br/>VITE_SUPABASE_ANON_KEY</code></div>;
 if(!session)return <main className="auth"><div className="auth-visual"><img src="/logo.png" className="auth-logo"/><p>CEUX QUI SAVENT<br/>OÙ LA NUIT NOUS MÈNE.</p><div className="sound-bars">{Array.from({length:34},(_,i)=><b key={i} style={{'--i':i}}/>)}</div></div><section className="auth-panel"><div className="topline"><span>LES TEUFEURS / CLUB DES NUITS</span><span>MONACO · FR</span></div><div className="auth-content"><span className="eyebrow">ACCÈS MEMBRES <span className="green-dot"/></span><h1>{authMode==='signup'?<>Rejoindre<br/>le mouvement.</>:authMode==='magic'?<>Un lien.<br/>Et dehors.</>:<>La nuit<br/>t’appelle.</>}</h1><p className="sub">Le calendrier privé des teufs qui valent le détour.</p><form onSubmit={authSubmit}>{authMode==='signup'&&<div className="two"><label>PRÉNOM<input name="prenom" required placeholder="Alex"/></label><label>NOM<input name="nom" placeholder="Martin"/></label></div>}<label>ADRESSE E-MAIL<input name="email" type="email" required placeholder="toi@exemple.fr" autoComplete="email"/></label>{authMode!=='magic'&&<label>MOT DE PASSE<input name="password" type="password" minLength="6" required placeholder="6 caractères minimum" autoComplete={authMode==='signup'?'new-password':'current-password'}/></label>}<button className="button primary wide" disabled={authBusy}>{authBusy?<LoaderCircle className="spin" size={18}/>:authMode==='magic'?<Mail size={17}/>:<ArrowUpRight size={17}/>} {authMode==='signup'?'CRÉER MON COMPTE':authMode==='magic'?'RECEVOIR MON LIEN':'ENTRER DANS LE CERCLE'}</button></form>{error&&<p className="notice error">{error}</p>}{msg&&<p className="notice">{msg}</p>}<div className="auth-links">{authMode==='login'?<><button onClick={()=>setAuthMode('magic')}>Connexion par lien magique</button><button onClick={()=>setAuthMode('signup')}>Pas encore de compte ? <b>Rejoindre</b></button></>:<button onClick={()=>setAuthMode('login')}>← Retour à la connexion</button>}</div><small className="fine">En rejoignant Les Teufeurs, ton accès au calendrier est immédiat.</small></div><footer>© LES TEUFEURS <span>FAIT POUR LES NUITS LONGUES</span></footer></section></main>;
 if(loading)return <div className="loading"><img src="/logo.png"/><LoaderCircle className="spin"/> Préparation du dancefloor…</div>;
 return <><style>{APP_STYLES}</style><div className="app-shell"><aside className="sidebar"><a className="wordmark" onClick={()=>{setTab('soirées');setSelected(null)}}><img src="/logo.png"/><span>LES<br/><b>TEUFEURS</b></span></a><div className="side-caption">LE CERCLE · 2026</div><nav>{[['soirées',CalendarDays,'Le calendrier'],['djsets',Music2,'DJ Sets'],['proposer',Plus,'Proposer une teuf'],['profil',UserRound,'Mon profil'],...(profile?.role==='admin'?[['admin',ShieldCheck,'Administration']]:[])].map(([id,Icon,label],i)=><button key={id} onClick={()=>{setSelected(null);if(id==='proposer'){setShowSuggest(true);return}setTab(id)}} className={tab===id?'active':''}><Icon size={17}/><span>{label}</span><small>0{i+1}</small></button>)}</nav><div className="side-bottom"><div className="profile-mini"><div className="avatar">{(profile.prenom||profile.email||'T')[0].toUpperCase()}</div><div><b>{profile.prenom||profile.email?.split('@')[0]}</b><span>{profile.role==='admin'?'ADMIN':'MEMBRE VALIDÉ'}</span></div><button onClick={signOut} title="Déconnexion"><LogOut size={16}/></button></div><span className="online"><i/> EN LIGNE · {events.length} DATES À VENIR</span></div></aside>
 <main className="main"><header className="mobile-head"><button onClick={()=>setTab('soirées')}><img src="/logo.png"/> LES TEUFEURS</button><button onClick={signOut}><LogOut size={17}/></button></header><div className="topbar"><span><span className="green-dot"/> CALENDRIER CLANDESTIN <span className="slash">/</span> SAISON 2026</span><div><button className="icon-button" onClick={()=>setShowSuggest(true)}><Plus size={17}/></button><span className="top-avatar">{(profile.prenom||'T')[0]}</span></div></div>{error&&<div className="global-error"><AlertTriangle size={16}/>{error}<button onClick={()=>setError('')}><X size={15}/></button></div>}{msg&&<div className="global-msg">{msg}<button onClick={()=>setMsg('')}><X size={15}/></button></div>}
 {tab==='soirées'&&(selected?<EventDetail event={selected} past={showPast} attendees={attendees[selected.id]||[]} mine={mine} onBack={()=>setSelected(null)} onRsvp={changeParticipation} onDelete={deleteEvent} admin={profile.role==='admin'} onEdit={e=>setEditEvent(e)}/>:<><section className="hero hero-compact"><div className="hero-top"><span className="eyebrow">{showPast?'LES ARCHIVES':'LE RADAR DES NUITS'}</span><span className="issue">VOL. 06 <span>—</span> 2026</span></div><h1>{showPast?<>LES TEUFS<br/><em>D'AVANT.</em></>:<>LA TEUF <em>NOUS</em> <span>RÉUNIT.</span></>}</h1><div className="hero-bottom"><p>{showPast?'Celles dont on parle encore.':'Les prochaines nuits qu’on ne voudra pas raconter le lundi.'}</p><div className="hero-date"><span>{showPast?'DATES PASSÉES':'PROCHAINES DATES'}</span><b>{String((showPast?pastEvents:events).length).padStart(2,'0')}</b></div></div></section><section className="event-section"><div className="section-head"><div><span className="eyebrow">{showPast?'01 / ARCHIVES':'01 / À L’AFFICHE'}</span><h2>{showPast?'Évènements passés':'Le calendrier'}<span className="green-dot"/></h2></div><div className="filters"><MultiFilter label="Mois" allLabel="Tous les mois" options={months.map(m=>({value:m,label:new Date(m+'-01T12:00:00').toLocaleDateString('fr-FR',{month:'long',year:'numeric'})}))} value={fMonth} onChange={setFMonth}/><MultiFilter label="Vibe" allLabel="Toutes les vibes" options={vibeOptions.map(v=>({value:v,label:v}))} value={fVibe} onChange={setFVibe}/><MultiFilter label="Ville" allLabel="Toutes les villes" options={uniq('ville').map(v=>({value:v,label:v}))} value={fVille} onChange={setFVille}/><MultiFilter label="Lieu" allLabel="Tous les lieux" options={uniq('lieu').map(v=>({value:v,label:v}))} value={fLieu} onChange={setFLieu}/>{(fMonth.length||fVibe.length||fVille.length||fLieu.length)>0&&<button type="button" className="reset-filters" onClick={resetFilters}>RÉINITIALISER</button>}</div></div><button className="past-link" onClick={()=>{setShowPast(!showPast);resetFilters()}}>{showPast?<><ArrowLeft size={14}/> Retour aux évènements à venir</>:<>Voir les évènements passés <ArrowUpRight size={14}/></>}</button>{filtered.length===0?<div className="empty"><Radio size={28}/><h3>Le radar est calme.</h3><p>{showPast?'Aucun évènement passé pour ces critères.':'Aucune date pour ces critères. Ça ne va pas durer.'}</p><button onClick={()=>setShowSuggest(true)} className="button ghost">SUGGÉRER UNE SOIRÉE <ArrowUpRight size={15}/></button></div>:<div className="event-grid">{filtered.map((ev,i)=><EventCard key={ev.id} event={ev} i={i} parts={parts} userId={session.user.id} onRsvp={changeParticipation} onClick={()=>setSelected(ev)}/>)}</div>}</section><div className="marquee"><span>ON SE RETROUVE DEVANT LE CAISSON ✳ ON SE RETROUVE DEVANT LE CAISSON ✳ </span></div><footer className="main-footer"><span>LES TEUFEURS · {new Date().getFullYear()}</span><span>DU SON. DES GENS. DES SOUVENIRS.</span><button onClick={()=>installPrompt?.prompt()}>{installPrompt?'INSTALLER L’APP':'PWA READY'} <ArrowUpRight size={13}/></button></footer></>)}
 {tab==='djsets'&&<section className="page-section"><PageHeading n="02" title="DJ Sets" desc="Des sélections à écouter, partager et retrouver dans la nuit."/><div className="djset-toolbar"><p>{filteredDjSets.length} résultat{filteredDjSets.length===1?'':'s'} sur {djSets.length} DJ set{djSets.length===1?'':'s'}{profile?.role==='admin'&&djSets.filter(s=>String(s.statut||'').toLowerCase()!=='approved').length?` · ${djSets.filter(s=>String(s.statut||'').toLowerCase()!=='approved').length} en attente de modération`:''}</p><button className="button primary" onClick={()=>setEditDjSet({})}><Plus size={15}/> AJOUTER UN SET</button></div><div className="filters djset-filters"><MultiFilter label="Vibe" allLabel="Toutes les vibes" options={djVibeOptions.map(v=>({value:v,label:v}))} value={fDjVibe} onChange={setFDjVibe}/><MultiFilter label="Artiste" allLabel="Tous les artistes" options={djArtistOptions.map(name=>({value:normalizeArtistKey(name),label:name}))} value={fDjArtist} onChange={setFDjArtist}/>{(fDjVibe.length||fDjArtist.length)>0&&<button type="button" className="reset-filters" onClick={resetDjFilters}>RÉINITIALISER</button>}</div>{djSetsError&&<div className="global-error"><AlertTriangle size={16}/>{djSetsError}</div>}{djSetsLoading&&djSets.length===0?<div className="empty"><Music2 size={28}/><h3>Chargement des DJ Sets…</h3></div>:djSets.length===0?<div className="empty"><Music2 size={28}/><h3>{djSetsError?'Les DJ Sets n’ont pas pu être chargés.':'La sélection est vide.'}</h3><p>{djSetsError?'Consulte le message d’erreur ci-dessus et les logs de la console.':'Aucun DJ set n’est visible avec la session actuelle. Vérifie les policies RLS et le statut du compte.'}</p></div>:filteredDjSets.length===0?<div className="empty"><Music2 size={28}/><h3>Aucun set pour ces filtres</h3><button type="button" className="button ghost" onClick={resetDjFilters}>RÉINITIALISER LES FILTRES</button></div>:<div className="djset-grid">{filteredDjSets.map((set,i)=><DjSetCard key={set.id} set={set} index={i} photoUrl={artistPhotoByKey.get(normalizeArtistKey(set.artist_record?.nom||set.artist||''))||''} admin={profile?.role==='admin'} owner={String(set.owner_id)===String(userId)} onApprove={()=>approveDjSet(set)} onEdit={()=>setEditDjSet(set)} onDelete={()=>deleteDjSet(set)}/>)}</div>}</section>}
 {tab==='profil'&&<section className="page-section"><PageHeading n="02" title="Mon profil" desc="Quelques infos pour se retrouver dans le noir."/><form className="form-card" onSubmit={saveProfile}><label>PRÉNOM<input value={profileForm.prenom||''} onChange={e=>setProfileForm({...profileForm,prenom:e.target.value})}/></label><label>NOM<input value={profileForm.nom||''} onChange={e=>setProfileForm({...profileForm,nom:e.target.value})}/></label><label>E-MAIL<input value={profile.email||''} disabled/></label><label>ANNIVERSAIRE (JJ/MM)<input value={profileForm.birthday_ddmm||''} onChange={e=>setProfileForm({...profileForm,birthday_ddmm:e.target.value})} placeholder="12/08"/></label><div className="avatar-upload span2"><label htmlFor="avatar-file">PHOTO DE PROFIL</label><div className="avatar-upload-row"><div className="avatar-preview">{avatarPreview?<img src={avatarPreview} alt="Aperçu de la photo de profil"/>:<UserRound size={26}/>}</div><label className="button ghost avatar-file-label" htmlFor="avatar-file">{avatarBusy?'ENVOI…':'CHOISIR UNE PHOTO'}</label><input id="avatar-file" type="file" accept="image/*" onChange={uploadAvatar} disabled={avatarBusy}/></div><small>Image envoyée dans votre dossier privé du stockage avatars.</small></div><button className="button primary">ENREGISTRER LE PROFIL <Check size={16}/></button></form><form className="form-card password-card" onSubmit={changePassword}><h2>Changer le mot de passe</h2><label>NOUVEAU MOT DE PASSE<input name="new_password" type="password" autoComplete="new-password" minLength={6} required placeholder="6 caractères minimum"/></label><label>CONFIRMER LE MOT DE PASSE<input name="confirm_password" type="password" autoComplete="new-password" minLength={6} required placeholder="Saisissez-le à nouveau"/></label><button className="button primary" disabled={passwordBusy}>{passwordBusy?'MODIFICATION…':'MODIFIER LE MOT DE PASSE'} <Lock size={16}/></button></form>
 <section className="member-events"><div className="member-section-heading"><span className="eyebrow">01 / TON AGENDA</span><h2>Mes Teufs à venir <small>{myUpcoming.length}</small></h2><p>Les prochaines nuits auxquelles tu as répondu présent·e ou peut-être.</p></div>{loading?<div className="member-empty"><LoaderCircle className="spin" size={20}/> Chargement de tes prochaines teufs…</div>:myUpcoming.length?<div className="event-grid">{myUpcoming.map((ev,i)=><EventCard key={ev.id} event={ev} i={i} parts={parts} userId={session.user.id} myResponse={ev._myResponse} onRsvp={changeParticipation} onClick={()=>{setShowPast(false);setTab('soirées');setSelected(ev)}}/>)}</div>:<div className="member-empty">Tu n’as pas encore de teuf à venir. Le prochain rendez-vous t’attend sur le calendrier.</div>}</section>
 <section className="member-events"><div className="member-section-heading"><span className="eyebrow">02 / LES SOUVENIRS</span><h2>Mes Teufs passées <small>{myPast.length}</small></h2><p>Les dates archivées où tu as confirmé ta présence.</p></div>{loading?<div className="member-empty"><LoaderCircle className="spin" size={20}/> Chargement de tes teufs passées…</div>:myPast.length?<div className="event-grid">{myPast.map((ev,i)=><EventCard key={ev.id} event={ev} i={i} parts={parts} userId={session.user.id} myResponse={ev._myResponse} onRsvp={changeParticipation} onClick={()=>{setShowPast(true);setTab('soirées');setSelected(ev)}}/>)}</div>:<div className="member-empty">Aucune teuf archivée où tu as répondu « J’Y VAIS » pour le moment.</div>}</section>
 <section className="member-events member-artists"><div className="member-section-heading"><span className="eyebrow">03 / LINE-UP VÉCU</span><h2>Mes artistes vus <small>{mySeenArtists.length}</small></h2><p>Artistes des teufs passées où tu étais de la partie.</p></div>{mySeenArtists.length?<div className="seen-artists-list">{mySeenArtists.map((artist,index)=><React.Fragment key={normalizeArtistKey(artist.name)}>{index>0&&<span className="seen-artist-separator">·</span>}{artist.url?<a className="seen-artist" href={artist.url} target="_blank" rel="noreferrer"><ArtistAvatar name={artist.name} photoUrl={artist.photoUrl}/><span>{artist.name}</span><ArrowUpRight size={12}/></a>:<span className="seen-artist"><ArtistAvatar name={artist.name} photoUrl={artist.photoUrl}/><span>{artist.name}</span></span>}</React.Fragment>)}</div>:<div className="member-empty">Ta liste est encore vide. Elle se remplira au fil des teufs archivées auxquelles tu auras participé.</div>}</section></section>}
 {tab==='admin'&&profile.role==='admin'&&<section className="page-section admin-page"><PageHeading n="03" title="Régie" desc="Les clés du dancefloor. À manier avec soin."/><div className="admin-stats"><div><span>MEMBRES</span><b>{members.length}</b></div><div><span>ACCÈS ACTIFS</span><b>{members.filter(m=>m.statut==='VALIDE').length}</b></div><div><span>ÉVÉNEMENTS</span><b>{events.length}</b></div><div><span>SUGGESTIONS</span><b>{suggestions.filter(s=>s.statut==='EN ATTENTE').length}</b></div></div><div className="admin-block"><div className="block-title"><div><span className="eyebrow">01 / MODÉRATION</span><h2>Suggestions <small>{suggestions.filter(s=>s.statut==='EN ATTENTE').length}</small></h2></div><button className="button ghost" onClick={()=>setEditEvent({...blankEvent})}><Plus size={15}/> CRÉER UNE DATE</button></div>{suggestions.filter(s=>s.statut==='EN ATTENTE').map(s=><div className="admin-row" key={s.id}><div><b>{s.titre}</b><span>{dateFmt(s.date_debut)} · {s.ville||'Lieu à confirmer'} · {s.artistes}</span><small>{s.commentaire}</small></div><div className="row-actions"><button className="button primary compact" onClick={()=>approveSuggestion(s)}><Check size={15}/> AJOUTER</button><button className="icon-button danger" onClick={async()=>{const r=await supabase.from('suggestions').update({statut:'REFUSE'}).eq('id',s.id);if(r.error)setError(r.error.message);else loadData()}}><X size={17}/></button></div></div>)}{!suggestions.some(s=>s.statut==='EN ATTENTE')&&<p className="quiet">Aucune suggestion en attente.</p>}</div><div className="admin-block"><div className="block-title"><div><span className="eyebrow">02 / ACCÈS</span><h2>Les membres</h2></div></div>{members.map(m=>{const memberPhoto=m.photo_data||m.photo_url||'';const initials=`${(m.prenom||m.email||'M')[0]}${(m.nom||'')[0]||''}`.toUpperCase();return <div className="admin-row member-admin-row" key={m.id}><div className="member-admin-identity"><span className="member-admin-avatar">{memberPhoto?<img src={memberPhoto} alt={`Photo de ${[m.prenom,m.nom].filter(Boolean).join(' ')||m.email}`} onError={e=>{e.currentTarget.style.display='none';e.currentTarget.parentElement.textContent=initials;}}/>:initials}</span><div className="member-admin-copy"><b>{m.prenom||''} {m.nom||''}<span className="email-small">{m.email}</span></b><span>Inscrit·e le {dateFmt(m.created_at)}</span></div></div><div className="row-actions"><span className="member-status">{m.statut==='VALIDE'?'ACCÈS ACTIF':m.statut||'STATUT INCONNU'}</span><select value={m.role} onChange={e=>setMember(m,'role',e.target.value)}><option value="membre">Membre</option><option value="admin">Admin</option></select></div></div>})}</div><div className="admin-block"><div className="block-title"><div><span className="eyebrow">03 / PROGRAMMATION</span><h2>Événements</h2></div></div>{events.map(ev=><div className="admin-row" key={ev.id}><div><b>{ev.titre}</b><span>{dateFmt(ev.date_debut)} · {ev.ville}</span></div><div className="row-actions"><button className="icon-button" onClick={()=>setEditEvent(ev)}><Edit3 size={16}/></button><button className="icon-button danger" onClick={()=>deleteEvent(ev.id)}><Trash2 size={16}/></button></div></div>)}</div></section>}
 </main>{editDjSet&&<Modal title={editDjSet.id?'Modifier le DJ set':'Ajouter un DJ set'} onClose={()=>setEditDjSet(null)}><DjSetForm set={editDjSet} artists={djArtists} onSubmit={saveDjSet}/></Modal>}{showSuggest&&<Modal title="Une nuit à partager" onClose={()=>setShowSuggest(false)}><p className="modal-intro">Tu connais une date qui mérite le détour ? Fais tourner l’info.</p><SuggestionForm onSubmit={saveSuggestion}/></Modal>}{editEvent&&<Modal title={editEvent.id?'Modifier la date':'Nouvelle date'} onClose={()=>setEditEvent(null)}><EventForm event={editEvent} onSubmit={saveEvent}/></Modal>}<nav className="mobile-nav">{[['soirées',CalendarDays],['djsets',Music2],['proposer',Plus],['profil',UserRound],...(profile.role==='admin'?[['admin',ShieldCheck]]:[])].map(([id,I])=><button key={id} className={tab===id?'selected':''} onClick={()=>id==='proposer'?setShowSuggest(true):(setTab(id),setSelected(null))}><I size={20}/><span>{id==='soirées'?'NUITS':id==='djsets'?'DJ SETS':id==='admin'?'ADMIN':id.toUpperCase()}</span></button>)}</nav></div></>
}
function djEmbedUrl(raw){try{const u=new URL(raw);if(!['http:','https:'].includes(u.protocol))return null;const host=u.hostname.toLowerCase().replace(/^www\./,'');if(host==='youtu.be'){const id=u.pathname.split('/').filter(Boolean)[0];return id?`https://www.youtube-nocookie.com/embed/${encodeURIComponent(id)}`:null}if(host.endsWith('youtube.com')){const id=u.searchParams.get('v')||u.pathname.match(/\/(?:embed|shorts)\/([^/?]+)/)?.[1];return id?`https://www.youtube-nocookie.com/embed/${encodeURIComponent(id)}`:null}if(host.endsWith('soundcloud.com'))return `https://w.soundcloud.com/player/?url=${encodeURIComponent(u.toString())}&color=%23c7ff00&auto_play=false&hide_related=true`;if(host.endsWith('mixcloud.com'))return `https://www.mixcloud.com/widget/iframe/?feed=${encodeURIComponent(u.pathname)}&hide_cover=1&light=0`;return null}catch{return null}}
function DjSetForm({set,artists,onSubmit}){const [artistText,setArtistText]=useState(set.artist_record?.nom||set.artist||'');const [artistUrl,setArtistUrl]=useState(set.artist_record?.url||'');const suggestions=artists.filter(a=>artistText&&a.nom.toLocaleLowerCase('fr').includes(artistText.toLocaleLowerCase('fr'))).slice(0,6);return <form className="stack-form" onSubmit={onSubmit}><label>TITRE DU SET<input name="title" defaultValue={set.title||''} required placeholder="Ex. Live au Warehouse"/></label><label>ARTISTE<input name="artist" value={artistText} onChange={e=>{setArtistText(e.target.value);const match=artists.find(a=>a.nom.toLocaleLowerCase('fr')===e.target.value.toLocaleLowerCase('fr'));setArtistUrl(match?.url||'')}} required placeholder="Chercher ou saisir un artiste" autoComplete="off"/>{suggestions.length>0&&<span className="djset-suggestions">{suggestions.map(a=><button type="button" key={a.id} onClick={()=>{setArtistText(a.nom);setArtistUrl(a.url||'')}}>{a.nom}</button>)}</span>}<small>{artists.some(a=>a.nom.toLocaleLowerCase('fr')===artistText.toLocaleLowerCase('fr'))?'Artiste existant sélectionné.':'Nouvel artiste : il sera créé avec ce nom.'}</small></label>{!artists.some(a=>a.nom.toLocaleLowerCase('fr')===artistText.toLocaleLowerCase('fr'))&&<label>LIEN DE L’ARTISTE (FACULTATIF)<input name="artist_url" type="url" value={artistUrl} onChange={e=>setArtistUrl(e.target.value)} placeholder="https://…"/></label>}<label>URL DU SET (YouTube, SoundCloud ou Mixcloud)<input name="url" type="url" defaultValue={set.url||''} required placeholder="https://…"/></label><div className="two"><label>VIBES<input name="vibe" defaultValue={set.vibe||''} placeholder="Deep house, techno…"/></label><label>IMAGE DE COUVERTURE<input name="image_url" type="url" defaultValue={set.image_url||''} placeholder="https://…"/></label></div><button className="button primary wide"><Check size={15}/> ENREGISTRER LE DJ SET</button></form>}
function DjSetCard({set,index,photoUrl,admin,owner,onApprove,onEdit,onDelete}){const embed=djEmbedUrl(set.url),artist=set.artist_record?.nom||set.artist||'Artiste inconnu';return <article className="djset-card"><div className="djset-cover" style={set.image_url?{backgroundImage:`linear-gradient(0deg,#0009,transparent 60%),url("${set.image_url}")`}:{}}><span className="djset-cover-tag">DJ SET — {String(index+1).padStart(2,'0')}</span></div><div className="djset-body"><div className="djset-artist-row"><ArtistAvatar name={artist} photoUrl={photoUrl} fallbackPhotoUrl={set.image_url}/><span className="djset-artist">{artist}</span></div><h3>{set.title}</h3>{set.vibe&&<div className="djset-vibe">{set.vibe}</div>}{set.statut!=='approved'&&<span className="djset-status pending">{set.statut==='pending'?'EN ATTENTE':'NON PUBLIÉ'}</span>}{embed?<iframe className="djset-player" src={embed} title={`Écouter ${set.title}`} loading="lazy" allow="autoplay; encrypted-media; picture-in-picture" allowFullScreen/>:<p className="quiet">Lecteur intégré indisponible pour cette URL ; utilise le lien ci-dessous.</p>}<a className="djset-link" href={set.url} target="_blank" rel="noreferrer">OUVRIR SUR LA PLATEFORME <ArrowUpRight size={13}/></a>{(admin||owner)&&<div className="djset-actions">{admin&&set.statut!=='approved'&&<button className="button primary compact" onClick={onApprove}><Check size={14}/> APPROUVER</button>}<button className="icon-button" title="Modifier" onClick={onEdit}><Edit3 size={15}/></button><button className="icon-button danger" title="Supprimer" onClick={onDelete}><Trash2 size={15}/></button></div>}</div></article>}
function normalizeArtistKey(value){return String(value??'').normalize('NFKD').replace(/[\u200B-\u200D\uFEFF]/g,'').replace(/\p{M}/gu,'').toLocaleLowerCase('fr').trim().replace(/[^\p{L}\p{N}]+/gu,' ').replace(/\s+/g,' ')}
function ArtistAvatar({name,photoUrl,fallbackPhotoUrl}){const[photoIndex,setPhotoIndex]=useState(0);useEffect(()=>setPhotoIndex(0),[photoUrl,fallbackPhotoUrl]);const photos=[...new Set([photoUrl,fallbackPhotoUrl].filter(Boolean))];const words=String(name||'').trim().split(/\s+/).filter(Boolean);const initials=(words.length>1?words[0][0]+words[words.length-1][0]:(words[0]||'?').slice(0,2)).toLocaleUpperCase('fr');return <span className="seen-artist-avatar">{photos[photoIndex]?<img src={photos[photoIndex]} alt="" loading="lazy" onError={()=>setPhotoIndex(index=>index+1)}/>:<span aria-hidden="true">{initials}</span>}</span>}
function normalizeArtistUrl(raw){const candidate=String(raw||'').trim().replace(/[,;]+$/,'');if(!candidate)return null;const href=/^https?:\/\//i.test(candidate)?candidate:`https://${candidate}`;try{const url=new URL(href);const host=url.hostname;const isIp=/^\d{1,3}(\.\d{1,3}){3}$/.test(host)&&host.split('.').every(part=>Number(part)<=255);const isDomain=/^(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/i.test(host);if(!['http:','https:'].includes(url.protocol)||(!isDomain&&!isIp&&host!=='localhost'))return null;return url.href}catch{return null}}
function parseArtists(raw){
 if(raw==null||!String(raw).trim()||/^(?:null|undefined|n\/a)$/i.test(String(raw).trim()))return[];
 const parsed=[];
 // Lier « nom | URL » même lorsque des exports ont collé plusieurs couples.
 const rest=String(raw).replace(/([^|\r\n,;·•]+?)\s*\|\s*(https?:\/\/[^\s|,;]+)/gi,(whole,rawName,rawUrl)=>{
  const name=rawName.trim(),url=normalizeArtistUrl(rawUrl.replace(/[),]+$/,''));
  if(name&&url&&!/^(?:null|undefined|n\/a)$/i.test(name))parsed.push({name,url});
  return '\n';
 });
 // Les noms seuls se séparent par ligne, virgule, point-virgule, puce ou slash.
 // Les espaces internes restent intacts (« Nick Curly » est un seul nom).
 for(const entry of rest.split(/[\r\n,;·•]+|\s+\/\s+/u).map(value=>value.trim()).filter(Boolean)){
  if(normalizeArtistUrl(entry)||/^(?:null|undefined|n\/a)$/i.test(entry))continue;
  parsed.push({name:entry,url:null});
 }
 const unique=new Map();
 for(const artist of parsed){
  const name=artist.name.replace(/^[\s,;·•/]+|[\s,;·•/]+$/g,'').trim(),key=normalizeArtistKey(name);
  if(!name||!key)continue;
  const previous=unique.get(key);
  if(!previous||(!previous.url&&artist.url))unique.set(key,{name,url:artist.url||null});
 }
 return [...unique.values()];
}
const mapsLink=(url,lieu,ville)=>{const u=(url||'').trim();if(/^https?:\/\//i.test(u))return u;return 'https://www.google.com/maps/search/?api=1&query='+encodeURIComponent([lieu,ville].filter(Boolean).join(' '))};
function EventCard({event:e,i,parts,onClick,userId,onRsvp,myResponse}){const answers=parts.filter(p=>String(p.event_id)===String(e.id));const mine=answers.find(p=>String(p.user_id)===String(userId))?.statut??myResponse;const artists=parseArtists(e.artistes);const stop=ev=>ev.stopPropagation();return <article className="event-card" style={{'--delay':`${i*80}ms`}} onClick={onClick}><div className="card-image" style={e.image_url?{backgroundImage:`linear-gradient(0deg,rgba(0,0,0,.72),transparent 70%),url("${e.image_url}")`}:{}}><div className="card-index">LT — {String(i+1).padStart(2,'0')}</div><div className="date-stamp"><b>{e.date_debut?new Date(e.date_debut).toLocaleDateString('fr-FR',{day:'2-digit'}):'??'}</b><span>{e.date_debut?new Date(e.date_debut).toLocaleDateString('fr-FR',{month:'short'}).replace('.','').toUpperCase():'À VENIR'}</span></div><div className="card-chip">{e.vibe||'TECHNO'}</div>{!e.image_url&&<div className="card-art"><div className="orbit orbit-a"/><div className="orbit orbit-b"/><div className="orbit orbit-c"/><span>LT</span></div>}</div><div className="card-content"><div className="card-meta"><span><MapPin size={13}/>{e.lieu&&(<a href={mapsLink(e.google_maps_url,e.lieu,e.ville)} target="_blank" rel="noreferrer" onClick={stop}>{e.lieu}</a>)}{e.lieu&&e.ville&&', '}{e.ville||(!e.lieu&&'Lieu secret')}</span><span><Users size={13}/>{answers.filter(p=>p.statut==='VIENT').length} TEUFEURS</span></div><h3>{e.titre}</h3>{artists.length>0&&<div className="card-artists">{artists.map((a,k)=><React.Fragment key={k}>{k>0&&<i> · </i>}{a.url?<a href={a.url} target="_blank" rel="noreferrer" onClick={stop}>{a.name}</a>:<span>{a.name}</span>}</React.Fragment>)}</div>}<div className="card-foot"><span>{timeFmt(e.date_debut)} {e.prix&&<>· {e.url_officielle?<a className="card-price" href={e.url_officielle} target="_blank" rel="noreferrer" onClick={stop}>{e.prix}</a>:e.prix}</>}</span><span className="card-open">VOIR LA DATE <ArrowUpRight size={14}/></span></div>{onRsvp&&<div className="card-rsvp" onClick={stop}><button type="button" className={mine==='VIENT'?'chosen':''} onClick={ev=>{ev.preventDefault();onRsvp(e,'VIENT')}}>J'Y VAIS</button><button type="button" className={mine==='INTERESSE'?'chosen':''} onClick={ev=>{ev.preventDefault();onRsvp(e,'INTERESSE')}}>PEUT-ÊTRE</button><button type="button" className={mine==='NE_VIENT_PAS'?'chosen pass':''} onClick={ev=>{ev.preventDefault();onRsvp(e,'NE_VIENT_PAS')}}>JE PASSE</button></div>}</div></article>}
function EventDetail({event:e,past=false,attendees,mine,onBack,onRsvp,onDelete,admin,onEdit}){
 const[urls,setUrls]=useState(null);const artists=parseArtists(e.artistes);useEffect(()=>setUrls(calendarUrls(e)),[e]);
 return <section className="detail">
  <button className="back" onClick={onBack}><ArrowLeft size={16}/> RETOUR AU CALENDRIER</button>
  <div className="detail-cover" style={e.image_url?{backgroundImage:`linear-gradient(0deg,#0a0a0a,transparent 80%),url("${e.image_url}")`}:{}}><div className="detail-cover-type">{e.vibe||'TECHNO'} · LES TEUFEURS</div><div className="detail-cover-title"><span>{dateFmt(e.date_debut,{weekday:'long',day:'numeric',month:'long'})}</span><h1>{e.titre}</h1></div></div>
  <div className="detail-grid"><div className="detail-main"><span className="eyebrow">LE RENDEZ-VOUS</span>
   <div className="facts"><div><CalendarDays/><span>DATE &amp; HEURE</span><b>{dateFmt(e.date_debut)}{timeFmt(e.date_debut)&&` · ${timeFmt(e.date_debut)}`}</b>{e.date_fin&&<small>jusqu’à {timeFmt(e.date_fin)}</small>}</div><div><MapPin/><span>LE LIEU</span><b>{e.lieu||'À confirmer'}</b><small>{e.ville}</small></div><div><Music2/><span>AU PROGRAMME</span><b>{artists.length?artists.map((a,k)=><React.Fragment key={k}>{k>0&&<>, </>}{a.url?<a href={a.url} target="_blank" rel="noopener noreferrer">{a.name}</a>:a.name}</React.Fragment>):'Line-up à venir'}</b></div><div><Ticket/><span>ENTRÉE</span><b>{e.prix||'Infos à venir'}</b></div></div>
   {e.description&&<div className="detail-description"><p>{e.description}</p></div>}{e.url_officielle&&<a className="text-link" href={e.url_officielle} target="_blank" rel="noreferrer">SITE / BILLETTERIE <ExternalLink size={14}/></a>}{e.google_maps_url&&<a className="text-link" href={e.google_maps_url} target="_blank" rel="noreferrer">OUVRIR DANS MAPS <MapPin size={14}/></a>}
   {!past&&<div className="attending"><div className="block-title"><div><span className="eyebrow">LA BANDE</span><h2>On y va <small>{attendees.filter(a=>a.statut==='VIENT').length}</small></h2></div><span className="maybe-count">{attendees.filter(a=>a.statut==='INTERESSE').length} intéressé·es</span></div><div className="attendee-list">{attendees.filter(a=>a.statut==='VIENT'||a.statut==='INTERESSE').map(a=><div className="attendee" key={a.user_id}><div className="avatar">{a.member?.photo_url?<img src={a.member.photo_url}/>:((a.member?.prenom||'?')[0].toUpperCase())}</div><span>{a.member?.prenom||'Teufeur'}</span>{a.statut==='INTERESSE'&&<small>PEUT-ÊTRE</small>}</div>)}{attendees.filter(a=>a.statut==='VIENT'||a.statut==='INTERESSE').length===0&&<p className="quiet">À toi d’ouvrir le bal.</p>}</div></div>}
  </div><aside className="detail-aside"><div className="rsvp-box"><span className="eyebrow">TA RÉPONSE</span><button type="button" className={`rsvp-btn ${mine==='VIENT'?'chosen':''}`} onClick={ev=>{ev.preventDefault();onRsvp(e,'VIENT')}}><Check size={16}/> J’Y VAIS {mine==='VIENT'&&<Check size={15}/>}</button><button type="button" className={`rsvp-btn ${mine==='INTERESSE'?'chosen':''}`} onClick={ev=>{ev.preventDefault();onRsvp(e,'INTERESSE')}}><Clock size={16}/> PEUT-ÊTRE</button><button type="button" className={`rsvp-btn ${mine==='NE_VIENT_PAS'?'chosen':''}`} onClick={ev=>{ev.preventDefault();onRsvp(e,'NE_VIENT_PAS')}}><X size={16}/> JE PASSE</button><hr/><a className="calendar-link" href={urls?.google} target="_blank" rel="noreferrer"><CalendarPlus size={17}/> AJOUTER À GOOGLE</a><button className="calendar-link" onClick={()=>{const blob=new Blob([urls?.ics||''],{type:'text/calendar;charset=utf-8'});const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=`${e.titre.toLowerCase().replace(/[^a-z0-9]+/g,'-')}.ics`;a.click();URL.revokeObjectURL(a.href)}}><CalendarDays size={17}/> TÉLÉCHARGER .ICS</button></div>{admin&&<div className="admin-controls"><button className="button ghost" onClick={()=>onEdit(e)}><Edit3 size={15}/> MODIFIER</button><button className="button danger-outline" onClick={()=>onDelete(e.id)}><Trash2 size={15}/> SUPPRIMER</button></div>}</aside></div>
 </section>
}
function MultiFilter({label,allLabel,options,value,onChange}){const[open,setOpen]=useState(false),root=useRef(null);useEffect(()=>{if(!open)return;const close=e=>{if(root.current&&!root.current.contains(e.target))setOpen(false)};document.addEventListener('mousedown',close);return()=>document.removeEventListener('mousedown',close)},[open]);const toggle=v=>onChange(value.includes(v)?value.filter(x=>x!==v):[...value,v]);return <div className="multi-filter" ref={root}><button type="button" className={"multi-filter-trigger"+(value.length?' has-selection':'')} aria-expanded={open} onClick={()=>setOpen(x=>!x)}>{value.length?`${label} · ${value.length}`:allLabel}<span aria-hidden="true">⌄</span></button>{open&&<div className="multi-filter-menu">{options.length?options.map(o=><label key={o.value} className="multi-filter-option"><input type="checkbox" checked={value.includes(o.value)} onChange={()=>toggle(o.value)}/><span>{o.label}</span></label>):<span className="multi-filter-empty">Aucun choix</span>}</div>}</div>}
function PageHeading({n,title,desc}){return <div className="page-heading"><span className="eyebrow">{n} / ESPACE MEMBRE</span><h1>{title}<span className="green-dot"/></h1><p>{desc}</p></div>}
function Modal({title,onClose,children}){return <div className="modal-backdrop" onMouseDown={e=>e.target===e.currentTarget&&onClose()}><div className="modal"><div className="modal-head"><div><span className="eyebrow">LES TEUFEURS · RÉGIE</span><h2>{title}</h2></div><button className="icon-button" onClick={onClose}><X/></button></div>{children}</div></div>}
function SuggestionForm({onSubmit}){return <form className="stack-form" onSubmit={onSubmit}><label>NOM DE LA SOIRÉE<input name="titre" required placeholder="Nom de l’événement"/></label><div className="two"><label>DATE &amp; HEURE<input name="date_debut" type="datetime-local"/></label><label>VILLE<input name="ville" placeholder="Paris"/></label></div><label>LIEU<input name="lieu" placeholder="Club / adresse"/></label><label>ARTISTES<input name="artistes" placeholder="Line-up connu"/></label><div className="two"><label>PRIX<input name="prix" placeholder="20 €"/></label><label>LIEN OFFICIEL<input name="url" type="url" placeholder="https://…"/></label></div><label>UN MOT POUR L’ÉQUIPE<textarea name="commentaire" rows="3" placeholder="Pourquoi cette date ?"/></label><button className="button primary wide">ENVOYER À LA RÉGIE <Send size={15}/></button></form>}
function EventForm({event,onSubmit}){const local=d=>d?new Date(new Date(d).getTime()-new Date(d).getTimezoneOffset()*60000).toISOString().slice(0,16):'';return <form className="stack-form" onSubmit={onSubmit}><label>TITRE<input name="titre" defaultValue={event.titre||''} required/></label><div className="two"><label>DÉBUT<input name="date_debut" type="datetime-local" defaultValue={local(event.date_debut)} required/></label><label>FIN<input name="date_fin" type="datetime-local" defaultValue={local(event.date_fin)}/></label></div><div className="two"><label>VILLE<input name="ville" defaultValue={event.ville||''}/></label><label>LIEU<input name="lieu" defaultValue={event.lieu||''}/></label></div><label>ARTISTES<input name="artistes" defaultValue={event.artistes||''}/></label><div className="two"><label>PRIX<input name="prix" defaultValue={event.prix||''}/></label><label>VIBE<input name="vibe" defaultValue={event.vibe||''}/></label></div><label>URL OFFICIELLE<input name="url_officielle" type="url" defaultValue={event.url_officielle||''}/></label><label>IMAGE URL<input name="image_url" type="url" defaultValue={event.image_url||''}/></label><label>URL GOOGLE MAPS<input name="google_maps_url" type="url" defaultValue={event.google_maps_url||''}/></label><label>DESCRIPTION<textarea name="description" rows="4" defaultValue={event.description||''}/></label><button className="button primary wide">ENREGISTRER LA DATE <Check size={15}/></button></form>}
export default App;
