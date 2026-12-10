// server.js - one simple Express server: API + static frontend.
// Architecture: Browser -> Frontend (public/) -> Express API -> MongoDB (Mongoose)
// If MONGO_URI is missing/fails, in-memory seed data is used so demo/video still works.
require('dotenv').config();
const express=require('express'), cors=require('cors'), path=require('path');
const mongoose=require('mongoose'), bcrypt=require('bcryptjs'), jwt=require('jsonwebtoken'), crypto=require('crypto');
let nodemailer=null; try{nodemailer=require('nodemailer');}catch(e){console.log('nodemailer not installed yet - run npm install');}
const app=express();
app.use(cors()); app.use(express.json());
app.use(express.static(path.join(__dirname,'public')));
const PORT=process.env.PORT||5002;
const SECRET=process.env.JWT_SECRET||'dev-secret-change-in-env';
let dbReady=false;
// Why: frontend must never talk to MongoDB directly; only Express does.
if(process.env.MONGO_URI){
  mongoose.connect(process.env.MONGO_URI,{serverSelectionTimeoutMS:5000})
   .then(async()=>{dbReady=true;console.log('MongoDB connected - database:',mongoose.connection.name);await seedDb();})
   .catch(e=>console.log('MongoDB connection failed, using in-memory demo data:',e.message));
}else console.log('No MONGO_URI set: using in-memory demo data (set MONGO_URI in .env for MongoDB).');
const id=x=>String(x._id||x.id);
const pubUser=u=>({id:id(u),name:u.name,email:u.email,bio:u.bio||'',followers:u.followers||[],following:u.following||[]});
function auth(req,res,next){ // JWT = signed login ticket
  const h=req.headers.authorization||''; const token=h.replace('Bearer ','');
  if(!token) return res.status(401).json({message:'Login required'});
  try{req.user=jwt.verify(token,SECRET);next();}catch(e){res.status(401).json({message:'Invalid token'});}
}
async function findUserByEmail(email){ email=String(email||'').trim().toLowerCase();
  if(dbReady) return await User.findOne({email});
  return users.find(u=>u.email===email);
}
async function createUser(data){
  if(dbReady) return await User.create(data);
  const u={id:'u'+Date.now(),followers:[],following:[],...data}; users.push(u); return u;
}
const validEmail=e=>/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(e||''));
async function sendResetEmail(email,link){
  const {SMTP_HOST,SMTP_PORT,SMTP_USER,SMTP_PASS,MAIL_FROM}=process.env;
  if(!nodemailer||!SMTP_HOST||!SMTP_USER||!SMTP_PASS) return false; // demo mode
  const t=nodemailer.createTransport({host:SMTP_HOST,port:Number(SMTP_PORT||587),secure:Number(SMTP_PORT)===465,auth:{user:SMTP_USER,pass:SMTP_PASS}});
  await t.sendMail({from:MAIL_FROM||SMTP_USER,to:email,subject:'Password reset link',html:`<h2>Reset your password</h2><p>Click the link below (valid 1 hour):</p><p><a href="${link}">${link}</a></p><p>If you did not request this, ignore this email.</p>`});
  return true;
}
function makeAuthRoutes(){
 app.post('/api/auth/register',async(req,res)=>{
  try{const name=String(req.body?.name||'').trim(), email=String(req.body?.email||'').trim().toLowerCase(), password=String(req.body?.password||'');
   if(name.length<3) return res.status(400).json({message:'Please enter your full name'});
   if(!validEmail(email)) return res.status(400).json({message:'Please enter a valid email address'});
   if(password.length<6) return res.status(400).json({message:'Password must be at least 6 characters'});
   if(await findUserByEmail(email)) return res.status(409).json({message:'Email already registered. Please login.'});
   const user=await createUser({name,email,password:bcrypt.hashSync(password,10),bio:req.body.bio||''});
   res.status(201).json({token:jwt.sign({id:id(user),email},SECRET,{expiresIn:'7d'}),user:pubUser(user)});
  }catch(e){res.status(400).json({message:e.message});}
 });
 app.post('/api/auth/login',async(req,res)=>{
  try{const email=String(req.body?.email||'').trim().toLowerCase(), password=String(req.body?.password||'');
   if(!validEmail(email)||!password) return res.status(400).json({message:'Email and password are required'});
   const user=await findUserByEmail(email);
   if(!user||!bcrypt.compareSync(password,user.password)) return res.status(401).json({message:'Invalid email or password'});
   res.json({token:jwt.sign({id:id(user),email:user.email},SECRET,{expiresIn:'7d'}),user:pubUser(user)});
  }catch(e){res.status(500).json({message:e.message});}
 });
 app.post('/api/auth/forgot-password',async(req,res)=>{
  try{const email=String(req.body?.email||'').trim().toLowerCase();
   if(!validEmail(email)) return res.status(400).json({message:'Please enter a valid email address'});
   const user=await findUserByEmail(email);
   // Same message either way so attackers cannot probe which emails exist.
   const msg='If this email is registered, a password reset link has been sent.';
   if(!user) return res.json({message:msg});
   const raw=crypto.randomBytes(32).toString('hex');
   user.resetPasswordTokenHash=crypto.createHash('sha256').update(raw).digest('hex');
   user.resetPasswordExpires=new Date(Date.now()+60*60*1000); // 1 hour
   if(dbReady) await user.save();
   const base=process.env.APP_URL||('http://localhost:'+PORT);
   const link=base+'/reset-password.html?token='+raw;
   let emailed=false; try{emailed=await sendResetEmail(email,link);}catch(e){console.log('Reset email failed:',e.message);}
   if(!emailed) console.log('[demo mode] Password reset link for',email,':',link);
   const out={message:msg};
   if(!emailed&&process.env.NODE_ENV!=='production'){out.devResetLink=link;out.demoMode=true;}
   res.json(out);
  }catch(e){res.status(500).json({message:e.message});}
 });
 app.post('/api/auth/reset-password',async(req,res)=>{
  try{const raw=String(req.body?.token||''), password=String(req.body?.password||'');
   if(!raw) return res.status(400).json({message:'Reset token is required'});
   if(password.length<6) return res.status(400).json({message:'Password must be at least 6 characters'});
   const hash=crypto.createHash('sha256').update(raw).digest('hex');
   let user=null;
   if(dbReady) user=await User.findOne({resetPasswordTokenHash:hash,resetPasswordExpires:{$gt:new Date()}});
   else user=users.find(u=>u.resetPasswordTokenHash===hash&&u.resetPasswordExpires&&new Date(u.resetPasswordExpires)>new Date());
   if(!user) return res.status(400).json({message:'Reset link is invalid or expired. Request a new one.'});
   user.password=bcrypt.hashSync(password,10); user.resetPasswordTokenHash=null; user.resetPasswordExpires=null;
   if(dbReady) await user.save();
   res.json({message:'Password reset successful. Please login with your new password.'});
  }catch(e){res.status(500).json({message:e.message});}
 });
}

