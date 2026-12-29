import dns from "node:dns";

dns.setServers(["8.8.8.8", "1.1.1.1"]);
import dotenv from 'dotenv';
import express from 'express';
import mongoose from 'mongoose';
import cors from 'cors';
import path from 'path';
import { fileURLToPath } from 'url';
import authRoutes from './routes/auth.js';
import contentRoutes from './routes/content.js';
import registrationRoutes from './routes/registrations.js';
import scoreRoutes from './routes/scores.js';
import uploadRoutes from './routes/uploads.js';
import portalRoutes from './routes/portal.js';
import announcementsRoutes from './routes/announcements.js';
import chatRoutes from './routes/chat.js';
import { gzipJson, gzipStatic, siteStatic, staticCacheHeaders } from './bandwidth.js';
const app=express(); const __dirname=path.dirname(fileURLToPath(import.meta.url));
// Always load the server-local .env, regardless of the directory used to start npm.
dotenv.config({path:path.resolve(__dirname,'../.env')});
const allowedOrigins=[process.env.CLIENT_ORIGIN||'http://localhost:5173',process.env.REGISTRATION_SITE_URL||'https://genvision-registration.onrender.com'].join(',').split(',').map(value=>value.trim().replace(/^\[([^\]]+)\]\(.+\)$/,'$1').replace(/\/$/, '')).filter(Boolean);
// The website's chat assistant: has its own list of allowed sites, so it is mounted before the general CORS rule.
app.use('/api/chat', express.json({limit:'32kb'}), chatRoutes);
app.use(cors({origin:allowedOrigins.length?allowedOrigins:true}));
// Public, read-only website data may be loaded from any website (the plain HTML copy on iitb.ac.in reads it).
const publicData = /^\/api\/(content|content\/nearby|announcements|portal\/event-seats|site-data)\/?$/;
app.use((req, res, next) => { if (req.method === 'GET' && publicData.test(req.path)) res.set('Access-Control-Allow-Origin', '*'); next(); }); app.use(express.json({limit:'2mb'}));
app.use(gzipJson);
app.use('/uploads',express.static(path.resolve(__dirname,'../uploads')));
app.get('/api/health',(_req,res)=>res.json({status:'ok'}));
app.use('/api/auth', authRoutes);
app.use('/api/content', contentRoutes);
app.use('/api/announcements', announcementsRoutes);
app.use('/api/registrations', registrationRoutes);
app.use('/api/scores', scoreRoutes);
app.use('/api/uploads', uploadRoutes);
app.use('/api/portal', portalRoutes);
// One download with all the public website data (content, announcements, Stay & Food, seats left), for the
// plain HTML copy of the site on iitb.ac.in. That copy uses this file only if it can't reach this server.
app.get('/api/site-data', async (_req, res, next) => {
  try {
    const base = `http://127.0.0.1:${process.env.PORT || 5000}/api`;
    const get = async route => { const response = await fetch(base + route); return response.ok ? response.json() : null; };
    const [content, announcements, nearby, seats] = await Promise.all([get('/content'), get('/announcements'), get('/content/nearby'), get('/portal/event-seats')]);
    res.set({ 'Cache-Control': 'no-store', 'Content-Disposition': 'attachment; filename="site-data.json"' })
      .json({ savedAt: new Date().toISOString(), content, announcements, nearby, seats });
  } catch (error) {
    next(error);
  }
});
// The public website is the plain HTML site in iitb-site/ (also deployed on iitb.ac.in, which now only links here).
// It is served from / ; the React app keeps only the participant dashboard, the admin and Bio-Arcade.
// This service must redeploy when iitb-site/ changes: its Render build filter should not ignore iitb-site/**
// (until that is fixed, a small commit outside iitb-site/ triggers the deploy).
const siteRoot=path.resolve(__dirname,'../../iitb-site');
const clientDist=path.resolve(__dirname,'../../client/dist');
const APP_PAGES=['/participant','/admin','/game'];
// Old addresses of the React public pages (links in emails, posters, search results) open the same page here.
const OLD_PAGES={'/about':'about.html','/events':'events.html','/schedule':'schedule.html','/team':'team.html','/speakers':'speakers.html',
  '/gallery':'gallery.html','/feedback':'feedback.html','/testimonials':'feedback.html','/nearby':'stay-food.html','/stay-food':'stay-food.html',
  '/contact':'contact.html','/faq':''};
app.get(/^\/(events|speakers)\/([^/]+)\/?$/,(req,res)=>{
  const [,kind,slug]=req.path.match(/^\/(events|speakers)\/([^/]+)/);
  let name=slug; try{name=decodeURIComponent(slug)}catch{/* keep as is */}
  res.redirect(301,`/${kind==='events'?'event.html?e=':'speaker.html?s='}${encodeURIComponent(name)}`);
});
app.get(Object.keys(OLD_PAGES).flatMap(p=>[p,p+'/']),(req,res)=>{
  const q=req.originalUrl.indexOf('?');
  res.redirect(301,'/'+OLD_PAGES[req.path.replace(/\/$/,'')]+(q>=0?req.originalUrl.slice(q):''));
});
app.use(siteStatic(siteRoot));
app.use(gzipStatic(clientDist));
app.use(express.static(clientDist,{setHeaders:staticCacheHeaders}));
app.get(APP_PAGES.flatMap(p=>[p,p+'/']),(_req,res,next)=>res.sendFile(path.join(clientDist,'index.html'),err=>{if(err)next()}));
// Any other address that isn't a file: the home page.
app.get('*',(req,res,next)=>{if(req.path.startsWith('/api/'))return next();res.redirect(302,'/')});
app.use((err,_req,res,_next)=>{console.error(err);res.status(500).json({message:'Something went wrong on the server.'})});
// const port=process.env.PORT||5000;
// mongoose.connect(process.env.MONGO_URI||'mongodb://127.0.0.1:27017/genvision27').then(()=>{console.log('MongoDB connected');app.listen(port,()=>console.log(`API running on ${port}`));}).catch(err=>{console.error('MongoDB connection failed:',err.message);process.exit(1)});
const port = process.env.PORT || 5000;

console.log("MongoDB URI loaded:", !!process.env.MONGO_URI);

mongoose.connect(process.env.MONGO_URI, {
    serverSelectionTimeoutMS: 15000,
})
.then(() => {
    console.log("MongoDB connected successfully!");
    app.listen(port, () => {
        console.log(`API running on port ${port}`);
    });
})
.catch((err) => {
    console.error("\n========== MONGODB DIAGNOSTICS ==========");
    console.error("Error:", err.message);

    if (err.reason?.servers) {
        for (const [address, server] of err.reason.servers) {
            console.error("\nServer:", address);
            console.error("Server type:", server.type);
            console.error("Network error:", server.error?.name);
            console.error("Network message:", server.error?.message);
            console.error("Network cause:", server.error?.cause);
        }
    }

    console.error("\n=========================================");
    process.exit(1);
});
