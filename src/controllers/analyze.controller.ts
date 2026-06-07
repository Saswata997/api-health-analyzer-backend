import type { Request, Response } from "express";
import type { AnalysisService } from "../services/analysis.service";

type AnalyzeValidatedRequest = {
  body: {
    url: string;
  };
};

export class AnalyzeController {
  constructor(private readonly analysisService: AnalysisService) {}

  analyze = async (request: Request, response: Response) => {
    const { body } = request.validated as AnalyzeValidatedRequest;
    const analysis = await this.analysisService.analyze(body.url);

    response.status(200).json(analysis);
  };
}
