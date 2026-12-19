const {Router} = require("express")
const authUserMiddleware = require("../middleware/auth.middleware")
const {
  generateInterViewReportController,
  getInterviewReportByIdController,
  getAllInterviewReportsController,
  deleteInterviewReportController,
  deleteSelectedInterviewReportsController,
  deleteAllInterviewReportsController,
  generateResumePdfController,
  interviewAssistantController,
} = require("../controller/interview.controller");
const upload = require("../middleware/file.middleware")


const interviewRouter = Router();

interviewRouter.post("/generate-report", authUserMiddleware, upload.single("resume"), generateInterViewReportController);
interviewRouter.get("/get-report/:interviewId", authUserMiddleware, getInterviewReportByIdController);
interviewRouter.get("/get-all-reports", authUserMiddleware, getAllInterviewReportsController);
interviewRouter.delete(
  "/delete-report/:interviewId",
  authUserMiddleware,
  deleteInterviewReportController,
);
interviewRouter.delete(
  "/delete-reports",
  authUserMiddleware,
  deleteSelectedInterviewReportsController,
);
interviewRouter.delete(
  "/delete-all-reports",
  authUserMiddleware,
  deleteAllInterviewReportsController,
);
interviewRouter.post("/get-resume/:interviewReportId", authUserMiddleware, generateResumePdfController);
interviewRouter.post("/assistant/:interviewId", authUserMiddleware, interviewAssistantController);

module.exports = interviewRouter;