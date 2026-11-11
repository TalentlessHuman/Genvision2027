import mongoose from 'mongoose';
const schema=new mongoose.Schema({key:{type:String,unique:true},cap:{type:Number,required:true},reserved:{type:Number,default:0}},{timestamps:true});
export default mongoose.model('CapacityCounter',schema);