const User=require('./models/User'), Project=require('./models/Project'), Task=require('./models/Task');
let users=[{id:'u1',name:'Demo User',email:'demo@codealpha.test',password:bcrypt.hashSync('demo123',10),bio:'Project manager',followers:[],following:[]}];
let projects=[{id:'proj1',name:'CodeAlpha Website',description:'Build and submit internship projects',owner:'u1',members:['u1']},{id:'proj2',name:'Mobile App Launch',description:'Plan, design and launch a campus mobile app',owner:'u1',members:['u1']}];
let tasks=[
 {id:'t1',projectId:'proj1',title:'Design homepage',assignedTo:'Ali',status:'todo',comments:[]},
 {id:'t2',projectId:'proj1',title:'Build products API',assignedTo:'Ali',status:'in-progress',comments:[{author:'Demo User',text:'API routes planned'}]},
 {id:'t3',projectId:'proj1',title:'Connect MongoDB',assignedTo:'Sara',status:'todo',comments:[]},
 {id:'t4',projectId:'proj1',title:'Setup Express server',assignedTo:'Ali',status:'done',priority:'high',description:'Express, CORS and JSON middleware',comments:[]},
 {id:'t5',projectId:'proj1',title:'Add cart and checkout',assignedTo:'Ali',status:'in-progress',priority:'high',description:'Cart in localStorage, protected order API',comments:[{author:'Demo User',text:'Cart total working'}]},
 {id:'t6',projectId:'proj1',title:'Record LinkedIn video',assignedTo:'Ali',status:'todo',priority:'medium',description:'60-90 second demo for each project',comments:[]},
 {id:'t7',projectId:'proj2',title:'Design app screens',assignedTo:'Fatima',status:'in-progress',priority:'medium',description:'Login, home and profile screens',comments:[]},
 {id:'t8',projectId:'proj2',title:'Write API documentation',assignedTo:'Ahmed',status:'todo',priority:'low',description:'Document every route with examples',comments:[]}];
