import type { Request, Response } from "express";

export class HealthController {
  status(_request: Request, response: Response) {
    response.status(200).json({
      status: "ok",
      uptimeSeconds: Math.round(process.uptime()),
      timestamp: new Date().toISOString()
    });
  }
}
