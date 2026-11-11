import nodemailer from 'nodemailer';
import {v2 as cloudinary} from 'cloudinary';
export async function sendMail({to,subject,html,text}){
 const host=process.env.SMTP_HOST, user=process.env.SMTP_USER, pass=process.env.SMTP_PASS;
 if(!host||!user||!pass) throw new Error('Email is not configured. Set SMTP_HOST, SMTP_USER and SMTP_PASS.');
 const transporter=nodemailer.createTransport({host,port:Number(process.env.SMTP_PORT||587),secure:String(process.env.SMTP_SECURE)==='true',auth:{user,pass}});
 return transporter.sendMail({from:process.env.MAIL_FROM||user,to,subject,html,text});
}
export async function uploadPrivateDocument(file){
 const accounts=[];for(let i=1;i<=5;i++){const cloud=process.env[`CLOUDINARY_${i}_CLOUD_NAME`]||(i===1?process.env.CLOUDINARY_CLOUD_NAME:'');const key=process.env[`CLOUDINARY_${i}_API_KEY`]||(i===1?process.env.CLOUDINARY_API_KEY:'');const secret=process.env[`CLOUDINARY_${i}_API_SECRET`]||(i===1?process.env.CLOUDINARY_API_SECRET:'');if(cloud&&key&&secret)accounts.push({cloud,key,secret});}
 let last;for(const a of accounts){try{const c=cloudinary.config({cloud_name:a.cloud,api_key:a.key,api_secret:a.secret,secure:true});const result=await new Promise((resolve,reject)=>cloudinary.uploader.upload_stream({resource_type:'raw',folder:'genvision2027/private-documents',type:'authenticated',access_mode:'authenticated',use_filename:false,unique_filename:true},(e,r)=>e?reject(e):resolve(r)).end(file.buffer));return {publicId:result.public_id,cloud:a.cloud,format:result.format};}catch(e){last=e;}}
 throw new Error(last?.message||'No Cloudinary account configured.');
}
