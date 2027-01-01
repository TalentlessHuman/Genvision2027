import mongoose from 'mongoose';
const schema = new mongoose.Schema({
  registrationId:{type:String,unique:true,required:true}, name:{type:String,required:true,trim:true}, email:{type:String,required:true,lowercase:true,trim:true,index:true},
  phone:{type:String,required:true}, whatsapp:String, gender:String, studyingInMumbai:String, collegeIdDoc:{publicId:String,cloud:String,format:String}, governmentIdDoc:{publicId:String,cloud:String,format:String},
  institute:{type:String,required:true,trim:true}, collegeCategory:{type:String,default:'other'}, instituteAddress:String,district:String,degree:String,branch:String,teamName:String, teamNameKey:{type:String,index:true},
  passwordHash:{type:String,required:true,select:false}, status:{type:String,default:'registered'}, paymentStatus:{type:String,enum:['unpaid','created','paid','failed'],default:'unpaid'},
  amount:{type:Number,default:409}, paymentMethod:{type:String,enum:['razorpay','cash']}, razorpayOrderId:String,razorpayPaymentId:String,razorpaySignature:String, lateRazorpayPayments:[String], replacedRazorpayOrders:[String],receiptNumber:String, paidAt:Date,
  accommodationRequested:{type:Boolean,default:false}, accommodationStatus:{type:String,enum:['not_requested','awaiting_payment','pending','waitlisted','allotted','cancelled'],default:'not_requested'}, accommodationCollegeKey:String, accommodationLocation:String, accommodationCancelReason:{type:String,maxlength:300}, accommodationCapacityReserved:{type:Boolean,default:false}, accommodationCapacityKeys:{type:[String],default:undefined},
  extraRoom:{status:{type:String,enum:['created','paid','declined']},amount:Number,orderId:String,paymentId:String,signature:String,paidAt:Date,receiptNumber:String,declinedAt:Date},
  collegeIdFile:{type:Buffer,select:false}, collegeIdMime:String, accommodationConsent:Boolean,
  events:[String], eventTeams:[{_id:false,eventId:String,teamName:String,teamKey:String,teamSize:Number,role:String,status:String}], customAnswers:{type:mongoose.Schema.Types.Mixed,default:{}}, eventAnswers:[{_id:false,eventId:String,answers:[{_id:false,question:String,answer:String}],submittedAt:Date}], welcomeEmailSent:{type:Boolean,default:false}, resetTokenHash:{type:String,select:false}, resetTokenExpires:{type:Date,select:false}, resetRequestedAt:{type:Date,select:false}, emailDeliveryStatus:String
},{timestamps:true});
schema.index({razorpayOrderId:1}); schema.index({razorpayPaymentId:1});
export default mongoose.model('Registration',schema);
