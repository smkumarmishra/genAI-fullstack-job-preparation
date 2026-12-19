const mongoose = require("mongoose");

const userSchema = new mongoose.Schema({
    userName:{
        type:String,
        required:true,
        unique:[true, "This username has already taken"]
    },
    email:{
        type:String,
        required:true,
        unique:[true, "This email has already taken"]
    },
    password:{
        type:String,
        required:true
    },
    age:{
        type:Number,
        min:13,
        max:120,
        default:null
    },
    profession:{
        type:String,
        trim:true,
        maxlength:100,
        default:""
    },
    profileImage:{
        type:String,
        maxlength:1500000,
        default:""
    }
})

const userModel = mongoose.model("User", userSchema);

module.exports = userModel;  