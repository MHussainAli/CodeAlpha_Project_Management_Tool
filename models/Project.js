// Mongoose schema = shape/contract of data in MongoDB.
const mongoose=require('mongoose');
const schema=new mongoose.Schema({name:{type:String,required:true},description:{type:String,default:''},owner:String,members:[String]},{timestamps:true});
module.exports=mongoose.models.Project||mongoose.model('Project',schema);
