import { Request, Response } from "express";
import GetDashboardMetricsService from "../services/DashboardServices/GetDashboardMetricsService";
import { loadTicketActor } from "../services/TicketServices/TicketAccess";

export const metrics = async (req: Request, res: Response): Promise<Response> => {
  const actor = await loadTicketActor(req.user.id);
  try {
    const { operators } = await GetDashboardMetricsService(actor.profile === "admin" ? undefined : actor.id);
    return res.status(200).json({ operators });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: "Failed to fetch dashboard metrics" });
  }
};
