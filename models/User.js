// Mongoose schema = shape/contract of data in MongoDB.
const mongoose=require('mongoose');
const schema=new mongoose.Schema({name:{type:String,required:true},email:{type:String,required:true,unique:true},password:{type:String,required:true},bio:{type:String,default:''},followers:[String],following:[String],resetPasswordTokenHash:{type:String,default:null},resetPasswordExpires:{type:Date,default:null}},{timestamps:true});
module.exports=mongoose.models.User||mongoose.model('User',schema);
