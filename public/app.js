
// Shared helpers for every page. Page-specific code runs by body[data-page].
const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const token=()=>localStorage.getItem('token'), me=()=>JSON.parse(localStorage.getItem('user')||'null');
function toast(m){const t=$('#toast');if(!t)return alert(m);t.textContent=m;t.classList.remove('hidden');setTimeout(()=>t.classList.add('hidden'),3200);}
async function api(path,opts={}){const r=await fetch(path,{headers:{'Content-Type':'application/json',...(token()?{Authorization:'Bearer '+token()}:{})},...opts});const d=await r.json().catch(()=>({}));if(!r.ok)throw new Error(d.message||'Request failed');return d;}
const PROTECTED_PAGES=['index.html','projects.html','project.html','board.html','tasks.html','create-task.html'];
const AUTH_PAGES=['login.html','register.html','forgot-password.html','reset-password.html'];
const currentPage=()=>location.pathname.split('/').pop()||'index.html';
function safeNext(){const n=new URLSearchParams(location.search).get('next');return (n&&/^[a-z-]+\.html(\?.*)?$/.test(n)&&!AUTH_PAGES.includes(n.split('?')[0]))?n:null;}
function guardAuth(){const p=currentPage();if(PROTECTED_PAGES.includes(p)&&!token()){location.replace('login.html?next='+encodeURIComponent(p+location.search));return false;}if((p==='login.html'||p==='register.html')&&token()){location.replace(safeNext()||'index.html');return false;}return true;}
function logout(){localStorage.removeItem('token');localStorage.removeItem('user');location.href='login.html';}
function initNav(){const u=me(),loggedIn=!!token(),n=$('#navUser'),li=$('#navLogin'),su=$('#navSignup'),lo=$('#navLogout');if(n){n.textContent=loggedIn&&u?'Hi, '+u.name:'';n.classList.toggle('hidden',!loggedIn);}if(li)li.classList.toggle('hidden',loggedIn);if(su)su.classList.toggle('hidden',loggedIn);if(lo){lo.classList.toggle('hidden',!loggedIn);lo.onclick=logout;}}
guardAuth();
function requireLogin(){if(!token()){const p=currentPage();location.href='login.html?next='+encodeURIComponent(p+location.search);return false;}return true;}
function bindAuth(next){const f=$('#authForm');if(!f)return;f.onsubmit=async e=>{e.preventDefault();const isReg=document.body.dataset.page==='register';try{const body={email:$('#email').value,password:$('#password').value};if(isReg){body.name=$('#name').value;if($('#bio'))body.bio=$('#bio').value;}const d=await api('/api/auth/'+(isReg?'register':'login'),{method:'POST',body:JSON.stringify(body)});localStorage.setItem('token',d.token);localStorage.setItem('user',JSON.stringify(d.user));toast(isReg?'Account created!':'Welcome back!');location.href=next;}catch(err){toast(err.message);}};}
document.addEventListener('DOMContentLoaded',initNav);


