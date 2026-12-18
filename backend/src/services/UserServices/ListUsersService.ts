import { Sequelize, Op } from "sequelize";
import Queue from "../../models/Queue";
import User from "../../models/User";
import Whatsapp from "../../models/Whatsapp";

interface Request {
  searchParam?: string;
  pageNumber?: string | number;
  routingOnly?: boolean;
}

interface Response {
  users: User[];
  count: number;
  hasMore: boolean;
}

const ListUsersService = async ({
  searchParam = "",
  pageNumber = "1",
  routingOnly = false
}: Request): Promise<Response> => {
  const pattern = `%${searchParam.toLowerCase()}%`;
  const byName = Sequelize.where(Sequelize.fn("LOWER", Sequelize.col("User.name")), "LIKE", pattern);
  const whereCondition = routingOnly ? byName : { [Op.or]: [byName, { email: { [Op.like]: pattern } }] };
  const limit = 20;
  const offset = limit * (+pageNumber - 1);

  const { count, rows: users } = await User.findAndCountAll({
    where: whereCondition,
    distinct: true,
    attributes: routingOnly ? ["id", "name"] : ["name", "id", "email", "profile", "createdAt"],
    limit,
    offset,
    order: routingOnly ? [["id", "DESC"]] : [["createdAt", "DESC"]],
    include: [
      { model: Queue, as: "queues", attributes: routingOnly ? ["id", "name"] : ["id", "name", "color"], through: { attributes: [] } },
      ...(routingOnly ? [] : [{ model: Whatsapp, as: "whatsapp", attributes: ["id", "name"] }])
    ]
  });

  const hasMore = count > offset + users.length;

  return {
    users,
    count,
    hasMore
  };
};

export default ListUsersService;
