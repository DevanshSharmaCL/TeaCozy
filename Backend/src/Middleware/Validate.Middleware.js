const { body, param, validationResult } = require("express-validator");

const HandleValidation = (req, res, next) => {
  const Error = validationResult(req);

  if (!Error.isEmpty()) {
    return res.status(400).json({
      message: "Validation Failed",
      Errors: Error.array().map((e) => ({
        field: e.path,
        message: e.msg,
      })),
    });
  }
  next();
};

const RegisterValidation = [
  body("UserName")
  .isString()
    .trim()
    .notEmpty()
    .withMessage("UserName Is Required")
    .bail({ level: "request" }) // Stops the whole request if empty
    .isLength({ min: 3, max: 16 })
    .withMessage("UserName must be btw 3-16 characters")
    .bail({ level: "request" }) // Stops the whole request if length fails
    .matches(/^[a-zA-Z0-9_]+$/)
    .withMessage("UserName can only have letters, numbers and _")
    .bail({ level: "request" }),

  body("Email")
  .isString()
    .trim()
    .notEmpty()
    .withMessage("Email Is Required")
    .bail({ level: "request" })
    .isEmail()
    .withMessage("Enter a Valid Email")
    .normalizeEmail()
    .bail({ level: "request" }),

  body("Password")
  .isString()
    .notEmpty()
    .withMessage("Password is Required")
    .isLength({ min: 8, max: 64 })
    .withMessage("Password must be btw 8-64 characters")
    .bail({ level: "request" }),

  HandleValidation,
];

const LoginValidation = [
  body("Email")
  .isString()
    .trim()
    .notEmpty()
    .withMessage("Email Is Required")
    .bail({ level: "request" })
    .isEmail()
    .withMessage("Enter a Valid Email")
    .normalizeEmail()
    .bail({ level: "request" }),

  body("Password")
  .isString()
    .notEmpty()
    .withMessage("Password is Required")
    .bail({ level: "request" })
    .isLength({ min: 8, max: 64 })
    .withMessage("Password must be btw 8-64 characters"),

  HandleValidation,
];

const ProfileValidation = [
  body("DisplayName")
    .optional()
    .isString()
    .trim()
    .notEmpty()
    .withMessage("Name is required")
    .bail({ level: "request" })
    .isLength({ min: 2, max: 30 })
    .withMessage("Name must be 2-30 characters"),
    
  HandleValidation,
];

const HistoryValidation = [
  param("userId")
    .isMongoId()
    .withMessage("Invalid user id"),
    
  HandleValidation,
];

const SendValidation = [
  body("receiverId")
    .isMongoId()
    .withMessage("Invalid receiver id")
    .bail({ level: "request" }),

  body("text")
    .trim()
    .notEmpty()
    .withMessage("Message cannot be empty")
    .bail({ level: "request" })
    .isLength({ max: 1000 })
    .withMessage("Message is too long (max 1000)"),
    
  HandleValidation,
];

module.exports = {
  RegisterValidation,
  LoginValidation,
  ProfileValidation,
  HistoryValidation,
  SendValidation,
};