// ----- Project management logic: projects, tasks, Kanban status -----
const badge=s=>({todo:'bg-slate-200 text-slate-700','in-progress':'bg-amber-100 text-amber-800',done:'bg-emerald-100 text-emerald-800'}[s]||'bg-slate-200');
const prio=p=>({high:'text-red-600',medium:'text-amber-600',low:'text-slate-400'}[p]||'');
const taskCard=t=>`<article class="card bg-white rounded-2xl shadow p-4"><div class="flex justify-between gap-2"><b>${esc(t.title)}</b><span class="text-xs font-bold px-2 py-1 rounded-full ${badge(t.status)}">${esc(t.status)}</span></div>${t.description?`<p class="text-sm text-slate-500 mt-1">${esc(t.description)}</p>`:''}<p class="text-xs mt-2">Assigned: <b>${esc(t.assignedTo||'Unassigned')}</b> &nbsp;<span class="${prio(t.priority)} font-bold">${esc(t.priority||'medium')} priority</span></p><div class="flex flex-wrap gap-2 mt-3">${['todo','in-progress','done'].filter(s=>s!==t.status).map(s=>`<button onclick="moveTask('${t.id}','${s}')" class="border text-xs font-semibold px-3 py-1.5 rounded-lg">Move to ${s}</button>`).join('')}</div><div class="mt-3 border-t pt-3 space-y-2">${(t.comments||[]).map(c=>`<p class="text-sm bg-slate-50 rounded-lg p-2"><b>${esc(c.author)}:</b> ${esc(c.text)}</p>`).join('')}<form onsubmit="return commentTask(event,'${t.id}')" class="flex gap-2"><input required placeholder="Add comment..." class="border rounded-lg px-3 py-2 flex-1 text-sm"><button class="btn-primary text-white text-sm font-bold px-3 rounded-lg">Add</button></form></div></article>`;
window.moveTask=async(id,status)=>{if(!requireLogin())return;try{await api('/api/tasks/'+id+'/status',{method:'PUT',body:JSON.stringify({status})});location.reload();}catch(e){toast(e.message);}};
window.commentTask=(ev,id)=>{ev.preventDefault();if(!requireLogin())return false;const text=ev.target.querySelector('input').value;api('/api/tasks/'+id+'/comments',{method:'POST',body:JSON.stringify({text})}).then(()=>location.reload()).catch(e=>toast(e.message));return false;};
const projCard=pr=>`<article class="card bg-white rounded-2xl shadow p-6"><h3 class="font-extrabold text-xl">${esc(pr.name)}</h3><p class="text-slate-500 text-sm mt-1">${esc(pr.description||'')}</p><p class="text-xs mt-3">${(pr.members||[]).length} member(s)</p><a href="project.html?id=${pr.id}" class="inline-block mt-4 btn-primary text-white font-bold px-4 py-2 rounded-xl">Open board</a></article>`;
async function renderBoard(projectId){const tasks=await api('/api/tasks'+(projectId?'?projectId='+encodeURIComponent(projectId):''));['todo','in-progress','done'].forEach(s=>{const list=tasks.filter(t=>t.status===s);const col=document.getElementById('col-'+s),c=document.getElementById('c-'+s);if(col)col.innerHTML=list.length?list.map(taskCard).join(''):'<p class="text-sm text-slate-400 bg-white/60 rounded-xl p-4">No tasks here.</p>';if(c)c.textContent='('+list.length+')';});}
document.addEventListener('DOMContentLoaded',async()=>{const pg=document.body.dataset.page;if(PROTECTED_PAGES.includes(currentPage())&&!token())return;try{
 if(pg==='index'){const st=await api('/api/stats');$('#stats').innerHTML=[['Projects',st.projects],['Total tasks',st.tasks],['To Do',st.todo],['In Progress',st.inProgress],['Done',st.done]].map(x=>`<div class="bg-white rounded-2xl shadow p-5 text-center"><div class="text-3xl font-extrabold">${x[1]}</div><div class="text-sm text-slate-500">${x[0]}</div></div>`).join('');$('#projects').innerHTML=(await api('/api/projects')).map(projCard).join('');$('#recent').innerHTML=(await api('/api/tasks')).slice(-5).reverse().map(taskCard).join('');}
 if(pg==='projects'){const render=async()=>{$('#projects').innerHTML=(await api('/api/projects')).map(projCard).join('');};await render();$('#projectForm').onsubmit=async e=>{e.preventDefault();if(!requireLogin())return;try{await api('/api/projects',{method:'POST',body:JSON.stringify({name:$('#pname').value,description:$('#pdesc').value})});toast('Project created');e.target.reset();await render();}catch(err){toast(err.message);}};}
 if(pg==='board'){const prs=await api('/api/projects');$('#projectFilter').innerHTML='<option value="">All projects</option>'+prs.map(pr=>`<option value="${pr.id}">${esc(pr.name)}</option>`).join('');await renderBoard('');$('#projectFilter').onchange=e=>renderBoard(e.target.value);}
 if(pg==='project'){const id=new URLSearchParams(location.search).get('id');const pr=await api('/api/projects/'+id);$('#projectHead').innerHTML=`<h1 class="text-4xl font-extrabold">${esc(pr.name)}</h1><p class="text-slate-500 mt-1">${esc(pr.description||'')}</p>`;await renderBoard(id);}
 if(pg==='tasks'){const render=async()=>{const q=new URLSearchParams();if($('#search').value)q.set('search',$('#search').value);if($('#status').value)q.set('status',$('#status').value);const ts=await api('/api/tasks?'+q);$('#tasks').innerHTML=ts.length?ts.map(taskCard).join(''):'<p class="bg-white rounded-2xl shadow p-8">No tasks match.</p>';};['search','status'].forEach(id=>$('#'+id).addEventListener('input',render));await render();}
 if(pg==='create-task'){if(!requireLogin())return;const prs=await api('/api/projects');$('#projectId').innerHTML=prs.map(pr=>`<option value="${pr.id}">${esc(pr.name)}</option>`).join('');$('#taskForm').onsubmit=async e=>{e.preventDefault();try{await api('/api/tasks',{method:'POST',body:JSON.stringify({title:$('#title').value,description:$('#description').value,projectId:$('#projectId').value,assignedTo:$('#assignedTo').value,status:$('#status').value,priority:$('#priority').value})});toast('Task created');location.href='board.html';}catch(err){toast(err.message);}};}
 if(pg==='login'||pg==='register')bindAuth('index.html');
}catch(e){toast(e.message);}});