async function seedDb(){
 let demo=await User.findOne({email:'demo@codealpha.test'});
 if(!demo) demo=await User.create({name:'Demo User',email:'demo@codealpha.test',password:bcrypt.hashSync('demo123',10)});
 if((await Project.countDocuments())===0){
   const created={};
   for(const pr of projects){const cp=await Project.create({name:pr.name,description:pr.description,owner:String(demo._id),members:[String(demo._id)]});created[pr.id]=String(cp._id);}
   await Task.insertMany(tasks.map(({id,projectId,...t})=>({...t,projectId:created[projectId]||created.proj1})));
 }
}
const pubProj=p=>({id:id(p),name:p.name,description:p.description,owner:p.owner,members:p.members||[]});
const pubTask=t=>({id:id(t),projectId:t.projectId,title:t.title,description:t.description||'',assignedTo:t.assignedTo,status:t.status,priority:t.priority||'medium',dueDate:t.dueDate||'',comments:t.comments||[]});
makeAuthRoutes();
app.get('/api/projects',async(req,res)=>{res.json((dbReady?await Project.find():projects).map(pubProj));});
app.post('/api/projects',auth,async(req,res)=>{
 try{if(!req.body.name) return res.status(400).json({message:'name required'});
  const data={name:req.body.name,description:req.body.description||'',owner:req.user.id,members:[req.user.id]};
  if(dbReady){const p=await Project.create(data);return res.status(201).json(pubProj(p));}
  const p={id:'proj'+Date.now(),...data};projects.push(p);res.status(201).json(p);}
 catch(e){res.status(400).json({message:e.message});}
});
app.get('/api/tasks',async(req,res)=>{
 let list=dbReady?await Task.find():tasks;
 if(req.query.projectId) list=list.filter(t=>t.projectId===req.query.projectId);
 if(req.query.status) list=list.filter(t=>t.status===req.query.status);
 if(req.query.search) list=list.filter(t=>(t.title+' '+(t.assignedTo||'')).toLowerCase().includes(String(req.query.search).toLowerCase()));
 res.json(list.map(pubTask));
});
app.post('/api/tasks',auth,async(req,res)=>{
 try{if(!req.body.title) return res.status(400).json({message:'title required'});
  const data={projectId:req.body.projectId||(projects[0]&&projects[0].id)||'',title:req.body.title,description:req.body.description||'',assignedTo:req.body.assignedTo||'',status:req.body.status||'todo',priority:req.body.priority||'medium',dueDate:req.body.dueDate||'',comments:[]};
  if(dbReady){const t=await Task.create(data);return res.status(201).json(pubTask(t));}
  const t={id:'t'+Date.now(),...data};tasks.push(t);res.status(201).json(t);}
 catch(e){res.status(400).json({message:e.message});}
});
async function getTask(tid){return dbReady?await Task.findById(tid):tasks.find(x=>x.id===tid);}
// Advanced detail pages
app.get('/api/projects/:id',async(req,res)=>{try{const pr=dbReady?await Project.findById(req.params.id):projects.find(x=>x.id===req.params.id);if(!pr)return res.status(404).json({message:'Project not found'});res.json(pubProj(pr));}catch(e){res.status(404).json({message:'Project not found'});}});
app.get('/api/tasks/:id',async(req,res)=>{try{const t=await getTask(req.params.id);if(!t)return res.status(404).json({message:'Task not found'});res.json(pubTask(t));}catch(e){res.status(404).json({message:'Task not found'});}});
app.get('/api/stats',async(req,res)=>{const ts=dbReady?await Task.find():tasks;res.json({projects:dbReady?await Project.countDocuments():projects.length,tasks:ts.length,todo:ts.filter(t=>t.status==='todo').length,inProgress:ts.filter(t=>t.status==='in-progress').length,done:ts.filter(t=>t.status==='done').length});});
app.put('/api/tasks/:id/status',auth,async(req,res)=>{
 try{const allowed=['todo','in-progress','done'];
  if(!allowed.includes(req.body.status)) return res.status(400).json({message:'status must be todo, in-progress, or done'});
  const t=await getTask(req.params.id); if(!t) return res.status(404).json({message:'Task not found'});
  t.status=req.body.status; if(dbReady) await t.save(); res.json(pubTask(t));}
 catch(e){res.status(400).json({message:e.message});}
});
app.post('/api/tasks/:id/comments',auth,async(req,res)=>{
 try{if(!req.body.text) return res.status(400).json({message:'text required'});
  const t=await getTask(req.params.id); if(!t) return res.status(404).json({message:'Task not found'});
  const me=dbReady?await User.findById(req.user.id):users.find(x=>x.id===req.user.id);
  t.comments.push({author:me?me.name:'User',text:req.body.text});
  if(dbReady) await t.save(); res.status(201).json(pubTask(t));}
 catch(e){res.status(400).json({message:e.message});}
});
app.get('/api/health',(req,res)=>res.json({ok:true,dbReady}));
app.listen(PORT,()=>console.log('TaskFlow Project Management Tool running at http://localhost:'+PORT));
