import Queue from "../models/Queue";
import User from "../models/User";
import Whatsapp from "../models/Whatsapp";

interface SerializedUser {
  id: number;
  name: string;
  email: string;
  profile: string;
  queues: Array<Pick<Queue, "id" | "name" | "color">>;
  whatsapp: Pick<Whatsapp, "id" | "name"> | null;
  whatsappId: number | null;
}

export const SerializeUser = (user: User): SerializedUser => {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    profile: user.profile,
    queues: user.queues?.map(({ id, name, color }) => ({ id, name, color })) ?? [],
    whatsapp: user.whatsapp ? { id: user.whatsapp.id, name: user.whatsapp.name } : null,
    whatsappId: user.whatsappId ?? null
  };
};
