// Mongoose schema = shape/contract of data in MongoDB.
const mongoose=require('mongoose');
const schema=new mongoose.Schema({projectId:String,title:{type:String,required:true},assignedTo:String,status:{type:String,enum:['todo','in-progress','done'],default:'todo'},description:{type:String,default:''},priority:{type:String,enum:['low','medium','high'],default:'medium'},dueDate:String,comments:[{author:String,text:String,createdAt:{type:Date,default:Date.now}}]},{timestamps:true});
module.exports=mongoose.models.Task||mongoose.model('Task',schema);
