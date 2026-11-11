import mongoose from 'mongoose';
const schema=new mongoose.Schema({key:{type:String,unique:true,default:'main'},fee:{type:Number,default:409},overallAccommodationCap:{type:Number,default:500},colleges:{type:[{name:String,key:String,cap:{type:Number,default:30},active:{type:Boolean,default:true}}],default:[]},otherCap:{type:Number,default:0},formFields:{type:[mongoose.Schema.Types.Mixed],default:[]},events:{type:[{name:String,active:{type:Boolean,default:true},capacity:Number}],default:[]},updatedBy:String},{timestamps:true});
export default mongoose.model('PortalConfig',schema);
