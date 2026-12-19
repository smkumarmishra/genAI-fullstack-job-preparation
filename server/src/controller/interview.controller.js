// async function generateInterviewReport(req, res){
//     try {

//     } catch (error) {

//     }
// }

// module.exports = {generateInterviewReport}

const pdfParse = require("pdf-parse");
const mongoose = require("mongoose");
const {
  generateInterviewReport,
  generateResumePdf,
  generateInterviewAssistantResponse,
} = require("../services/ai.services");
const interviewReportModel = require("../model/interviewReport.model");

/**
 * @description Controller to generate interview report based on user self description, resume and job description.
 */
async function generateInterViewReportController(req, res) {
  try {
    let resumeText = "";
    if (req.file) {
      const parser = new pdfParse.PDFParse({ data: req.file.buffer });
      const data = await parser.getText();
      resumeText = data.text;
    }

    const selfDescription = req.body.selfDescription?.trim();
    const jobDescription = req.body.jobDescription?.trim();

    if (!jobDescription || (!selfDescription && !resumeText)) {
      return res.status(400).json({
        message:
          "Job description and (Resume or Self Description) are required.",
      });
    }

    const interViewReportByAi = await generateInterviewReport({
      resume: resumeText,
      selfDescription,
      jobDescription,
    });

    console.log("AI Response Data:", interViewReportByAi);

    const interviewReport = await interviewReportModel.create({
      user: req.user.id,
      resume: resumeText,
      selfDescription,
      jobDescription,
      ...interViewReportByAi,
      // title: interViewReportByAi.title || "Interview Preparation Plan",
    });

    res.status(201).json({
      message: "Interview report generated successfully.",
      interviewReport,
    });
  } catch (error) {
    console.error("Generate Report Error:", error);
    res.status(500).json({
      message: "Failed to generate interview report.",
      error: error.message,
    });
  }
}

/**
 * @description Controller to get interview report by interviewId.
 */
async function getInterviewReportByIdController(req, res) {
  const { interviewId } = req.params;

  const interviewReport = await interviewReportModel.findOne({
    _id: interviewId,
    user: req.user.id,
  });

  if (!interviewReport) {
    return res.status(404).json({
      message: "Interview report not found.",
    });
  }

  res.status(200).json({
    message: "Interview report fetched successfully.",
    interviewReport,
  });
}

/**
 * @description Controller to get all interview reports of logged in user.
 */
async function getAllInterviewReportsController(req, res) {
  const interviewReports = await interviewReportModel
    .find({ user: req.user.id })
    .sort({ createdAt: -1 })
    .select(
      "-resume -selfDescription -jobDescription -__v -technicalQuestions -behavioralQuestions -skillGaps -preparationPlan",
    );

  res.status(200).json({
    message: "Interview reports fetched successfully.",
    interviewReports,
  });
}

async function deleteInterviewReportController(req, res) {
  const { interviewId } = req.params;

  if (!mongoose.Types.ObjectId.isValid(interviewId)) {
    return res.status(400).json({ message: "Invalid interview report ID." });
  }

  try {
    const deletedReport = await interviewReportModel.findOneAndDelete({
      _id: interviewId,
      user: req.user.id,
    });

    if (!deletedReport) {
      return res.status(404).json({ message: "Interview report not found." });
    }

    return res.status(200).json({
      message: "Interview report permanently deleted.",
      deletedCount: 1,
    });
  } catch (error) {
    console.error("Delete interview report failed:", error);
    return res.status(500).json({ message: "Unable to delete interview report." });
  }
}

async function deleteSelectedInterviewReportsController(req, res) {
  const reportIds = req.body?.reportIds;

  if (
    !Array.isArray(reportIds) ||
    reportIds.length === 0 ||
    reportIds.length > 1000 ||
    reportIds.some(
      (reportId) =>
        typeof reportId !== "string" ||
        !mongoose.Types.ObjectId.isValid(reportId),
    )
  ) {
    return res.status(400).json({
      message: "Select between 1 and 1000 valid interview reports.",
    });
  }

  try {
    const result = await interviewReportModel.deleteMany({
      _id: { $in: [...new Set(reportIds)] },
      user: req.user.id,
    });

    return res.status(200).json({
      message: "Selected interview reports permanently deleted.",
      deletedCount: result.deletedCount,
    });
  } catch (error) {
    console.error("Delete selected interview reports failed:", error);
    return res.status(500).json({
      message: "Unable to delete the selected interview reports.",
    });
  }
}

async function deleteAllInterviewReportsController(req, res) {
  try {
    const result = await interviewReportModel.deleteMany({
      user: req.user.id,
    });

    return res.status(200).json({
      message: "Interview history permanently deleted.",
      deletedCount: result.deletedCount,
    });
  } catch (error) {
    console.error("Delete all interview reports failed:", error);
    return res.status(500).json({
      message: "Unable to delete interview history.",
    });
  }
}

/**
 * @description Controller to generate resume PDF based on user self description, resume and job description.
 */
async function generateResumePdfController(req, res) {
  const { interviewReportId } = req.params;

  try {
    const interviewReport = await interviewReportModel.findOne({
      _id: interviewReportId,
      user: req.user.id,
    });

    if (!interviewReport) {
      return res.status(404).json({
        message: "Interview report not found.",
      });
    }

    const { resume, jobDescription, selfDescription } = interviewReport;

    const pdfBuffer = await generateResumePdf({
      resume,
      jobDescription,
      selfDescription,
    });

    res.set({
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename=resume_${interviewReportId}.pdf`,
    });

    res.send(pdfBuffer);
  } catch (error) {
    console.error("Resume PDF generation failed:", error);
    res.status(500).json({
      message: "Unable to generate the resume PDF.",
      error: error.message,
    });
  }
}

async function interviewAssistantController(req, res) {
  const { interviewId } = req.params;
  const { messages } = req.body;

  if (
    !Array.isArray(messages) ||
    messages.length < 1 ||
    messages.length > 12 ||
    messages.some(
      (message) =>
        !message ||
        !["user", "assistant"].includes(message.role) ||
        typeof message.content !== "string" ||
        !message.content.trim() ||
        message.content.length > 2000,
    ) ||
    messages[messages.length - 1]?.role !== "user"
  ) {
    return res.status(400).json({
      message: "Send up to 12 valid messages, ending with a user question.",
    });
  }

  try {
    const interviewReport = await interviewReportModel.findOne({
      _id: interviewId,
      user: req.user.id,
    });

    if (!interviewReport) {
      return res.status(404).json({
        message: "Interview report not found.",
      });
    }

    const answer = await generateInterviewAssistantResponse({
      report: interviewReport,
      messages: messages.map(({ role, content }) => ({
        role,
        content: content.trim(),
      })),
    });

    return res.status(200).json({ answer });
  } catch (error) {
    console.error("Interview assistant failed:", error);
    return res.status(502).json({
      message: "The AI assistant could not answer right now. Please try again.",
    });
  }
}

module.exports = {
  generateInterViewReportController,
  getInterviewReportByIdController,
  getAllInterviewReportsController,
  deleteInterviewReportController,
  deleteSelectedInterviewReportsController,
  deleteAllInterviewReportsController,
  generateResumePdfController,
  interviewAssistantController,
};