// ----- Professional auth: validation, loading, show/hide, forgot/reset -----
function showMsg(m,ok=false){const b=$('#formMsg');if(!b)return toast(m);b.textContent=m;b.className='form-msg '+(ok?'success':'error');}
function setLoading(btn,on,label){if(!btn)return;btn.disabled=on;btn.textContent=on?'Please wait...':label;}
document.addEventListener('DOMContentLoaded',()=>{
 const nx=safeNext();if(nx)$$('a[href="login.html"],a[href="register.html"]').forEach(a=>a.href=a.getAttribute('href')+'?next='+encodeURIComponent(nx));
 $$('.togglePw').forEach(b=>b.onclick=()=>{const i=document.getElementById(b.dataset.target);const show=i.type==='password';i.type=show?'text':'password';b.textContent=show?'Hide':'Show';});
 const ff=$('#forgotForm'); if(ff) ff.onsubmit=async e=>{e.preventDefault();const btn=$('#submitBtn');const email=$('#email').value.trim().toLowerCase();
   if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))return showMsg('Please enter a valid email address.');
   setLoading(btn,true,'Send Reset Link');try{const d=await api('/api/auth/forgot-password',{method:'POST',body:JSON.stringify({email})});
   showMsg(d.devResetLink?d.message+' Demo mode reset link: '+d.devResetLink:d.message,true);}catch(err){showMsg(err.message);}finally{setLoading(btn,false,'Send Reset Link');}};
 const rf=$('#resetForm'); if(rf) rf.onsubmit=async e=>{e.preventDefault();const btn=$('#submitBtn');
   const token=new URLSearchParams(location.search).get('token');const password=$('#password').value;
   if(!token)return showMsg('Reset token is missing. Open the link from your email again.');
   if(password.length<6)return showMsg('Password must be at least 6 characters.');
   if(password!==$('#confirmPassword').value)return showMsg('Passwords do not match.');
   setLoading(btn,true,'Reset Password');try{const d=await api('/api/auth/reset-password',{method:'POST',body:JSON.stringify({token,password})});
   showMsg(d.message+' Redirecting to login...',true);setTimeout(()=>location.href='login.html',1200);}catch(err){showMsg(err.message);}finally{setLoading(btn,false,'Reset Password');}};
});
function bindAuth(next){const f=$('#authForm');if(!f)return;f.onsubmit=async e=>{e.preventDefault();
 const isReg=document.body.dataset.page==='register';const btn=$('#submitBtn');const label=isReg?'Create Account':'Login';
 const email=$('#email').value.trim().toLowerCase(),password=$('#password').value;
 if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))return showMsg('Please enter a valid email address.');
 if(password.length<6)return showMsg('Password must be at least 6 characters.');
 const body={email,password};
 if(isReg){body.name=$('#name').value.trim();if(body.name.length<3)return showMsg('Please enter your full name.');
   if($('#confirmPassword')&&password!==$('#confirmPassword').value)return showMsg('Passwords do not match.');
   if($('#bio'))body.bio=$('#bio').value.trim();}
 setLoading(btn,true,label);
 try{const d=await api('/api/auth/'+(isReg?'register':'login'),{method:'POST',body:JSON.stringify(body)});
 localStorage.setItem('token',d.token);localStorage.setItem('user',JSON.stringify(d.user));
 showMsg(isReg?'Account created successfully!':'Welcome back!',true);toast(isReg?'Account created!':'Welcome back!');
 setTimeout(()=>location.href=safeNext()||next,500);}catch(err){showMsg(err.message);}finally{setLoading(btn,false,label);}};}
